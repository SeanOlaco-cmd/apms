<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// A single student movement. Stays a draft (retention_report_id = null)
// until the Department Head submits the period's report.
class RetentionRecord extends Model
{
    // Personal details only the Department Head and the Dean may see.
    // The VPAA and the President get totals and averages instead (Data Privacy Act).
    public const PRIVATE_FIELDS = [
        'student_no',
        'student_name',
        'started_school_year',
        'started_semester',
        'address_area',
        'age',
        'units_taken',
        'total_units',
        'is_scholar',
        'gwa',
        'curriculum_percent',
        'notes',
    ];

    protected $fillable = [
        'retention_report_id',
        'school_id',
        'program_id',
        'academic_period_id',
        'student_no',
        'student_name',
        'started_school_year',
        'started_semester',
        'address_area',
        'age',
        'units_taken',
        'total_units',
        'is_scholar',
        'gwa',
        'type',
        'reason',
        'record_date',
        'notes',
        'recorded_by',
    ];

    protected $appends = ['curriculum_percent'];

    protected function casts(): array
    {
        return [
            'age' => 'integer',
            'units_taken' => 'integer',
            'total_units' => 'integer',
            'is_scholar' => 'boolean',
            'gwa' => 'float',
        ];
    }

    // (units taken / total units) x 100, one decimal. Null when not recorded.
    public function getCurriculumPercentAttribute(): ?float
    {
        if (! $this->total_units || $this->units_taken === null) {
            return null;
        }

        return round($this->units_taken / $this->total_units * 100, 1);
    }

    // Totals and averages without names, for the VPAA and the President.
    public static function profileOf($records): array
    {
        $records = collect($records);
        $avg = fn($values) => $values->isEmpty() ? null : round($values->avg(), 2);

        return [
            'count' => $records->count(),
            'inside_tagaytay' => $records->where('address_area', 'inside')->count(),
            'outside_tagaytay' => $records->where('address_area', 'outside')->count(),
            'scholars' => $records->where('is_scholar', true)->count(),
            'non_scholars' => $records->where('is_scholar', false)->count(),
            'average_age' => $avg($records->pluck('age')->filter(fn($v) => $v !== null)),
            'average_gwa' => $avg($records->pluck('gwa')->filter(fn($v) => $v !== null)),
            'average_curriculum' => $avg($records->map->curriculum_percent->filter(fn($v) => $v !== null)),
        ];
    }

    public function report()
    {
        return $this->belongsTo(RetentionReport::class, 'retention_report_id');
    }
    public function school()
    {
        return $this->belongsTo(School::class);
    }
    public function program()
    {
        return $this->belongsTo(Program::class);
    }
    public function academicPeriod()
    {
        return $this->belongsTo(AcademicPeriod::class);
    }
}
