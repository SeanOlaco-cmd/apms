<?php

/*
 * Only the APMS frontend may call the API from a browser.
 *
 * FRONTEND_URL in .env lists the allowed addresses, separated by commas, e.g.
 *   FRONTEND_URL=https://industrious-wisdom-production.up.railway.app
 *   FRONTEND_URL=http://192.168.1.50,http://apms.cct.local
 * No trailing slash. When it isn't set, only the local Vite dev server is allowed.
 */
$origins = array_values(array_filter(array_map(
    fn ($url) => rtrim(trim($url), '/'),
    explode(',', (string) env('FRONTEND_URL', 'http://localhost:5173,http://127.0.0.1:5173'))
)));

return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],
    'allowed_methods' => ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    'allowed_origins' => $origins,
    'allowed_origins_patterns' => [],
    'allowed_headers' => ['Accept', 'Authorization', 'Content-Type', 'X-Requested-With', 'X-XSRF-TOKEN'],
    'exposed_headers' => ['Content-Disposition'],
    'max_age' => 600,
    'supports_credentials' => false,
];
