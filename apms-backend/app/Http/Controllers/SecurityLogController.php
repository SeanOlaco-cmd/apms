<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\LoginEvent;
use App\Models\User;
use Illuminate\Http\Request;

/**
 * Login history and activity log, for the System Admin. Newest first,
 * at most 500 rows per request; use the filters to look further back.
 */
class SecurityLogController extends Controller
{
    private const LIMIT = 500;

    public function logins(Request $request)
    {
        $request->validate([
            'search' => 'nullable|string|max:100',
            'event' => 'nullable|in:success,failed,locked,blocked,logout,password_reset',
            'from' => 'nullable|date',
            'to' => 'nullable|date',
        ]);

        $query = LoginEvent::with('user:id,name,username,role')->latest('id');
        $this->dates($query, $request);
        if ($request->filled('event')) {
            $query->where('event', $request->event);
        }
        if ($request->filled('search')) {
            $needle = '%' . $request->search . '%';
            $query->where(fn ($q) => $q->where('username', 'like', $needle)
                ->orWhere('ip', 'like', $needle)
                ->orWhereHas('user', fn ($u) => $u->where('name', 'like', $needle)));
        }

        return response()->json([
            'events' => $query->limit(self::LIMIT)->get(),
            'summary' => [
                'failed_24h' => LoginEvent::whereIn('event', ['failed', 'blocked'])->where('created_at', '>=', now()->subDay())->count(),
                'logins_24h' => LoginEvent::where('event', 'success')->where('created_at', '>=', now()->subDay())->count(),
                'locked_now' => User::where('locked_until', '>', now())->count(),
            ],
        ]);
    }

    public function activity(Request $request)
    {
        $request->validate([
            'search' => 'nullable|string|max:100',
            'action' => 'nullable|string|max:40',
            'from' => 'nullable|date',
            'to' => 'nullable|date',
        ]);

        $query = ActivityLog::latest('id');
        $this->dates($query, $request);
        if ($request->filled('action')) {
            $query->where('action', 'like', $request->action . '%');
        }
        if ($request->filled('search')) {
            $needle = '%' . $request->search . '%';
            $query->where(fn ($q) => $q->where('user_name', 'like', $needle)->orWhere('description', 'like', $needle));
        }

        return response()->json($query->limit(self::LIMIT)->get());
    }

    private function dates($query, Request $request): void
    {
        if ($request->filled('from')) {
            $query->where('created_at', '>=', $request->date('from')->startOfDay());
        }
        if ($request->filled('to')) {
            $query->where('created_at', '<=', $request->date('to')->endOfDay());
        }
    }
}
