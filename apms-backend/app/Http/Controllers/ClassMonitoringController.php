<?php

namespace App\Http\Controllers;

use App\Models\ClassMonitoring;
use Illuminate\Http\Request;

class ClassMonitoringController extends Controller
{
    public function index()
    {
        return ClassMonitoring::with(['school', 'program', 'academicPeriod'])->get();
    }

    public function store(Request $request)
    {
        $data = ClassMonitoring::create([
            ...$request->validate($this->rules()),
            'submitted_by' => $request->user()->id,
            'status' => 'pending',
        ]);

        return response()->json($data, 201);
    }

    public function show(ClassMonitoring $classMonitoring)
    {
        return $classMonitoring->load(['school', 'program', 'academicPeriod']);
    }

    public function update(Request $request, ClassMonitoring $classMonitoring)
    {
        // Who submitted it and its status can't be changed through here.
        $classMonitoring->update($request->validate($this->rules(true)));

        return response()->json($classMonitoring);
    }

    public function destroy(ClassMonitoring $classMonitoring)
    {
        $classMonitoring->delete();

        return response()->json(['message' => 'Deleted successfully']);
    }

    // Only these fields are accepted; anything else sent is ignored.
    private function rules(bool $updating = false): array
    {
        $required = $updating ? 'sometimes' : 'required';

        return [
            'school_id' => [$required, 'integer', 'exists:schools,id'],
            'program_id' => [$required, 'integer', 'exists:programs,id'],
            'academic_period_id' => [$required, 'integer', 'exists:academic_periods,id'],
            'subject_name' => [$required, 'string', 'max:150'],
            'subject_code' => ['nullable', 'string', 'max:30'],
            'instructor_name' => [$required, 'string', 'max:150'],
            'total_students' => [$required, 'integer', 'min:0', 'max:10000'],
            'passing' => [$required, 'integer', 'min:0', 'max:10000'],
            'failing' => [$required, 'integer', 'min:0', 'max:10000'],
            'incomplete' => [$required, 'integer', 'min:0', 'max:10000'],
            'dropped' => [$required, 'integer', 'min:0', 'max:10000'],
            'passing_rate' => [$required, 'numeric', 'min:0', 'max:100'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
