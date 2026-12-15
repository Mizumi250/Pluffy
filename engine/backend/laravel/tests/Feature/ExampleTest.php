<?php

namespace Tests\Feature;

use Tests\TestCase;

class ExampleTest extends TestCase
{
    /**
     * The app has no "/" route (web.php is empty). Its public entry point is the engine's health check, which the
     * frontend bridge pings on startup.
     */
    public function test_the_engine_health_endpoint_responds(): void
    {
        $response = $this->getJson('/arkzen/health');

        $response->assertOk();
        $response->assertJsonPath('status', 'ok');
    }
}
