<?php

namespace App\Http\Controllers;

use App\Models\AcademicPeriod;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AcademicPeriodController extends Controller
{
    public function index()
    {
        return AcademicPeriod::orderByDesc('school_year')
            ->orderBy('semester')
            ->get();
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'school_year' => ['required', 'string', 'regex:/^\d{4}-\d{4}$/', $this->consecutiveYears()],
            'semester' => ['required', Rule::in(['1st', '2nd', 'Summer'])],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after:start_date'],
            'is_active' => ['boolean'],
        ], $this->messages());

        // One school year may only have one of each semester.
        $exists = AcademicPeriod::where('school_year', $validated['school_year'])
            ->where('semester', $validated['semester'])
            ->exists();

        if ($exists) {
            return response()->json([
                'message' => 'That school year and semester already exists.',
                'errors' => ['semester' => ['That school year and semester already exists.']],
            ], 422);
        }

        $period = DB::transaction(function () use ($validated) {
            $period = AcademicPeriod::create($validated);

            if ($period->is_active) {
                $this->deactivateOthers($period->id);
            }

            return $period;
        });

        return response()->json($period, 201);
    }

    public function show(AcademicPeriod $academicPeriod)
    {
        return $academicPeriod;
    }

    public function update(Request $request, AcademicPeriod $academicPeriod)
    {
        $validated = $request->validate([
            'school_year' => ['sometimes', 'string', 'regex:/^\d{4}-\d{4}$/', $this->consecutiveYears()],
            'semester' => ['sometimes', Rule::in(['1st', '2nd', 'Summer'])],
            'start_date' => ['sometimes', 'required', 'date'],
            'end_date' => ['sometimes', 'required', 'date', 'after:start_date'],
            'is_active' => ['sometimes', 'boolean'],
        ], $this->messages());

        // Dates are required now; an old period without them must get both when edited.
        $start = $validated['start_date'] ?? $academicPeriod->start_date;
        $end = $validated['end_date'] ?? $academicPeriod->end_date;
        if ((! $start || ! $end) && ! (count($validated) === 1 && isset($validated['is_active']))) {
            return response()->json([
                'message' => 'Please set both the start date and the end date.',
                'errors' => ['start_date' => ['Please set both the start date and the end date.']],
            ], 422);
        }

        // Check the RESULTING pair (existing values merged with whatever
        // was actually submitted) against every other row — not just
        // whatever field happened to be in this request.
        $resultingYear = $validated['school_year'] ?? $academicPeriod->school_year;
        $resultingSemester = $validated['semester'] ?? $academicPeriod->semester;

        $duplicate = AcademicPeriod::where('school_year', $resultingYear)
            ->where('semester', $resultingSemester)
            ->where('id', '!=', $academicPeriod->id)
            ->exists();

        if ($duplicate) {
            return response()->json([
                'message' => 'That school year and semester already exists.',
                'errors' => ['semester' => ['That school year and semester already exists.']],
            ], 422);
        }

        DB::transaction(function () use ($academicPeriod, $validated) {
            $academicPeriod->update($validated);

            if ($academicPeriod->is_active) {
                $this->deactivateOthers($academicPeriod->id);
            }
        });

        return response()->json($academicPeriod->fresh());
    }

    public function destroy(AcademicPeriod $academicPeriod)
    {
        // Refuse to delete a period that already has data hanging off it,
        // otherwise the foreign keys blow up mid-demo.
        $tables = [
            'enrollment_data',
            'retention_rates',
            'shiftee_transferee_data',
            'faculty_performance',
            'faculty_achievements',
            'board_exam_results',
            'student_performance',
            'class_monitoring',
            'employee_data',
            'retention_reports',
            'retention_records',
            'dept_achievements',
            'class_monitoring_logs',
        ];

        foreach ($tables as $table) {
            if (! DB::getSchemaBuilder()->hasTable($table)) {
                continue;
            }

            if (DB::table($table)->where('academic_period_id', $academicPeriod->id)->exists()) {
                return response()->json([
                    'message' => 'This academic period already has submitted records and cannot be deleted.',
                ], 409);
            }
        }

        $academicPeriod->delete();

        return response()->json(['message' => 'Deleted successfully']);
    }

    // "2026-2027" is fine, "2026-2029" is not.
    private function consecutiveYears(): \Closure
    {
        return function (string $attribute, $value, \Closure $fail) {
            [$a, $b] = array_map('intval', explode('-', (string) $value) + [0, 0]);
            if ($b !== $a + 1) {
                $fail('The school year must be two years in a row, like 2026-2027.');
            }
        };
    }

    private function messages(): array
    {
        return [
            'school_year.regex' => 'School year must look like 2026-2027.',
            'start_date.required' => 'The start date is required.',
            'end_date.required' => 'The end date is required.',
            'end_date.after' => 'The end date must be after the start date.',
        ];
    }

    /**
     * Only one academic period may be active at a time.
     */
    protected function deactivateOthers(int $keepId): void
    {
        AcademicPeriod::where('id', '!=', $keepId)
            ->where('is_active', true)
            ->update(['is_active' => false]);
    }
}
