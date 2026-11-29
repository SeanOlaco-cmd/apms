<?php

namespace App\Http\Controllers;

use App\Models\Program;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ProgramController extends Controller
{
    public function index(Request $request)
    {
        $request->validate(['school_id' => 'sometimes|integer']);

        $query = Program::where('is_active', true);

        if ($request->has('school_id')) {
            $query->where('school_id', $request->integer('school_id'));
        }

        return $query->get();
    }

    public function store(Request $request)
    {
        $data = Program::create($request->validate($this->rules()));

        return response()->json($data, 201);
    }

    public function show(Program $program)
    {
        return $program;
    }

    public function update(Request $request, Program $program)
    {
        $program->update($request->validate($this->rules($program)));

        return response()->json($program);
    }

    public function destroy(Program $program)
    {
        $program->delete();

        return response()->json(['message' => 'Deleted successfully']);
    }

    // Only these fields are accepted; anything else sent is ignored.
    private function rules(?Program $program = null): array
    {
        $required = $program ? 'sometimes' : 'required';

        return [
            'school_id' => [$required, 'integer', 'exists:schools,id'],
            'name' => [$required, 'string', 'max:150'],
            'code' => [$required, 'string', 'max:20', 'regex:/^[A-Za-z0-9\-]+$/',
                Rule::unique('programs', 'code')->ignore($program?->id)],
            'max_capacity' => ['nullable', 'integer', 'min:0', 'max:100000'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
