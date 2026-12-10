<?php

// ── Auth routes — kakitori ──────────────────────────────────
use App\Http\Controllers\Arkzen\Kakitori\AuthController as KakitoriAuthController;

Route::middleware(['api'])->prefix('/api/kakitori/auth')->group(function () {
    Route::post('/register', [KakitoriAuthController::class, 'register']);
    Route::post('/login',    [KakitoriAuthController::class, 'login']);
});

Route::middleware(['api', 'auth:sanctum'])->prefix('/api/kakitori/auth')->group(function () {
    Route::post('/logout', [KakitoriAuthController::class, 'logout']);
    Route::get('/me',      [KakitoriAuthController::class, 'me']);
    Route::post('/broadcasting/auth', function (\Illuminate\Http\Request $request) {
        $user = $request->user();
        if (!$user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $socketId    = $request->input('socket_id');
        $channelName = $request->input('channel_name');

        if (!$socketId || !$channelName) {
            return response()->json(['message' => 'Missing socket_id or channel_name.'], 422);
        }

        $secret = config('reverb.apps.apps.0.secret', env('REVERB_APP_SECRET'));
        $appKey = config('reverb.apps.apps.0.key',    env('REVERB_APP_KEY'));

        // ── Presence channel ──────────────────────────────────────────
        // Channel name: presence-kakitori-*
        // Reverb requires the HMAC to cover socketId:channelName:channelData
        // and the response must include channel_data for the member roster.
        if (str_starts_with($channelName, 'presence-kakitori')) {
            $channelData = json_encode([
                'user_id'   => $user->id,
                'user_info' => ['name' => $user->name ?? $user->email],
            ]);
            $signature = hash_hmac('sha256', "$socketId:$channelName:$channelData", $secret);
            return response()->json([
                'auth'         => "$appKey:$signature",
                'channel_data' => $channelData,
            ]);
        }

        // ── Private channel ───────────────────────────────────────────
        // Channel name: private-kakitori.{userId}
        // Verify user owns the channel, then sign socketId:channelName.
        $expectedPrefix = 'private-kakitori.';
        if (!str_starts_with($channelName, $expectedPrefix)) {
            return response()->json(['message' => 'Invalid channel prefix.'], 403);
        }

        $channelUserId = (int) substr($channelName, strlen($expectedPrefix));
        if ($channelUserId !== (int) $user->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $signature = hash_hmac('sha256', "$socketId:$channelName", $secret);
        return response()->json(['auth' => "$appKey:$signature"]);
    });
});
// ── End auth — kakitori ─────────────────────────────────────


// ============================================================
// ARKZEN GENERATED ROUTES — kakitori
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:33:22.163311Z
// Resources: SyncSnapshot
// Custom controllers: 
// ============================================================

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Arkzen\Kakitori\SyncSnapshotController;

use Laravel\Sanctum\Sanctum;
use App\Models\Arkzen\Kakitori\PersonalAccessToken as KakitoriToken;

// v5.1: Scoped per-request — fires only when a route under /api/kakitori/ is matched.
// This prevents the global Sanctum::usePersonalAccessTokenModel() race condition
// where the last-loaded route file would override all other tatemonos' PAT models.
\Illuminate\Support\Facades\Route::matched(function (\Illuminate\Routing\Events\RouteMatched $event) {
    $uri = $event->request->path();
    if (str_starts_with($uri, 'api/kakitori/')) {
        \Laravel\Sanctum\Sanctum::usePersonalAccessTokenModel(KakitoriToken::class);
    }
});

// ── SyncSnapshot ─────────────────────────────
Route::middleware(['api', 'auth:sanctum'])
    ->prefix('/api/kakitori/snapshots')
    ->group(function () {

        // List snapshots. The app keeps the row whose user_id is the signed in user. v1 is meant for one owner, see the notes in the plan.
        Route::get('/', [SyncSnapshotController::class, 'index']);

        // Create the first cloud snapshot of this learner's study data
        Route::post('/', [SyncSnapshotController::class, 'store']);

        // Replace the cloud snapshot with the latest study data from a device
        Route::put('/{syncSnapshot}', [SyncSnapshotController::class, 'update']);

        // Delete the cloud snapshot
        Route::delete('/{syncSnapshot}', [SyncSnapshotController::class, 'destroy']);

    });
