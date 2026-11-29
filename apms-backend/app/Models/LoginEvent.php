<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class LoginEvent extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['user_id', 'username', 'event', 'ip', 'user_agent'];

    public static function record(Request $request, string $event, ?User $user = null, ?string $username = null): void
    {
        static::create([
            'user_id' => $user?->id,
            'username' => mb_substr((string) ($username ?? $user?->username), 0, 60),
            'event' => $event,
            'ip' => $request->ip(),
            'user_agent' => mb_substr((string) $request->userAgent(), 0, 255),
        ]);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
