<?php

namespace App\Http\Controllers;

use App\Models\School;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class SchoolController extends Controller
{
    public function index()
    {
        return School::where('is_active', true)->get();
    }

    public function store(Request $request)
    {
        $data = School::create($request->validate($this->rules()));

        return response()->json($data, 201);
    }

    public function show(School $school)
    {
        return $school;
    }

    public function update(Request $request, School $school)
    {
        $school->update($request->validate($this->rules($school)));

        return response()->json($school);
    }

    public function destroy(School $school)
    {
        $school->delete();

        return response()->json(['message' => 'Deleted successfully']);
    }

    // Only these fields are accepted; anything else sent is ignored.
    private function rules(?School $school = null): array
    {
        $required = $school ? 'sometimes' : 'required';

        return [
            'name' => [$required, 'string', 'max:150'],
            'code' => [$required, 'string', 'max:20', 'regex:/^[A-Za-z0-9\-]+$/',
                Rule::unique('schools', 'code')->ignore($school?->id)],
            'dean_name' => ['nullable', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:1000'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
