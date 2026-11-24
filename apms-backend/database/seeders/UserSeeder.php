<?php

namespace Database\Seeders;

use App\Models\Program;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * Starting accounts. People log in with the USERNAME. The names are
 * examples; change them in User Management to the real people.
 * Every account must change its password on first login.
 */
class UserSeeder extends Seeder
{
    public function run(): void
    {
        $add = function (array $a) {
            User::updateOrCreate(['username' => $a['username']], [
                'name' => $a['name'],
                'email' => $a['email'] ?? null,
                'password' => Hash::make($a['password']),
                'role' => $a['role'],
                'school_id' => $a['school_id'] ?? null,
                'program_id' => $a['program_id'] ?? null,
                'is_active' => true,
                'is_primary_admin' => $a['is_primary_admin'] ?? false,
                'must_change_password' => true,
            ]);
        };

        // The original System Admin. Never listed in User Management.
        $add(['name' => 'System Administrator', 'username' => 'sysadmin', 'password' => 'cct@sysadmin2026', 'role' => 'system_admin', 'is_primary_admin' => true]);

        $add(['name' => 'Dr. Ramon B. Villanueva', 'username' => 'president', 'password' => 'cct@president2026', 'role' => 'president']);
        $add(['name' => 'Dr. Cecilia M. Ramos', 'username' => 'vpaa', 'password' => 'cct@vpaa2026', 'role' => 'vpaa']);

        $deans = [
            ['Dr. Antonio L. Reyes', 'dean.scs', 'cct@scs2026', 1],
            ['Dr. Lorna P. Mendoza', 'dean.sed', 'cct@sed2026', 2],
            ['Dr. Victor S. Aquino', 'dean.shtm', 'cct@shtm2026', 3],
            ['Dr. Teresa G. Bautista', 'dean.sas', 'cct@sas2026', 4],
            ['Dr. Ernesto D. Castillo', 'dean.sbm', 'cct@sbm2026', 6],
        ];
        foreach ($deans as [$name, $username, $password, $schoolId]) {
            $add(['name' => $name, 'username' => $username, 'password' => $password, 'role' => 'dean', 'school_id' => $schoolId]);
        }

        // Department Heads, looked up by program CODE (IDs can differ between installs).
        $heads = [
            ['Mark Anthony R. Santos', 'dh.bscs', 'cct@bscs2026', 1, 'BSCS'],
            ['Jennifer C. Dela Cruz', 'dh.bsit', 'cct@bsit2026', 1, 'BSIT'],
            ['Angelica M. Navarro', 'dh.bsed.eng', 'cct@bsedeng2026', 2, 'BSED-ENG'],
            ['Rodel P. Manalo', 'dh.bsed.fil', 'cct@bsedfil2026', 2, 'BSED-FIL'],
            ['Kristine V. Domingo', 'dh.bsed.math', 'cct@bsedmath2026', 2, 'BSED-MATH'],
            ['Paolo J. Hernandez', 'dh.bsed.ss', 'cct@bsedss2026', 2, 'BSED-SS'],
            ['Patricia L. Garcia', 'dh.bshm', 'cct@bshm2026', 3, 'BSHM'],
            ['Joseph E. Flores', 'dh.bstm', 'cct@bstm2026', 3, 'BSTM'],
            ['Carmela T. Robles', 'dh.bsba.mm', 'cct@bsbamm2026', 6, 'BSBA-MM'],
            ['Francis A. Gonzales', 'dh.bsba.hrdm', 'cct@bsbahrdm2026', 6, 'BSBA-HRDM'],
            ['Rowena S. Valdez', 'dh.bsoa', 'cct@bsoa2026', 6, 'BSOA'],
        ];
        foreach ($heads as [$name, $username, $password, $schoolId, $code]) {
            $add([
                'name' => $name,
                'username' => $username,
                'password' => $password,
                'role' => 'department_head',
                'school_id' => $schoolId,
                'program_id' => Program::where('code', $code)->value('id'),
            ]);
        }
    }
}
