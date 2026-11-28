<?php

namespace App\Http\Controllers;

use App\Models\AcademicPeriod;
use App\Models\RetentionRecord;
use App\Models\RetentionReport;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Individual student-movement records (dropped / transferee / shiftee).
 * Department Heads add them at any time; they stay editable drafts until
 * submitted in a batch (see RetentionReportController).
 */
class RetentionRecordController extends Controller
{
    public const TYPES = ['dropped', 'transferee_in', 'transferee_out', 'shiftee_in', 'shiftee_out'];

    public function index(Request $request)
    {
        $user = $request->user();
        $query = RetentionRecord::with(['report:id,status', 'program', 'school', 'academicPeriod'])
            ->latest('record_date')->latest('id');

        if ($request->filled('academic_period_id')) {
            $query->where('academic_period_id', $request->academic_period_id);
        }

        switch ($user->role) {
            case 'department_head':
                $query->where('program_id', $user->program_id);
                break;
            case 'dean':
                $query->where('school_id', $user->school_id)->whereNotNull('retention_report_id');
                break;
            case 'vpaa':
                $query->whereHas('report', fn($q) => $q->whereIn('status', ['dean_approved', 'approved']));
                break;
            case 'president':
                $query->whereHas('report', fn($q) => $q->where('status', 'approved'));
                break;
            default:
                $query->whereRaw('1 = 0');
        }

        $records = $query->get();

        // The VPAA and the President never see a student's personal details.
        if (in_array($user->role, ['vpaa', 'president'], true)) {
            $records->each->makeHidden(RetentionRecord::PRIVATE_FIELDS);
        }

        return $records;
    }

    public function store(Request $request)
    {
        $user = $request->user();
        abort_unless($user->program_id, 422, 'Your account is not assigned to a program.');

        $data = $this->validated($request);
        $this->checkProfile($data, (int) $data['academic_period_id']);

        // Records can be added at any time. A batch that was returned for
        // correction takes new records in; otherwise they wait as drafts
        // until the Department Head submits the next batch.
        $returned = RetentionReport::where('program_id', $user->program_id)
            ->where('academic_period_id', $data['academic_period_id'])
            ->where('status', 'rejected')->latest('id')->first();

        $duplicate = RetentionRecord::where('program_id', $user->program_id)
            ->where('academic_period_id', $data['academic_period_id'])
            ->where('student_no', $data['student_no'])
            ->where('type', $data['type'])
            ->exists();
        if ($duplicate) {
            throw ValidationException::withMessages([
                'student_no' => 'This student already has a record of that type for the period.',
            ]);
        }

        $record = RetentionRecord::create($data + [
            'school_id' => $user->school_id,
            'program_id' => $user->program_id,
            'retention_report_id' => $returned?->id,
            'recorded_by' => $user->id,
        ]);

        return response()->json($record->load('report:id,status'), 201);
    }

    public function update(Request $request, RetentionRecord $retentionRecord)
    {
        $this->authorizeEdit($request, $retentionRecord);

        $data = $this->validated($request, true);
        unset($data['academic_period_id']);
        $this->checkProfile($data, (int) $retentionRecord->academic_period_id, $retentionRecord);

        $retentionRecord->update($data);

        return response()->json($retentionRecord->load('report:id,status'));
    }

    public function destroy(Request $request, RetentionRecord $retentionRecord)
    {
        $this->authorizeEdit($request, $retentionRecord);
        $retentionRecord->delete();

        return response()->json(['message' => 'Deleted successfully']);
    }

    // Drafts and records in a returned batch can be changed; submitted and approved ones cannot.
    private function authorizeEdit(Request $request, RetentionRecord $record): void
    {
        $user = $request->user();
        abort_unless((int) $record->program_id === (int) $user->program_id, 403, 'Not your program.');

        $record->loadMissing('report');
        abort_if($record->report && $record->report->status !== 'rejected', 403, 'This record is part of a submitted report and is locked.');
    }

    private function validated(Request $request, bool $partial = false): array
    {
        $req = $partial ? 'sometimes' : 'required';

        return $request->validate([
            'academic_period_id' => "{$req}|exists:academic_periods,id",
            'student_no' => ["{$req}", 'regex:/^\d{1,10}$/'],
            'student_name' => "{$req}|string|max:255",
            'started_school_year' => ["{$req}", 'regex:/^\d{4}-\d{4}$/'],
            'started_semester' => "{$req}|in:1st,2nd,Summer",
            'address_area' => "{$req}|in:inside,outside",
            'age' => "{$req}|integer|between:14,80",
            'units_taken' => "{$req}|integer|min:0|max:400",
            'total_units' => "{$req}|integer|min:1|max:400",
            'is_scholar' => "{$req}|boolean",
            'gwa' => 'nullable|numeric|between:1,5',
            'type' => "{$req}|in:" . implode(',', self::TYPES),
            'reason' => "{$req}|string|max:255",
            'record_date' => "{$req}|date|before_or_equal:today",
            'notes' => 'nullable|string',
        ], [
            'student_no.regex' => 'Student number must be numbers only, up to 10 digits.',
            'started_school_year.regex' => 'Pick the school year the student started.',
            'age.between' => 'Age must be between 14 and 80.',
            'total_units.min' => 'Total units must be at least 1.',
            'gwa.between' => 'GWA must be from 1.00 to 5.00 (1.00 is the highest).',
        ]);
    }

    // Checks that need more than one field: units, and when the student started.
    private function checkProfile(array $data, int $periodId, ?RetentionRecord $existing = null): void
    {
        $taken = $data['units_taken'] ?? $existing?->units_taken;
        $total = $data['total_units'] ?? $existing?->total_units;
        if ($taken !== null && $total !== null && $taken > $total) {
            throw ValidationException::withMessages(['units_taken' => 'Units taken cannot be more than the total units of the curriculum.']);
        }

        $year = $data['started_school_year'] ?? $existing?->started_school_year;
        $semester = $data['started_semester'] ?? $existing?->started_semester;
        if (! $year) {
            return;
        }

        [$from, $to] = array_map('intval', explode('-', $year) + [0, 0]);
        if ($to !== $from + 1) {
            throw ValidationException::withMessages(['started_school_year' => 'The school year must be two years in a row, like 2024-2025.']);
        }

        // A student cannot have started after the period they left in.
        $period = AcademicPeriod::find($periodId);
        if ($period) {
            $order = ['1st' => 1, '2nd' => 2, 'Summer' => 3];
            $periodStart = (int) substr($period->school_year, 0, 4);
            $later = $from > $periodStart
                || ($from === $periodStart && ($order[$semester] ?? 0) > ($order[$period->semester] ?? 0));
            if ($later) {
                throw ValidationException::withMessages([
                    'started_school_year' => 'The student cannot have started after the current period.',
                ]);
            }
        }
    }
}
