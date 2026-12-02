<?php

use App\Models\LoginEvent;
use App\Models\User;
use App\Support\PasswordPolicy;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote')->hourly();

/*
 * Emergency reset, for when the System Admin is the one who forgot.
 * Only someone at the server's keyboard (with access to this folder) can run it:
 *     php artisan apms:reset-password sysadmin
 */
Artisan::command('apms:reset-password {username}', function (string $username) {
    $user = User::where('username', $username)->first();
    if (! $user) {
        $this->error("No account with the username \"{$username}\".");
        return 1;
    }

    $upper = 'ABCDEFGHJKMNPQRSTUVWXYZ';
    $lower = 'abcdefghjkmnpqrstuvwxyz';
    $pick = fn (string $set, int $n) => implode('', array_map(fn () => $set[random_int(0, strlen($set) - 1)], range(1, $n)));
    do {
        $password = $pick($upper, 1) . $pick($lower, 3) . '-' . $pick('23456789', 4) . '-' . $pick($upper, 1) . $pick($lower, 3);
    } while (PasswordPolicy::problem($password, $user->username, $user->name) !== null);

    $user->forceFill([
        'password' => Hash::make($password),
        'must_change_password' => true,
        'failed_logins' => 0,
        'locked_until' => null,
        'is_active' => true,
    ])->save();
    PasswordPolicy::remember($user);
    $user->tokens()->delete();
    LoginEvent::record(request(), 'password_reset', $user);

    $this->info("{$user->name} (@{$user->username}) is unlocked. Temporary password:");
    $this->line("    {$password}");
    $this->comment('They will be asked to choose a new password after logging in.');
})->purpose('Give an account a temporary password (emergency use, e.g. a locked-out System Admin)');
