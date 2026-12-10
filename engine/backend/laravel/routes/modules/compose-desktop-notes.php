<?php

// ── Auth routes — compose-desktop-notes ──────────────────────────────────
use App\Http\Controllers\Arkzen\ComposeDesktopNotes\AuthController as ComposeDesktopNotesAuthController;

Route::middleware(['api'])->prefix('/api/compose-desktop-notes/auth')->group(function () {
    Route::post('/register', [ComposeDesktopNotesAuthController::class, 'register']);
    Route::post('/login',    [ComposeDesktopNotesAuthController::class, 'login']);
});

Route::middleware(['api', 'auth:sanctum'])->prefix('/api/compose-desktop-notes/auth')->group(function () {
    Route::post('/logout', [ComposeDesktopNotesAuthController::class, 'logout']);
    Route::get('/me',      [ComposeDesktopNotesAuthController::class, 'me']);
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
        // Channel name: presence-compose-desktop-notes-*
        // Reverb requires the HMAC to cover socketId:channelName:channelData
        // and the response must include channel_data for the member roster.
        if (str_starts_with($channelName, 'presence-compose-desktop-notes')) {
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
        // Channel name: private-compose-desktop-notes.{userId}
        // Verify user owns the channel, then sign socketId:channelName.
        $expectedPrefix = 'private-compose-desktop-notes.';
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
// ── End auth — compose-desktop-notes ─────────────────────────────────────


// ============================================================
// ARKZEN GENERATED ROUTES — compose-desktop-notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:29:48.472632Z
// Resources: Note
// Custom controllers: 
// ============================================================

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Arkzen\ComposeDesktopNotes\NoteController;

use Laravel\Sanctum\Sanctum;
use App\Models\Arkzen\ComposeDesktopNotes\PersonalAccessToken as ComposeDesktopNotesToken;

// v5.1: Scoped per-request — fires only when a route under /api/compose-desktop-notes/ is matched.
// This prevents the global Sanctum::usePersonalAccessTokenModel() race condition
// where the last-loaded route file would override all other tatemonos' PAT models.
\Illuminate\Support\Facades\Route::matched(function (\Illuminate\Routing\Events\RouteMatched $event) {
    $uri = $event->request->path();
    if (str_starts_with($uri, 'api/compose-desktop-notes/')) {
        \Laravel\Sanctum\Sanctum::usePersonalAccessTokenModel(ComposeDesktopNotesToken::class);
    }
});

// ── Note ─────────────────────────────
Route::middleware(['api', 'auth:sanctum'])
    ->prefix('/api/compose-desktop-notes/notes')
    ->group(function () {

        // index
        Route::get('/', [NoteController::class, 'index']);

        // store
        Route::post('/', [NoteController::class, 'store']);

        // show
        Route::get('/{note}', [NoteController::class, 'show']);

        // update
        Route::put('/{note}', [NoteController::class, 'update']);

        // destroy
        Route::delete('/{note}', [NoteController::class, 'destroy']);

    });
