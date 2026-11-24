<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    // Fields marked "shared" are typed once per submission; the rest are typed per name.
    public function up(): void
    {
        Schema::table('dept_achievements', function (Blueprint $table) {
            $table->string('placement', 60)->nullable()->after('title');
        });

        $db = fn() => \Illuminate\Support\Facades\DB::table('achievement_modules');

        // Existing modules: the event-wide fields are shared by every name in a submission.
        foreach ($db()->get() as $module) {
            $fields = json_decode($module->fields, true) ?: [];
            foreach ($fields as &$field) {
                if (in_array($field['key'] ?? '', ['title', 'date_awarded', 'exam_name', 'notes'], true)) {
                    $field['shared'] = true;
                }
            }
            unset($field);
            $db()->where('id', $module->id)->update(['fields' => json_encode($fields)]);
        }

        $scs = \Illuminate\Support\Facades\DB::table('schools')->where('code', 'SCS')->value('id');
        if (! $scs) {
            return;
        }

        $years = ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year'];
        $ranks = ['Champion', '1st Runner-up', '2nd Runner-up', '3rd Runner-up', 'Finalist', 'Special Award', 'Participant'];
        $person = [
            ['key' => 'recipient_name', 'label' => 'Student Name', 'type' => 'text', 'required' => true],
            ['key' => 'program_id', 'label' => 'Program', 'type' => 'program', 'required' => true],
            ['key' => 'year_level', 'label' => 'Year Level', 'type' => 'select', 'options' => $years, 'required' => true],
        ];
        $notes = ['key' => 'notes', 'label' => 'Notes (optional)', 'type' => 'textarea', 'required' => false, 'shared' => true];

        $modules = [
            [
                'code' => 'hackathon',
                'name' => 'Hackathon',
                'description' => 'Record a hackathon result and every student on the team.',
                'fields' => array_merge([
                    ['key' => 'title', 'label' => 'Hackathon Name', 'type' => 'text', 'required' => true, 'shared' => true],
                    ['key' => 'placement', 'label' => 'Placement', 'type' => 'select', 'options' => $ranks, 'required' => true, 'shared' => true],
                    ['key' => 'date_awarded', 'label' => 'Date', 'type' => 'date', 'required' => true, 'shared' => true],
                ], $person, [$notes]),
            ],
            [
                'code' => 'tech_fair',
                'name' => 'Tech Fair',
                'description' => 'Record Tech Fair rankings: the category, the placement and the students.',
                'fields' => array_merge([
                    ['key' => 'title', 'label' => 'Category (e.g. Best in Web Development)', 'type' => 'text', 'required' => true, 'shared' => true],
                    ['key' => 'placement', 'label' => 'Placement', 'type' => 'select', 'options' => $ranks, 'required' => true, 'shared' => true],
                    ['key' => 'date_awarded', 'label' => 'Date', 'type' => 'date', 'required' => true, 'shared' => true],
                ], $person, [$notes]),
            ],
            [
                'code' => 'dict_exam',
                'name' => 'DICT Exam Passers',
                'description' => 'Record students who passed a DICT certification exam.',
                'fields' => array_merge([
                    ['key' => 'exam_name', 'label' => 'DICT Exam', 'type' => 'text', 'required' => true, 'shared' => true],
                    ['key' => 'date_awarded', 'label' => 'Date Passed', 'type' => 'date', 'required' => true, 'shared' => true],
                ], $person, [$notes]),
            ],
        ];

        foreach ($modules as $i => $module) {
            $db()->insertOrIgnore([
                'school_id' => $scs,
                'code' => $module['code'],
                'name' => $module['name'],
                'kind' => 'achievement',
                'description' => $module['description'],
                'fields' => json_encode($module['fields']),
                'is_active' => true,
                'sort_order' => $i + 1, // after TOPCIT
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        \Illuminate\Support\Facades\DB::table('achievement_modules')
            ->whereIn('code', ['hackathon', 'tech_fair', 'dict_exam'])->delete();

        Schema::table('dept_achievements', function (Blueprint $table) {
            $table->dropColumn('placement');
        });
    }
};
