<?php

namespace App\Http\Controllers\Arkzen\Support;

use App\Http\Controllers\Controller;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\StreamedResponse;

abstract class LynxSsePollController extends Controller
{
    protected string $model;
    protected array $eventNameMap;

    private const PRESENCE_LEASE_SECONDS = 30;

    public function poll(Request $request, string $channelType)
    {
        if (!in_array($channelType, ['public', 'private', 'presence'], true)) {
            abort(404);
        }

        $user = $request->user('sanctum');
        if ($channelType !== 'public' && !$user) {
            abort(401);
        }

        $afterId = max((int) $request->query('after_id', 0), 0);
        $model = new $this->model();
        $query = $model->newQuery()->where(function (Builder $query) use ($channelType) {
            if ($channelType === 'public') {
                $query->where('channel_type', 'public')->orWhereNull('channel_type');
            } else {
                $query->where('channel_type', $channelType);
            }
        });

        if ($channelType === 'private') {
            if (!$model->getConnection()->getSchemaBuilder()->hasColumn($model->getTable(), 'user_id')) {
                abort(501, 'Private broadcast polling requires a user_id column.');
            }
            $query->where('user_id', $user->getAuthIdentifier());
        }

        $rows = $query->where('id', '>', $afterId)->orderBy('id')->limit(50)->get();
        $lastId = $rows->isEmpty() ? $afterId : (int) $rows->last()->id;
        $body = [
            'messages' => $rows->map(fn ($row) => [
                'event' => $this->eventNameMap[$channelType] ?? null,
                'data' => $row->toArray(),
            ])->values(),
            'last_id' => $lastId,
        ];

        if ($channelType === 'presence') {
            $presenceId = $request->query('presence_id');
            if (!is_string($presenceId) || !preg_match('/^[A-Za-z0-9._:-]{1,128}$/D', $presenceId)) {
                abort(400, 'A valid presence_id is required.');
            }
            $body['presence'] = $this->touchPresenceLease($user, $presenceId);
        }

        return response()->json($body);
    }

    public function stream(Request $request, string $channelType): StreamedResponse
    {
        if (!in_array($channelType, ['public', 'private', 'presence'], true)) {
            abort(404);
        }

        $user = $request->user('sanctum');
        if ($channelType !== 'public' && !$user) {
            abort(401);
        }
        $this->resolveChannelQuery($request, $channelType);

        $lastEventId = $request->header('Last-Event-ID');
        $cursorId = max((int) ($lastEventId ?? $request->query('after_id', 0)), 0);
        $response = new StreamedResponse(function () use ($request, $channelType, $cursorId) {
            $startedAt = microtime(true);
            $lastHeartbeat = $startedAt;
            $lastId = $cursorId;

            echo ": connected\n\n";
            flush();

            while (!connection_aborted() && microtime(true) - $startedAt < 55) {
                $rows = $this->resolveChannelQuery($request, $channelType)
                    ->where('id', '>', $lastId)
                    ->orderBy('id')
                    ->limit(50)
                    ->get();

                foreach ($rows as $row) {
                    $lastId = (int) $row->id;
                    $payload = json_encode([
                        'event' => $this->eventNameMap[$channelType] ?? null,
                        'data' => $row->toArray(),
                    ], JSON_THROW_ON_ERROR);

                    echo "id: {$lastId}\nevent: message\ndata: {$payload}\n\n";
                }

                $now = microtime(true);
                if (!$rows->isEmpty() || $now - $lastHeartbeat >= 15) {
                    if ($rows->isEmpty()) {
                        echo ": keep-alive\n\n";
                    }
                    flush();
                    $lastHeartbeat = $now;
                }
                usleep(1_000_000);
            }
        });

        $response->headers->set('Content-Type', 'text/event-stream');
        $response->headers->set('Cache-Control', 'no-cache');
        $response->headers->set('X-Accel-Buffering', 'no');
        $response->headers->set('Connection', 'keep-alive');

        return $response;
    }

    private function touchPresenceLease($user, string $presenceId): array
    {
        $now = time();
        $cacheKey = 'arkzen:lynx:presence:' . hash('sha256', $this->model);
        $leases = Cache::get($cacheKey, []);
        $leases = array_filter(
            is_array($leases) ? $leases : [],
            fn ($lease) => is_array($lease)
                && isset($lease['last_seen'])
                && $lease['last_seen'] > $now - self::PRESENCE_LEASE_SECONDS
        );

        $userId = (string) $user->getAuthIdentifier();
        $name = $user->name ?: ($user->email ?: $userId);
        $leases[$userId . ':' . $presenceId] = [
            'user_id' => $userId,
            'user_info' => ['name' => $name],
            'last_seen' => $now,
        ];
        Cache::put($cacheKey, $leases, now()->addSeconds(self::PRESENCE_LEASE_SECONDS));

        $ids = [];
        $hash = [];
        foreach ($leases as $lease) {
            $id = (string) $lease['user_id'];
            $ids[$id] = $id;
            $hash[$id] = $lease['user_info'];
        }

        return ['count' => count($ids), 'ids' => array_values($ids), 'hash' => $hash];
    }
}
