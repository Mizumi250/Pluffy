<?php

// ── Auth routes — plufflow ──────────────────────────────────
use App\Http\Controllers\Arkzen\Plufflow\AuthController as PlufflowAuthController;

Route::middleware(['api'])->prefix('/api/plufflow/auth')->group(function () {
    Route::post('/register', [PlufflowAuthController::class, 'register']);
    Route::post('/login',    [PlufflowAuthController::class, 'login']);
});

Route::middleware(['api', 'auth:sanctum'])->prefix('/api/plufflow/auth')->group(function () {
    Route::post('/logout', [PlufflowAuthController::class, 'logout']);
    Route::get('/me',      [PlufflowAuthController::class, 'me']);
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
        // Channel name: presence-plufflow-*
        // Reverb requires the HMAC to cover socketId:channelName:channelData
        // and the response must include channel_data for the member roster.
        if (str_starts_with($channelName, 'presence-plufflow')) {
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
        // Channel name: private-plufflow.{userId}
        // Verify user owns the channel, then sign socketId:channelName.
        $expectedPrefix = 'private-plufflow.';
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
// ── End auth — plufflow ─────────────────────────────────────


// ============================================================
// ARKZEN GENERATED ROUTES — plufflow
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T07:51:37.625598Z
// Resources: Lead, CvFile, MailLog
// Custom controllers: 
// ============================================================

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Arkzen\Plufflow\LeadController;
use App\Http\Controllers\Arkzen\Plufflow\CvFileController;
use App\Http\Controllers\Arkzen\Plufflow\MailLogController;
use App\Http\Middleware\Arkzen\Plufflow\CheckRole;

use Laravel\Sanctum\Sanctum;
use App\Models\Arkzen\Plufflow\PersonalAccessToken as PlufflowToken;

// v5.1: Scoped per-request — fires only when a route under /api/plufflow/ is matched.
// This prevents the global Sanctum::usePersonalAccessTokenModel() race condition
// where the last-loaded route file would override all other tatemonos' PAT models.
\Illuminate\Support\Facades\Route::matched(function (\Illuminate\Routing\Events\RouteMatched $event) {
    $uri = $event->request->path();
    if (str_starts_with($uri, 'api/plufflow/')) {
        \Laravel\Sanctum\Sanctum::usePersonalAccessTokenModel(PlufflowToken::class);
    }
});

// ── Scoped middleware aliases for this tatemono ────────────
app('router')->aliasMiddleware('role', \App\Http\Middleware\Arkzen\Plufflow\CheckRole::class);

// ── Lead ─────────────────────────────
Route::middleware(['api', 'auth:sanctum', 'role:admin'])
    ->prefix('/api/plufflow/leads')
    ->group(function () {

        // List saved leads
        Route::get('/', [LeadController::class, 'index']);

        // Save a lead
        Route::post('/', [LeadController::class, 'store']);

        // Update a lead
        Route::put('/{lead}', [LeadController::class, 'update']);

        // Delete a lead
        Route::delete('/{lead}', [LeadController::class, 'destroy']);

    });

// ── CvFile ─────────────────────────────
Route::middleware(['api', 'auth:sanctum', 'role:admin'])
    ->prefix('/api/plufflow/cv')
    ->group(function () {

        // List uploaded CV files
        Route::get('/files', [CvFileController::class, 'index']);

        // Upload a CV
        Route::post('/files', [CvFileController::class, 'store']);

        // Delete a CV
        Route::delete('/files/{cvFile}', [CvFileController::class, 'destroy']);

        // Download or public URL for a CV
        Route::get('/files/{cvFile}/url', [CvFileController::class, 'fileUrl']);

    });

// ── MailLog ─────────────────────────────
Route::middleware(['api', 'auth:sanctum', 'role:admin'])
    ->prefix('/api/plufflow/mail')
    ->group(function () {

        // Sent email log
        Route::get('/logs', [MailLogController::class, 'index']);

        // Send one outreach email
        Route::post('/send', [MailLogController::class, 'store']);

    });
