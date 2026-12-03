<?php

// ── Auth routes — ext-side-journal ──────────────────────────────────
use App\Http\Controllers\Arkzen\ExtSideJournal\AuthController as ExtSideJournalAuthController;

Route::middleware(['api'])->prefix('/api/ext-side-journal/auth')->group(function () {
    Route::post('/register', [ExtSideJournalAuthController::class, 'register']);
    Route::post('/login',    [ExtSideJournalAuthController::class, 'login']);
});

Route::middleware(['api', 'auth:sanctum'])->prefix('/api/ext-side-journal/auth')->group(function () {
    Route::post('/logout', [ExtSideJournalAuthController::class, 'logout']);
    Route::get('/me',      [ExtSideJournalAuthController::class, 'me']);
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
        // Channel name: presence-ext-side-journal-*
        // Reverb requires the HMAC to cover socketId:channelName:channelData
        // and the response must include channel_data for the member roster.
        if (str_starts_with($channelName, 'presence-ext-side-journal')) {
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
        // Channel name: private-ext-side-journal.{userId}
        // Verify user owns the channel, then sign socketId:channelName.
        $expectedPrefix = 'private-ext-side-journal.';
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
// ── End auth — ext-side-journal ─────────────────────────────────────


// ============================================================
// ARKZEN GENERATED ROUTES — ext-side-journal
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-03T06:52:03.833398Z
// Resources: Entry
// Custom controllers: 
// ============================================================

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Arkzen\ExtSideJournal\EntryController;

use Laravel\Sanctum\Sanctum;
use App\Models\Arkzen\ExtSideJournal\PersonalAccessToken as ExtSideJournalToken;

// v5.1: Scoped per-request — fires only when a route under /api/ext-side-journal/ is matched.
// This prevents the global Sanctum::usePersonalAccessTokenModel() race condition
// where the last-loaded route file would override all other tatemonos' PAT models.
\Illuminate\Support\Facades\Route::matched(function (\Illuminate\Routing\Events\RouteMatched $event) {
    $uri = $event->request->path();
    if (str_starts_with($uri, 'api/ext-side-journal/')) {
        \Laravel\Sanctum\Sanctum::usePersonalAccessTokenModel(ExtSideJournalToken::class);
    }
});

// ── Entry ─────────────────────────────
Route::middleware(['api', 'auth:sanctum'])
    ->prefix('/api/ext-side-journal')
    ->group(function () {

        // List entries
        Route::get('/entries', [EntryController::class, 'index']);

        // Add an entry
        Route::post('/entries', [EntryController::class, 'store']);

        // Delete an entry
        Route::delete('/entries/{entry}', [EntryController::class, 'destroy']);

    });
