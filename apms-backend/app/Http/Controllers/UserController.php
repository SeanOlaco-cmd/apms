<?php

namespace App\Http\Controllers;

use App\Models\Program;
use App\Models\School;
use App\Models\User;
use App\Support\PasswordPolicy;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * User management (System Admin).
 *
 * Every position has exactly ONE active account: one President, one VPAA,
 * one substitute System Admin, one Dean per school and one Department Head
 * per program. A position changes hands with "Replace": the old account is
 * deactivated and the new one is created in the same step.
 *
 * The original System Admin account is never listed or editable here.
 */
class UserController extends Controller
{
    public const ROLES = ['president', 'vpaa', 'dean', 'department_head', 'system_admin'];

    public function index()
    {
        return User::with(['school', 'program'])
            ->where('is_primary_admin', false)
            ->orderBy('role')->orderBy('school_id')->orderBy('program_id')->orderByDesc('is_active')
            ->get();
    }

    public function show(User $user)
    {
        abort_if($user->is_primary_admin, 404);

        return $user->load(['school', 'program']);
    }

    public function store(Request $request)
    {
        $data = $this->validatedNew($request);

        $this->ensureSlotFree($data['role'], $data['school_id'], $data['program_id']);

        $user = User::create($data + [
            'is_active' => true,
            'must_change_password' => true, // the admin knows this password, so the owner must change it
        ]);

        PasswordPolicy::remember($user);

        return response()->json($user->load(['school', 'program']), 201);
    }

