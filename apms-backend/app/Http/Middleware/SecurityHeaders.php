<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/*
 * Adds the standard protective headers to every response from the backend:
 *  - nosniff:        the browser must not guess file types (stops some script tricks)
 *  - frame / CSP:    no other site may put APMS inside a frame (clickjacking)
 *  - referrer:       addresses aren't leaked to other sites
 *  - permissions:    no camera, microphone or location
 *  - HSTS:           once on HTTPS, browsers stay on HTTPS
 * It also hides the PHP version the server would otherwise announce.
 */
class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if (function_exists('header_remove')) {
            header_remove('X-Powered-By');
        }
        $response->headers->remove('X-Powered-By');
        $response->headers->remove('Server');

        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('X-Frame-Options', 'DENY');
        $response->headers->set('Referrer-Policy', 'no-referrer');
        $response->headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
        $response->headers->set('Cross-Origin-Opener-Policy', 'same-origin');

        // The API only ever returns data, never pages, so it can be locked down completely.
        if ($request->is('api/*')) {
            $response->headers->set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
            $response->headers->set('Cache-Control', 'no-store, private');
        } else {
            $response->headers->set('Content-Security-Policy', "frame-ancestors 'none'");
        }

        if ($request->isSecure()) {
            $response->headers->set('Strict-Transport-Security', 'max-age=31536000');
        }

        return $response;
    }
}
