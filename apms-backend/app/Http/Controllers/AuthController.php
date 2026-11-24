<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    // The questions a user can pick for "Forgot password?". Kept simple on purpose.
    public const SECURITY_QUESTIONS = [
        'What is the name of your first pet?',
        'What is your favorite food?',
        'What is your mother\'s first name?',
        'In what town or city were you born?',
        'What is your favorite color?',
        'What was the name of your elementary school?',
    ];

    // Same password rule everywhere: 7-12 characters, letters/numbers/common symbols.
    public const PASSWORD_RULE = 'regex:/^[A-Za-z0-9_@$!%*#?&.\-]{7,12}$/';
    public const PASSWORD_MESSAGE = 'Password must be 7-12 characters, using letters, numbers, and common symbols like _ @ $ ! % * # ? & . -';

    // Usernames: 3-20 characters, letters, numbers, dot or underscore (e.g. dh.bsit).
    public const USERNAME_RULE = 'regex:/^[A-Za-z0-9_.]{3,20}$/';
    public const USERNAME_MESSAGE = 'Username must be 3-20 characters: letters, numbers, dots and underscores only.';

    // Login is by USERNAME only. There is no email on the LAN.
    public function login(Request $request)
    {
        $request->validate([
            'username' => 'required_without:login|nullable|string',
            'login' => 'nullable|string', // older screens still send "login"
            'password' => 'required',
        ]);

        $username = trim((string) ($request->input('username') ?? $request->input('login')));
        $user = User::where('username', $username)->first();

        if (! $user || ! Hash::check($request->password, $user->password)) {
            return response()->json(['message' => 'Incorrect username or password.'], 401);
        }

        if (! $user->is_active) {
            return response()->json(['message' => 'This account is no longer active. Please contact the System Administrator.'], 403);
        }

        // A session lasts at most 10 hours on the server, even if the browser stays open.
        $token = $user->createToken('auth_token', ['*'], now()->addHours(10))->plainTextToken;

        return response()->json([
            'message' => 'Login successful',
            'token' => $token,
            'user' => $this->payload($user),
        ]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Logged out successfully']);
    }

    public function logoutAll(Request $request)
    {
        $request->user()->tokens()->delete();

        return response()->json(['message' => 'Logged out of all devices']);
    }

    public function me(Request $request)
    {
        return response()->json($this->payload($request->user()));
    }

    public function changePassword(Request $request)
    {
        $request->validate([
            'current_password' => 'required',
            'new_password' => ['required', 'confirmed', self::PASSWORD_RULE],
        ], ['new_password.regex' => self::PASSWORD_MESSAGE]);

        $user = $request->user();

        if (! Hash::check($request->current_password, $user->password)) {
            return response()->json([
                'message' => 'Current password is incorrect.',
                'errors' => ['current_password' => ['Current password is incorrect.']],
            ], 422);
        }

        if (Hash::check($request->new_password, $user->password)) {
            throw ValidationException::withMessages(['new_password' => 'Choose a password different from your current one.']);
        }

        $user->update([
            'password' => Hash::make($request->new_password),
            'must_change_password' => false,
        ]);

        return response()->json(['message' => 'Password changed successfully', 'user' => $this->payload($user)]);
    }

    public function updateUsername(Request $request)
    {
        $user = $request->user();

        $request->validate([
            'username' => ['required', 'string', self::USERNAME_RULE, Rule::unique('users', 'username')->ignore($user->id)],
        ], [
            'username.regex' => self::USERNAME_MESSAGE,
            'username.unique' => 'That username is already taken.',
        ]);

        $user->update(['username' => $request->username]);

        return response()->json(['username' => $user->username]);
    }

    // The user picks two questions and answers them, from their Profile.
    public function updateSecurityQuestions(Request $request)
    {
        $user = $request->user();

        $request->validate([
            'current_password' => 'required',
            'question_1' => ['required', Rule::in(self::SECURITY_QUESTIONS)],
            'answer_1' => 'required|string|max:100',
            'question_2' => ['required', Rule::in(self::SECURITY_QUESTIONS), 'different:question_1'],
            'answer_2' => 'required|string|max:100',
        ], ['question_2.different' => 'Pick two different questions.']);

        if (! Hash::check($request->current_password, $user->password)) {
            throw ValidationException::withMessages(['current_password' => 'Current password is incorrect.']);
        }

        $user->update([
            'security_q1' => $request->question_1,
            'security_a1' => Hash::make($this->normalize($request->answer_1)),
            'security_q2' => $request->question_2,
            'security_a2' => Hash::make($this->normalize($request->answer_2)),
        ]);

        return response()->json(['message' => 'Security questions saved.', 'user' => $this->payload($user)]);
    }

    // Forgot password, step 1: show the user's two questions.
    public function forgotQuestions(Request $request)
    {
        $request->validate(['username' => 'required|string']);

        $user = User::where('username', trim($request->username))->where('is_active', true)->first();

        if (! $user || ! $user->security_q1 || ! $user->security_a1) {
            return response()->json([
                'message' => 'This account has no security questions set. Ask the System Administrator to reset your password.',
            ], 404);
        }

        return response()->json(['questions' => [$user->security_q1, $user->security_q2]]);
    }

    // Forgot password, step 2: check both answers and set the new password.
    public function forgotReset(Request $request)
    {
        $request->validate([
            'username' => 'required|string',
            'answer_1' => 'required|string',
            'answer_2' => 'required|string',
            'new_password' => ['required', 'confirmed', self::PASSWORD_RULE],
        ], ['new_password.regex' => self::PASSWORD_MESSAGE]);

        $user = User::where('username', trim($request->username))->where('is_active', true)->first();

        $ok = $user && $user->security_a1 && $user->security_a2
            && Hash::check($this->normalize($request->answer_1), $user->security_a1)
            && Hash::check($this->normalize($request->answer_2), $user->security_a2);

        if (! $ok) {
            throw ValidationException::withMessages(['answer_1' => 'One or both answers are wrong.']);
        }

        $user->update([
            'password' => Hash::make($request->new_password),
            'must_change_password' => false,
        ]);
        $user->tokens()->delete(); // anyone still signed in with the old password is signed out

        return response()->json(['message' => 'Password reset. You can now log in with your new password.']);
    }

    public function uploadAvatar(Request $request)
    {
        $request->validate(['avatar' => 'required|image|max:2048']);

        $user = $request->user();

        if ($user->avatar_path) {
            Storage::disk('public')->delete($user->avatar_path);
        }

        $path = $request->file('avatar')->store('avatars', 'public');
        $user->update(['avatar_path' => $path]);

        return response()->json([
            'avatar_path' => $path,
            'avatar_url' => Storage::disk('public')->url($path),
        ]);
    }

    public function removeAvatar(Request $request)
    {
        $user = $request->user();

        if ($user->avatar_path) {
            Storage::disk('public')->delete($user->avatar_path);
            $user->update(['avatar_path' => null]);
        }

        return response()->json(['message' => 'Avatar removed']);
    }

    /* ------------------------------------------------------------------ */

    // Answers are compared without caring about capitals or extra spaces.
    private function normalize(string $answer): string
    {
        return mb_strtolower(preg_replace('/\s+/', ' ', trim($answer)));
    }

    private function payload(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'username' => $user->username,
            'role' => $user->role,
            'school_id' => $user->school_id,
            'program_id' => $user->program_id,
            'avatar_path' => $user->avatar_path,
            'must_change_password' => (bool) $user->must_change_password,
            'security_questions' => $user->security_q1 ? [$user->security_q1, $user->security_q2] : [],
            'is_primary_admin' => (bool) $user->is_primary_admin,
        ];
    }
}
