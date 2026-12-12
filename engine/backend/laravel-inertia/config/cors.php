<?php

/*
|--------------------------------------------------------------------------
| Cross-Origin Resource Sharing
|--------------------------------------------------------------------------
| Same policy as the other Arkzen backends (Express, FastAPI, ASP.NET, Rust,
| Go, Spring Boot): any origin, any method, any header, no cookies. This lets
| browser extensions (chrome-extension://, moz-extension://), native webviews
| and separately hosted frontends call the API.
|
| To restrict it, set CORS_ALLOWED_ORIGINS in .env to a comma separated list,
| for example: https://app.example.com,chrome-extension://abcdefghijklmnop
| Laravel's built-in HandleCors middleware reads this file.
*/

return [
    'paths' => ['*'],

    'allowed_methods' => ['*'],

    'allowed_origins' => array_values(array_filter(array_map(
        'trim',
        explode(',', (string) env('CORS_ALLOWED_ORIGINS', '*'))
    ))),

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false,
];
