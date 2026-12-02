<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Every signed-in account may make at most 120 requests a minute. A person
        // clicking around never comes close; a script hammering the API is slowed down.
        RateLimiter::for('api', function (Request $request) {
            return Limit::perMinute(120)
                ->by($request->user()?->id ?: $request->ip())
                ->response(fn () => response()->json(
                    ['message' => 'Too many requests. Please wait a minute and try again.'],
                    429
                ));
        });

        // Signed out: each IP address gets its own small allowance per screen, kept
        // separate so a few wrong passwords don't also block "Forgot password?".
        RateLimiter::for('login', fn (Request $request) => Limit::perMinute(10)->by('login|' . $request->ip())
            ->response(fn () => response()->json(['message' => 'Too many login attempts. Wait a minute and try again.'], 429)));

        RateLimiter::for('forgot', fn (Request $request) => Limit::perMinute(3)->by('forgot|' . $request->ip())
            ->response(fn () => response()->json(['message' => 'Too many requests. Wait a minute and try again.'], 429)));
    }
}
