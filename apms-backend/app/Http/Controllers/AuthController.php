<?php

namespace App\Http\Controllers;

use App\Models\LoginEvent;
use App\Models\User;
use App\Support\PasswordPolicy;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class AuthController extends Controller
{
    // Usernames: 3-20 characters, letters, numbers, dot or underscore (e.g. dh.bsit).
    public const USERNAME_RULE = 'regex:/^[A-Za-z0-9_.]{3,20}$/';
    public const USERNAME_MESSAGE = 'Username must be 3-20 characters: letters, numbers, dots and underscores only.';

    // Wrong passwords in a row before an account locks, and for how long.
    public const MAX_ATTEMPTS = 5;
    public const LOCK_MINUTES = 15;

    // Checked against when the username doesn't exist, so a wrong username takes
    // as long as a wrong password and the two can't be told apart by timing.
    private const DUMMY_HASH = '$2y$12$fGbVVb3bZnVTQuY26YyvF.oDuvc/.lG5xAVaukFDWzCra3uqQGWKi';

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

        // A username that doesn't exist gets exactly the same replies as a real one
        // (tries left, then locked), so the login screen can't be used to find usernames.
        if (! $user) {
            Hash::check($request->password, self::DUMMY_HASH);
            if ($message = $this->ghostLockedMessage($username)) {
                LoginEvent::record($request, 'blocked', null, $username);
                return response()->json(['message' => $message], 423);
            }
            $left = $this->ghostFailure($username);
            LoginEvent::record($request, $left === 0 ? 'locked' : 'failed', null, $username);
            return $left === 0
                ? response()->json(['message' => $this->lockMessageFor(self::LOCK_MINUTES)], 423)
                : response()->json(['message' => $this->wrongMessage($left)], 401);
        }

        if ($this->isLocked($user)) {
            LoginEvent::record($request, 'blocked', $user, $username);
            return response()->json(['message' => $this->lockedMessage($user)], 423);
        }

        if (! Hash::check($request->password, $user->password)) {
            if ($this->registerFailure($request, $user)) {
                return response()->json(['message' => $this->lockedMessage($user)], 423);
            }
            return response()->json(['message' => $this->wrongMessage(self::MAX_ATTEMPTS - $user->failed_logins)], 401);
        }

        if (! $user->is_active) {
            LoginEvent::record($request, 'blocked', $user, $username);
            return response()->json(['message' => 'This account is no longer active. Please contact the System Administrator.'], 403);
        }

        // One device at a time: signing in here signs the account out everywhere else.
        $user->tokens()->delete();

        // Passwords made before the stronger rules must be changed now.
        $weak = ! PasswordPolicy::isStrong($request->password, $user);

        $user->forceFill([
            'failed_logins' => 0,
            'locked_until' => null,
            'last_login_at' => now(),
            'last_login_ip' => $request->ip(),
            'must_change_password' => $user->must_change_password || $weak,
        ])->save();
        LoginEvent::record($request, 'success', $user);

        // A session lasts at most 10 hours on the server, even if the browser stays open.
        $token = $user->createToken('auth_token', ['*'], now()->addHours(10))->plainTextToken;

        return response()->json([
            'message' => 'Login successful',
            'token' => $token,
            'user' => $this->payload($user) + ['password_weak' => $weak],
        ]);
    }

    public function logout(Request $request)
    {
        LoginEvent::record($request, 'logout', $request->user());
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Logged out successfully']);
    }

    public function logoutAll(Request $request)
    {
        LoginEvent::record($request, 'logout', $request->user());
        $request->user()->tokens()->delete();

        return response()->json(['message' => 'Logged out of all devices']);
    }

    public function me(Request $request)
    {
        return response()->json($this->payload($request->user()));
    }

    public function changePassword(Request $request)
    {
        $user = $request->user();

        $request->validate([
            'current_password' => 'required',
            'new_password' => array_merge(['required', 'confirmed'], PasswordPolicy::rules($user->username, $user->name)),
        ], ['new_password.confirmed' => 'The new passwords don\'t match.']);

        if (! Hash::check($request->current_password, $user->password)) {
            return response()->json([
                'message' => 'Current password is incorrect.',
                'errors' => ['current_password' => ['Current password is incorrect.']],
            ], 422);
        }

        PasswordPolicy::assertNotReused($user, $request->new_password, 'new_password');

        $user->update([
            'password' => Hash::make($request->new_password),
            'must_change_password' => false,
        ]);
        PasswordPolicy::remember($user);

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

    private function isLocked(User $user): bool
    {
        return $user->locked_until && $user->locked_until->isFuture();
    }

    private function lockedMessage(User $user): string
    {
        return $this->lockMessageFor((int) ceil(now()->diffInSeconds($user->locked_until, true) / 60));
    }

    private function lockMessageFor(int $minutes): string
    {
        $minutes = max(1, $minutes);

        return "This account is locked after too many wrong attempts. Try again in {$minutes} minute"
            . ($minutes === 1 ? '' : 's') . ', or ask the System Administrator to unlock it.';
    }

    private function wrongMessage(int $left): string
    {
        return "Incorrect username or password. {$left} more wrong " . ($left === 1 ? 'try' : 'tries')
            . ' will lock this account for ' . self::LOCK_MINUTES . ' minutes.';
    }

    /* Usernames that don't exist are tracked in the cache, so they "lock" just like real ones. */

    private function ghostKey(string $username): string
    {
        return 'ghost-login:' . sha1(mb_strtolower($username));
    }

    private function ghostLockedMessage(string $username): ?string
    {
        $until = (int) Cache::get($this->ghostKey($username) . ':until', 0);
        $seconds = $until - now()->timestamp;

        return $seconds > 0 ? $this->lockMessageFor((int) ceil($seconds / 60)) : null;
    }

    // Counts a wrong try on a username that doesn't exist. Returns tries left (0 = now "locked").
    private function ghostFailure(string $username): int
    {
        $key = $this->ghostKey($username);
        $count = (int) Cache::get($key, 0) + 1;

        if ($count >= self::MAX_ATTEMPTS) {
            Cache::forget($key);
            Cache::put($key . ':until', now()->addMinutes(self::LOCK_MINUTES)->timestamp, now()->addMinutes(self::LOCK_MINUTES));
            return 0;
        }

        Cache::put($key, $count, now()->addHours(24));
        return self::MAX_ATTEMPTS - $count;
    }

    // Counts a wrong password. Returns true when this locked the account.
    private function registerFailure(Request $request, User $user): bool
    {
        $user->failed_logins = $user->failed_logins + 1;

        if ($user->failed_logins < self::MAX_ATTEMPTS) {
            $user->save();
            LoginEvent::record($request, 'failed', $user);
            return false;
        }

        $user->forceFill(['failed_logins' => 0, 'locked_until' => now()->addMinutes(self::LOCK_MINUTES)])->save();
        LoginEvent::record($request, 'locked', $user);

        User::where('role', 'system_admin')->where('is_active', true)->pluck('id')->each(fn ($id) => $this->notify(
            $id,
            'Account locked',
            "{$user->name} (@{$user->username}) was locked for " . self::LOCK_MINUTES . ' minutes after '
                . self::MAX_ATTEMPTS . " wrong attempts from {$request->ip()}.",
            ['category' => 'security', 'user_id' => $user->id]
        ));

        return true;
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
            'is_primary_admin' => (bool) $user->is_primary_admin,
        ];
    }
}
