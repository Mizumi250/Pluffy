<?php

// ── Auth routes — sveltekit-notes ──────────────────────────────────
use App\Http\Controllers\Arkzen\SveltekitNotes\AuthController as SveltekitNotesAuthController;

Route::middleware(['api'])->prefix('/api/sveltekit-notes/auth')->group(function () {
    Route::post('/register', [SveltekitNotesAuthController::class, 'register']);
    Route::post('/login',    [SveltekitNotesAuthController::class, 'login']);
});

Route::middleware(['api', 'auth:sanctum'])->prefix('/api/sveltekit-notes/auth')->group(function () {
    Route::post('/logout', [SveltekitNotesAuthController::class, 'logout']);
    Route::get('/me',      [SveltekitNotesAuthController::class, 'me']);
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
        // Channel name: presence-sveltekit-notes-*
        // Reverb requires the HMAC to cover socketId:channelName:channelData
        // and the response must include channel_data for the member roster.
        if (str_starts_with($channelName, 'presence-sveltekit-notes')) {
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
        // Channel name: private-sveltekit-notes.{userId}
        // Verify user owns the channel, then sign socketId:channelName.
        $expectedPrefix = 'private-sveltekit-notes.';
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
// ── End auth — sveltekit-notes ─────────────────────────────────────


// ============================================================
// ARKZEN GENERATED ROUTES — sveltekit-notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T06:50:17.163928Z
// Resources: Note
// Custom controllers: 
// ============================================================

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Arkzen\SveltekitNotes\NoteController;

use Laravel\Sanctum\Sanctum;
use App\Models\Arkzen\SveltekitNotes\PersonalAccessToken as SveltekitNotesToken;

// v5.1: Scoped per-request — fires only when a route under /api/sveltekit-notes/ is matched.
// This prevents the global Sanctum::usePersonalAccessTokenModel() race condition
// where the last-loaded route file would override all other tatemonos' PAT models.
\Illuminate\Support\Facades\Route::matched(function (\Illuminate\Routing\Events\RouteMatched $event) {
    $uri = $event->request->path();
    if (str_starts_with($uri, 'api/sveltekit-notes/')) {
        \Laravel\Sanctum\Sanctum::usePersonalAccessTokenModel(SveltekitNotesToken::class);
    }
});

// ── Note ─────────────────────────────
Route::middleware(['api', 'auth:sanctum'])
    ->prefix('/api/sveltekit-notes/notes')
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
