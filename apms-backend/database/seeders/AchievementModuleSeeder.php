<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * What each school records under Departmental Achievements. Runs after the
 * schools exist, so a brand-new install gets every module.
 * Fields marked "shared" are typed once per submission; the rest per name.
 */
class AchievementModuleSeeder extends Seeder
{
    public function run(): void
    {
        $years = ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year'];
        $ranks = ['Champion', '1st Runner-up', '2nd Runner-up', '3rd Runner-up', 'Finalist', 'Special Award', 'Participant'];
        $name = ['key' => 'recipient_name', 'label' => 'Name', 'type' => 'text', 'required' => true];
        $range = ['key' => 'school_year_attended', 'label' => 'School Year Attended', 'type' => 'school_year_range', 'required' => true];
        $notes = ['key' => 'notes', 'label' => 'Notes (optional)', 'type' => 'textarea', 'required' => false, 'shared' => true];
        $student = [
            ['key' => 'recipient_name', 'label' => 'Student Name', 'type' => 'text', 'required' => true],
            ['key' => 'program_id', 'label' => 'Program', 'type' => 'program', 'required' => true],
            ['key' => 'year_level', 'label' => 'Year Level', 'type' => 'select', 'options' => $years, 'required' => true],
        ];
        $general = [
            $name,
            ['key' => 'program_id', 'label' => 'Program', 'type' => 'program', 'required' => false],
            ['key' => 'year_level', 'label' => 'Year Level', 'type' => 'select', 'options' => $years, 'required' => false],
            ['key' => 'title', 'label' => 'Achievement', 'type' => 'text', 'required' => true, 'shared' => true],
            ['key' => 'date_awarded', 'label' => 'Date', 'type' => 'date', 'required' => false, 'shared' => true],
            $notes,
        ];
        $event = fn(string $titleLabel) => [
            ['key' => 'title', 'label' => $titleLabel, 'type' => 'text', 'required' => true, 'shared' => true],
            ['key' => 'placement', 'label' => 'Placement', 'type' => 'select', 'options' => $ranks, 'required' => true, 'shared' => true],
            ['key' => 'date_awarded', 'label' => 'Date', 'type' => 'date', 'required' => true, 'shared' => true],
        ];

        $modules = [
            'SCS' => [
                ['topcit', 'TOPCIT', 'topcit', 'Manually record a student\'s TOPCIT result.', [
                    ['key' => 'recipient_name', 'label' => 'Student Name', 'type' => 'text', 'required' => true],
                    ['key' => 'topcit_level', 'label' => 'TOPCIT Level', 'type' => 'select', 'options' => [1, 2, 3, 4, 5], 'required' => true],
                    ['key' => 'program_id', 'label' => 'Program', 'type' => 'program', 'required' => true],
                    ['key' => 'year_level', 'label' => 'Year Level', 'type' => 'select', 'options' => $years, 'required' => true],
                    $notes,
                ]],
                [
                    'hackathon',
                    'Hackathon',
                    'achievement',
                    'Record a hackathon result and every student on the team.',
                    array_merge($event('Hackathon Name'), $student, [$notes])
                ],
                [
                    'tech_fair',
                    'Tech Fair',
                    'achievement',
                    'Record Tech Fair rankings: the category, the placement and the students.',
                    array_merge($event('Category (e.g. Best in Web Development)'), $student, [$notes])
                ],
                [
                    'dict_exam',
                    'DICT Exam Passers',
                    'achievement',
                    'Record students who passed a DICT certification exam.',
                    array_merge([
                        ['key' => 'exam_name', 'label' => 'DICT Exam', 'type' => 'text', 'required' => true, 'shared' => true],
                        ['key' => 'date_awarded', 'label' => 'Date Passed', 'type' => 'date', 'required' => true, 'shared' => true],
                    ], $student, [$notes])
                ],
            ],
            'SED' => [
                ['let', 'LET Passers', 'board_exam', 'Manually record licensure examination passers.', [$name, $range, $notes]],
            ],
            'SAS' => [
                ['board_exams', 'Board Exams', 'board_exam', 'Psychology and Social Work licensure examination passers.', [
                    $name,
                    ['key' => 'exam_name', 'label' => 'Board Exam', 'type' => 'select', 'options' => ['Psychology', 'Social Work'], 'required' => true, 'shared' => true],
                    $range,
                    $notes,
                ]],
            ],
            'SBM' => [['chra', 'CHRA', 'achievement', 'Manually record a CHRA achievement.', $general]],
            'SPES' => [['lcuaa', 'LCUAA Achievements', 'achievement', 'Manually record an LCUAA achievement.', $general]],
        ];

        foreach ($modules as $schoolCode => $list) {
            $schoolId = DB::table('schools')->where('code', $schoolCode)->value('id');
            if (! $schoolId) {
                continue;
            }
            foreach ($list as $order => [$code, $label, $kind, $description, $fields]) {
                DB::table('achievement_modules')->insertOrIgnore([
                    'school_id' => $schoolId,
                    'code' => $code,
                    'name' => $label,
                    'kind' => $kind,
                    'description' => $description,
                    'fields' => json_encode($fields),
                    'is_active' => true,
                    'sort_order' => $order,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }
    }
}
