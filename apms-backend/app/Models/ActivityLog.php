<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ActivityLog extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['user_id', 'user_name', 'role', 'action', 'subject', 'subject_id', 'description', 'ip'];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
