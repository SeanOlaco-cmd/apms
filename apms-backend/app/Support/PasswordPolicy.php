<?php

namespace App\Support;

use App\Models\User;
use Closure;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/**
 * The password rules for every account:
 *  - 8 to 64 characters, with an uppercase letter, a lowercase letter, a number and a symbol
 *  - not a common or easily guessed password
 *  - does not contain the account's username or name
 *  - not the same as the current password or the last 3 passwords
 */
class PasswordPolicy
{
    public const MIN = 8;
    public const MAX = 64;
    public const REMEMBER = 3;

    // Easy guesses. A password containing any of these is refused.
    private const COMMON = [
        'password', 'passw0rd', 'qwerty', 'asdfgh', 'zxcvbn', '123456', '12345678', 'abc123', 'admin', 'welcome',
        'letmein', 'iloveyou', 'monkey', 'dragon', 'sunshine', 'tagaytay', 'citycollege', 'apms', 'changeme', 'secret',
    ];

    // Validation rules to use for a new password.
    public static function rules(?string $username = null, ?string $name = null): array
    {
        return [
            'string',
            'min:' . self::MIN,
            'max:' . self::MAX,
            function (string $attribute, $value, Closure $fail) use ($username, $name) {
                if ($problem = self::problem((string) $value, $username, $name)) {
                    $fail($problem);
                }
            },
        ];
    }

    // The first thing wrong with a password, or null when it is strong.
    public static function problem(string $password, ?string $username = null, ?string $name = null): ?string
    {
        if (mb_strlen($password) < self::MIN || mb_strlen($password) > self::MAX) {
            return 'Password must be ' . self::MIN . ' to ' . self::MAX . ' characters long.';
        }
        if (! preg_match('/[A-Z]/', $password) || ! preg_match('/[a-z]/', $password)
            || ! preg_match('/\d/', $password) || ! preg_match('/[^A-Za-z0-9]/', $password)) {
            return 'Password needs an uppercase letter, a lowercase letter, a number and a symbol (like ! @ # $).';
        }

        $lower = mb_strtolower($password);
        foreach (self::COMMON as $word) {
            if (str_contains($lower, $word)) {
                return 'That password is too easy to guess. Avoid common words like "' . $word . '".';
            }
        }
        if ($username && mb_strlen($username) >= 3 && str_contains($lower, mb_strtolower($username))) {
            return 'Password must not contain your username.';
        }
        foreach (preg_split('/[\s.,]+/', mb_strtolower((string) $name)) as $part) {
            if (mb_strlen($part) >= 4 && str_contains($lower, $part)) {
                return 'Password must not contain your name.';
            }
        }

        return null;
    }

    public static function isStrong(string $password, ?User $user = null): bool
    {
        return self::problem($password, $user?->username, $user?->name) === null;
    }

    // Refuses the current password and the last few.
    public static function assertNotReused(User $user, string $password, string $field = 'password'): void
    {
        $old = DB::table('password_histories')->where('user_id', $user->id)
            ->orderByDesc('id')->limit(self::REMEMBER)->pluck('password');

        foreach ($old->prepend($user->password) as $hash) {
            if ($hash && Hash::check($password, $hash)) {
                throw ValidationException::withMessages([
                    $field => 'You used this password recently. Choose one you have not used for your last ' . self::REMEMBER . ' passwords.',
                ]);
            }
        }
    }

    // Keeps the hash of a password that was just set, and trims old entries.
    public static function remember(User $user): void
    {
        DB::table('password_histories')->insert([
            'user_id' => $user->id,
            'password' => $user->password,
            'created_at' => now(),
        ]);

        $keep = DB::table('password_histories')->where('user_id', $user->id)
            ->orderByDesc('id')->limit(self::REMEMBER)->pluck('id');
        DB::table('password_histories')->where('user_id', $user->id)->whereNotIn('id', $keep)->delete();
    }
}
