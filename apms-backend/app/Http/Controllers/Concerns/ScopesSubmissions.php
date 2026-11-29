<?php

namespace App\Http\Controllers\Concerns;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;

/*
 * One set of rules for who may see or delete a submitted record, shared by the
 * Department Head report modules (Enrollment, Retention, Shiftee/Transferee,
 * Faculty Performance, Achievements, Board Exam, Student Performance).
 *
 *  - Department Head: only their own program (or their own school for the
 *    school-level modules: Faculty Performance and Achievements)
 *  - Dean:            only their own school
 *  - VPAA:            every school (they review all of them)
 *  - President:       only fully approved records
 *
 * Without this, anyone signed in could open or delete another school's
 * record just by changing the number in the address.
 */
trait ScopesSubmissions
{
    protected function scopeSubmissions($query, User $user, bool $byProgram = true)
    {
        return match ($user->role) {
            'department_head' => $byProgram
                ? $query->where('school_id', $user->school_id)->where('program_id', $user->program_id)
                : $query->where('school_id', $user->school_id),
            'dean' => $query->where('school_id', $user->school_id),
            'president' => $query->where('status', 'approved'),
            'vpaa' => $query,
            default => $query->whereRaw('1 = 0'),
        };
    }

    protected function authorizeSubmissionView(User $user, Model $record, bool $byProgram = true): void
    {
        $sameSchool = (int) $record->school_id === (int) $user->school_id;

        $allowed = match ($user->role) {
            'department_head' => $sameSchool && (! $byProgram || (int) $record->program_id === (int) $user->program_id),
            'dean' => $sameSchool,
            'president' => $record->status === 'approved',
            'vpaa' => true,
            default => false,
        };

        abort_unless($allowed, 404, 'Record not found.');
    }

    // Only the Dean of that school may delete, and never once it is fully approved.
    protected function authorizeSubmissionDelete(User $user, Model $record): void
    {
        abort_unless((int) $record->school_id === (int) $user->school_id, 404, 'Record not found.');
        abort_if($record->status === 'approved', 403, 'Approved records can no longer be deleted.');
    }
}
