<?php

namespace App\Arkzen\Builders;

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;

class SsePollBuilder
{
    public static function build(array $module): void
    {
        $events = $module['realtimes']['events'] ?? [];
        if (empty($events)) return;

        $api = self::findBroadcastApi($module['apis'] ?? []);
        if (!$api) return;

        $slug = $module['name'];
        $slugNs = EventBuilder::toNamespace($slug);
        $eventMap = [];
        foreach ($events as $name => $config) {
            $config = is_array($config) ? $config : [];
            if (empty($config['channel'])) continue;
            $type = $config['type'] ?? 'public';
            $eventMap[$type] ??= "{$slug}.{$name}";
        }

        $controllerDir = app_path("Http/Controllers/Arkzen/{$slugNs}");
        File::ensureDirectoryExists($controllerDir);
        $eventMapLines = [];
        foreach ($eventMap as $type => $name) {
            $eventMapLines[] = "        '{$type}' => '{$name}',";
        }
        $model = $api['model'];
        $controller = "<?php\n\n"
            . "namespace App\\Http\\Controllers\\Arkzen\\{$slugNs};\n\n"
            . "use App\\Http\\Controllers\\Arkzen\\Support\\LynxSsePollController;\n"
            . "use App\\Models\\Arkzen\\{$slugNs}\\{$model};\n\n"
            . "class SseController extends LynxSsePollController\n"
            . "{\n"
            . "    protected string \$model = {$model}::class;\n"
            . "    protected array \$eventNameMap = [\n"
            . implode("\n", $eventMapLines) . "\n"
            . "    ];\n"
            . "}\n";
        File::put(app_path("Http/Controllers/Arkzen/{$slugNs}/SseController.php"), $controller);

        $routeFile = base_path("routes/modules/{$slug}.php");
        if (!File::exists($routeFile)) {
            Log::warning("[Arkzen SSE poll] Route file missing for: {$slug}");
            return;
        }
        $content = File::get($routeFile);
        $routes = '';
        if (!str_contains($content, "/sse/{channelType}")) {
            $routes .= "\n// Lynx streaming SSE bridge\n"
                . "Route::middleware(['api'])\n"
                . "    ->prefix('/api/{$slug}/sse')\n"
                . "    ->group(function () {\n"
                . "        Route::get('/{channelType}', [\\App\\Http\\Controllers\\Arkzen\\{$slugNs}\\SseController::class, 'stream']);\n"
                . "    });\n";
        }
        if (!str_contains($content, "/sse-poll/{channelType}")) {
            $routes .= "\n// Lynx JSON polling fallback\n"
                . "Route::middleware(['api'])\n"
                . "    ->prefix('/api/{$slug}/sse-poll')\n"
                . "    ->group(function () {\n"
                . "        Route::get('/{channelType}', [\\App\\Http\\Controllers\\Arkzen\\{$slugNs}\\SseController::class, 'poll']);\n"
                . "    });\n";
        }
        if ($routes === '') return;
        File::put($routeFile, $content . $routes);
        Log::info("[Arkzen SSE] Routes generated for: {$slug}");
    }

    private static function findBroadcastApi(array $apis): ?array
    {
        foreach ($apis as $api) {
            foreach (($api['endpoints'] ?? []) as $endpoint) {
                if (($endpoint['type'] ?? null) === 'broadcast') return $api;
            }
        }
        return null;
    }
}
