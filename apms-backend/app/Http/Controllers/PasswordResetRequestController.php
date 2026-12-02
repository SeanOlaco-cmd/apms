<?php

namespace App\Http\Controllers;

use App\Models\LoginEvent;
use App\Models\PasswordResetRequest;
use App\Models\User;
use App\Support\PasswordPolicy;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

/*
 * "Forgot password?" without security questions:
 *  1. The person types their username (and, if they like, a short note) on the login page.
 *  2. Every System Admin gets a notification.
 *  3. The admin checks who it is in person, then approves. APMS makes a strong
 *     temporary password and shows it to the admin ONCE, to hand over in person.
 *  4. The person logs in with it and must choose their own password right away.
 */
class PasswordResetRequestController extends Controller
{
    // Same reply whether or not the username exists, so this can't be used to find usernames.
    private const SENT = 'Request sent. If the username is correct, the System Administrator will get in touch '
        . 'and give you a temporary password.';

    // Public: send a request from the login page.
    public function store(Request $request)
    {
        $data = $request->validate([
            'username' => 'required|string|max:50',
            'note' => 'nullable|string|max:255',
        ]);

        $user = User::where('username', trim($data['username']))->where('is_active', true)->first();

        // One open request per account is enough; repeats are ignored quietly.
        if ($user && ! PasswordResetRequest::where('user_id', $user->id)->where('status', 'pending')->exists()) {
            $note = trim(strip_tags((string) ($data['note'] ?? ''))) ?: null;

            PasswordResetRequest::create([
                'user_id' => $user->id,
                'status' => 'pending',
                'note' => $note,
                'ip' => $request->ip(),
                'user_agent' => mb_substr((string) $request->userAgent(), 0, 255),
            ]);
            LoginEvent::record($request, 'reset_requested', $user);

            User::where('role', 'system_admin')->where('is_active', true)->pluck('id')->each(fn ($id) => $this->notify(
                $id,
                'Password reset request',
                "{$user->name} (@{$user->username}) asked for a new password from {$request->ip()}. "
                    . 'Check who it is before approving.',
                ['category' => 'password_request', 'user_id' => $user->id]
            ));
        } elseif (! $user) {
            LoginEvent::record($request, 'reset_requested', null, trim($data['username']));
        }

        return response()->json(['message' => self::SENT]);
    }

    // System Admin: open requests first, then the 50 most recent handled ones.
    public function index()
    {
        $with = ['user:id,name,username,role,school_id,program_id,locked_until,is_active', 'user.school:id,code',
            'user.program:id,code', 'handler:id,name'];

        return response()->json([
            'pending' => PasswordResetRequest::with($with)->where('status', 'pending')->oldest()->get(),
            'handled' => PasswordResetRequest::with($with)->where('status', '!=', 'pending')
                ->latest('handled_at')->limit(50)->get(),
        ]);
    }

    public function approve(Request $request, PasswordResetRequest $passwordRequest)
    {
        abort_unless($passwordRequest->status === 'pending', 422, 'This request was already handled.');
        $user = $passwordRequest->user;
        abort_if(! $user, 422, 'That account no longer exists.');
        abort_if($user->id === $request->user()->id, 422,
            'You can\'t approve your own request. Change your password from your Profile instead.');

        $temporary = $this->temporaryPassword($user);

        $user->forceFill([
            'password' => Hash::make($temporary),
            'must_change_password' => true,
            'failed_logins' => 0,
            'locked_until' => null,
        ])->save();
        PasswordPolicy::remember($user);
        $user->tokens()->delete(); // anyone signed in with the old password is signed out

        $passwordRequest->update(['status' => 'approved', 'handled_by' => $request->user()->id, 'handled_at' => now()]);
        LoginEvent::record($request, 'password_reset', $user);

        // Shown once to the admin. It is never stored in plain text or written to any log.
        return response()->json([
            'message' => "Temporary password for @{$user->username}. Give it to {$user->name} in person; "
                . 'they will be asked to choose their own password after logging in.',
            'temporary_password' => $temporary,
        ]);
    }

    public function deny(Request $request, PasswordResetRequest $passwordRequest)
    {
        abort_unless($passwordRequest->status === 'pending', 422, 'This request was already handled.');

        $passwordRequest->update(['status' => 'denied', 'handled_by' => $request->user()->id, 'handled_at' => now()]);

        return response()->json(['message' => 'Request denied. The password was not changed.']);
    }

    // e.g. "Kite-4827-Rmnx": easy to read out loud, and it passes the password rules.
    private function temporaryPassword(User $user): string
    {
        $upper = 'ABCDEFGHJKMNPQRSTUVWXYZ';
        $lower = 'abcdefghjkmnpqrstuvwxyz';
        $pick = fn (string $set, int $n) => implode('', array_map(fn () => $set[random_int(0, strlen($set) - 1)], range(1, $n)));

        do {
            $password = $pick($upper, 1) . $pick($lower, 3) . '-' . $pick('23456789', 4) . '-' . $pick($upper, 1) . $pick($lower, 3);
        } while (PasswordPolicy::problem($password, $user->username, $user->name) !== null);

        return $password;
    }
}