    public function update(Request $request, User $user)
    {
        abort_if($user->is_primary_admin, 404);

        // The position an account holds is fixed. Hand it to someone else with "Replace".
        foreach (['role', 'school_id', 'program_id'] as $field) {
            if ($request->has($field) && (string) $request->input($field) !== (string) $user->{$field}) {
                throw ValidationException::withMessages([
                    $field => 'An account\'s role, school and program cannot be changed. Use Replace to give this position to someone else.',
                ]);
            }
        }

        $data = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'username' => ['sometimes', 'required', 'string', AuthController::USERNAME_RULE, Rule::unique('users', 'username')->ignore($user->id)],
            'email' => ['sometimes', 'nullable', 'email', Rule::unique('users', 'email')->ignore($user->id)],
            'password' => array_merge(['sometimes', 'required'],
                PasswordPolicy::rules($request->input('username', $user->username), $request->input('name', $user->name))),
            'is_active' => 'sometimes|boolean',
        ], [
            'username.regex' => AuthController::USERNAME_MESSAGE,
            'username.unique' => 'That username is already taken.',
        ]);

        if (array_key_exists('is_active', $data)) {
            if (! $data['is_active'] && $user->is_active) {
                throw ValidationException::withMessages([
                    'is_active' => 'An account can only be deactivated by replacing it, so the position is never left empty. Use Replace.',
                ]);
            }
            if ($data['is_active'] && ! $user->is_active) {
                $this->ensureSlotFree($user->role, $user->school_id, $user->program_id, $user->id);
            }
        }

        if (isset($data['password'])) {
            // The System Admin sets a new password (e.g. the owner forgot theirs).
            // The owner must change it after logging in.
            $data['password'] = Hash::make($data['password']);
            $data['must_change_password'] = true;
            // A new password also unlocks the account.
            $data['failed_logins'] = 0;
            $data['locked_until'] = null;
            $user->tokens()->delete();
        }

        $user->forceFill($data)->save();
        if (isset($data['password'])) {
            PasswordPolicy::remember($user);
        }

        return response()->json($user->load(['school', 'program']));
    }

    // Deactivates $user and creates the account that takes over the same position.
    public function replace(Request $request, User $user)
    {
        abort_if($user->is_primary_admin, 404);
        abort_unless($user->is_active, 422, 'Only an active account can be replaced.');

        $data = $request->validate([
            'name' => 'required|string|max:255',
            'username' => ['required', 'string', AuthController::USERNAME_RULE, 'unique:users,username'],
            'email' => 'nullable|email|unique:users,email',
            'password' => array_merge(['required'], PasswordPolicy::rules($request->input('username'), $request->input('name'))),
        ], [
            'username.regex' => AuthController::USERNAME_MESSAGE,
            'username.unique' => 'That username is already taken.',
        ]);

        $replacement = DB::transaction(function () use ($user, $data) {
            $user->update(['is_active' => false]);
            $user->tokens()->delete();

            return User::create([
                'name' => $data['name'],
                'username' => $data['username'],
                'email' => $data['email'] ?? null,
                'password' => Hash::make($data['password']),
                'role' => $user->role,
                'school_id' => $user->school_id,
                'program_id' => $user->program_id,
                'is_active' => true,
                'must_change_password' => true,
            ]);
        });

        PasswordPolicy::remember($replacement);

        return response()->json([
            'message' => "{$user->name} was replaced by {$replacement->name}.",
            'user' => $replacement->load(['school', 'program']),
        ], 201);
    }

    // Lets a locked account try again right away.
    public function unlock(User $user)
    {
        abort_if($user->is_primary_admin, 404);

        $user->forceFill(['failed_logins' => 0, 'locked_until' => null])->save();

        return response()->json($user->load(['school', 'program']));
    }

    public function destroy(User $user)
    {
        abort_if($user->is_primary_admin, 404);
        abort_if($user->is_active, 422, 'Active accounts cannot be deleted. Replace the account first.');

        $user->delete();

        return response()->json(['message' => 'Deleted successfully']);
    }

    /* ------------------------------------------------------------------ */

    private function validatedNew(Request $request): array
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'username' => ['required', 'string', AuthController::USERNAME_RULE, 'unique:users,username'],
            'email' => 'nullable|email|unique:users,email',
            'password' => array_merge(['required'], PasswordPolicy::rules($request->input('username'), $request->input('name'))),
            'role' => ['required', Rule::in(self::ROLES)],
            'school_id' => 'nullable|exists:schools,id',
            'program_id' => 'nullable|exists:programs,id',
        ], [
            'username.regex' => AuthController::USERNAME_MESSAGE,
            'username.unique' => 'That username is already taken.',
        ]);

        $role = $data['role'];
        $schoolId = in_array($role, ['dean', 'department_head'], true) ? ($data['school_id'] ?? null) : null;
        $programId = $role === 'department_head' ? ($data['program_id'] ?? null) : null;

        if (in_array($role, ['dean', 'department_head'], true) && ! $schoolId) {
            throw ValidationException::withMessages(['school_id' => 'Choose the school for this account.']);
        }
        if ($role === 'department_head') {
            if (! $programId) {
                throw ValidationException::withMessages(['program_id' => 'Choose the program this Department Head handles.']);
            }
            if (! Program::where('id', $programId)->where('school_id', $schoolId)->exists()) {
                throw ValidationException::withMessages(['program_id' => 'That program is not part of the chosen school.']);
            }
        }

        return [
            'name' => $data['name'],
            'username' => $data['username'],
            'email' => $data['email'] ?? null,
            'password' => Hash::make($data['password']),
            'role' => $role,
            'school_id' => $schoolId,
            'program_id' => $programId,
        ];
    }

    // One active account per position.
    private function ensureSlotFree(string $role, $schoolId, $programId, ?int $ignoreId = null): void
    {
        $query = User::where('role', $role)->where('is_active', true)
            ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId));

        match ($role) {
            'dean' => $query->where('school_id', $schoolId),
            'department_head' => $query->where('program_id', $programId),
            'system_admin' => $query->where('is_primary_admin', false),
            default => null,
        };

        $holder = $query->first();
        if (! $holder) {
            return;
        }

        $position = match ($role) {
            'president' => 'College President',
            'vpaa' => 'VPAA',
            'system_admin' => 'substitute System Admin',
            'dean' => 'Dean of ' . (School::find($schoolId)?->code ?? 'that school'),
            'department_head' => 'Department Head of ' . (Program::find($programId)?->code ?? 'that program'),
        };

        throw ValidationException::withMessages([
            'role' => "{$holder->name} is already the active {$position}. There can only be one. Use Replace on that account instead.",
        ]);
    }
}
