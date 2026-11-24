<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // Login is by username now; email is optional (no email on the LAN).
            $table->string('email')->nullable()->change();
            // Two simple security questions for "Forgot password?". Answers are hashed.
            $table->string('security_q1')->nullable();
            $table->string('security_a1')->nullable();
            $table->string('security_q2')->nullable();
            $table->string('security_a2')->nullable();
            // Set when the System Admin gives someone a new password.
            $table->boolean('must_change_password')->default(false);
            // The original System Admin: never listed in User Management.
            $table->boolean('is_primary_admin')->default(false);
        });

        $db = \Illuminate\Support\Facades\DB::table('users');

        // Everyone needs a username to log in. Use the part of the email before "@".
        foreach ((clone $db)->whereNull('username')->orderBy('id')->get() as $user) {
            $base = $user->email ? strtolower(strstr($user->email, '@', true)) : "user{$user->id}";
            $base = substr(preg_replace('/[^a-z0-9_.]/', '', $base), 0, 20) ?: "user{$user->id}";
            $username = $base;
            for ($n = 2; (clone $db)->where('username', $username)->exists(); $n++) {
                $username = substr($base, 0, 18) . $n;
            }
            (clone $db)->where('id', $user->id)->update(['username' => $username]);
        }

        // The first System Admin account is the original one.
        $firstAdmin = (clone $db)->where('role', 'system_admin')->orderBy('id')->value('id');
        if ($firstAdmin) {
            (clone $db)->where('id', $firstAdmin)->update(['is_primary_admin' => true]);
        }

        // Example names for the seeded accounts. Only changes accounts that
        // still have the placeholder name, so names you already typed stay.
        $names = [
            'College President' => 'Dr. Ramon B. Villanueva',
            'Vice President Academic Affairs' => 'Dr. Cecilia M. Ramos',
            'Dean of SCS' => 'Dr. Antonio L. Reyes',
            'Dean of SED' => 'Dr. Lorna P. Mendoza',
            'Dean of SHTM' => 'Dr. Victor S. Aquino',
            'Dean of SAS' => 'Dr. Teresa G. Bautista',
            'Dean of SBM' => 'Dr. Ernesto D. Castillo',
            'DH - BSCS' => 'Mark Anthony R. Santos',
            'DH - BSIT' => 'Jennifer C. Dela Cruz',
            'DH - BSED English' => 'Angelica M. Navarro',
            'DH - BSED Filipino' => 'Rodel P. Manalo',
            'DH - BSED Math' => 'Kristine V. Domingo',
            'DH - BSED Social Studies' => 'Paolo J. Hernandez',
            'DH - BSHM' => 'Patricia L. Garcia',
            'DH - BSTM' => 'Joseph E. Flores',
            'DH - BSBA Marketing' => 'Carmela T. Robles',
            'DH - BSBA HRDM' => 'Francis A. Gonzales',
            'DH - BSOA' => 'Rowena S. Valdez',
        ];
        foreach ($names as $placeholder => $example) {
            (clone $db)->where('name', $placeholder)->update(['name' => $example]);
        }
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'security_q1',
                'security_a1',
                'security_q2',
                'security_a2',
                'must_change_password',
                'is_primary_admin',
            ]);
        });
    }
};
