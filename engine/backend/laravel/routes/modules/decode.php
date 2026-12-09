<?php

// ── Auth routes — decode ──────────────────────────────────
use App\Http\Controllers\Arkzen\Decode\AuthController as DecodeAuthController;

Route::middleware(['api'])->prefix('/api/decode/auth')->group(function () {
    Route::post('/register', [DecodeAuthController::class, 'register']);
    Route::post('/login',    [DecodeAuthController::class, 'login']);
});

Route::middleware(['api', 'auth:sanctum'])->prefix('/api/decode/auth')->group(function () {
    Route::post('/logout', [DecodeAuthController::class, 'logout']);
    Route::get('/me',      [DecodeAuthController::class, 'me']);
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
        // Channel name: presence-decode-*
        // Reverb requires the HMAC to cover socketId:channelName:channelData
        // and the response must include channel_data for the member roster.
        if (str_starts_with($channelName, 'presence-decode')) {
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
        // Channel name: private-decode.{userId}
        // Verify user owns the channel, then sign socketId:channelName.
        $expectedPrefix = 'private-decode.';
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
// ── End auth — decode ─────────────────────────────────────


// ============================================================
// ARKZEN GENERATED ROUTES — decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T15:22:40.436746Z
// Resources: Project, Workspace, WorkspaceMember, WorkspaceInvite, Feedback
// Custom controllers: DecodePublicController
// ============================================================

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Arkzen\Decode\ProjectController;
use App\Http\Controllers\Arkzen\Decode\WorkspaceController;
use App\Http\Controllers\Arkzen\Decode\WorkspaceMemberModelController;
use App\Http\Controllers\Arkzen\Decode\WorkspaceInviteModelController;
use App\Http\Controllers\Arkzen\Decode\FeedbackController;
use App\Http\Controllers\Arkzen\Decode\DecodePublicController;

use Laravel\Sanctum\Sanctum;
use App\Models\Arkzen\Decode\PersonalAccessToken as DecodeToken;

// v5.1: Scoped per-request — fires only when a route under /api/decode/ is matched.
// This prevents the global Sanctum::usePersonalAccessTokenModel() race condition
// where the last-loaded route file would override all other tatemonos' PAT models.
\Illuminate\Support\Facades\Route::matched(function (\Illuminate\Routing\Events\RouteMatched $event) {
    $uri = $event->request->path();
    if (str_starts_with($uri, 'api/decode/')) {
        \Laravel\Sanctum\Sanctum::usePersonalAccessTokenModel(DecodeToken::class);
    }
});

// ── Project ─────────────────────────────
Route::middleware(['api', 'auth:sanctum'])
    ->prefix('/api/decode')
    ->group(function () {

        // List the signed-in user's projects
        Route::get('/projects', [ProjectController::class, 'index']);

        // Create a project owned by the signed-in user
        Route::post('/projects', [ProjectController::class, 'store']);

        // Read a project owned by the signed-in user
        Route::get('/projects/{project}', [ProjectController::class, 'show']);

        // Update a project owned by the signed-in user
        Route::put('/projects/{project}', [ProjectController::class, 'update']);

        // Delete a project owned by the signed-in user
        Route::delete('/projects/{project}', [ProjectController::class, 'destroy']);

        // Move a project into a workspace or back to personal projects
        Route::put('/projects/{project}/workspace', [ProjectController::class, 'moveWorkspace']);

        // Send a cursor or presence update to project collaborators
        Route::post('/projects/{project}/collaboration', [ProjectController::class, 'collaboration']);

    });

// ── Workspace ─────────────────────────────
Route::middleware(['api', 'auth:sanctum'])
    ->prefix('/api/decode/workspaces')
    ->group(function () {

        // List workspaces the signed-in user can access
        Route::get('/', [WorkspaceController::class, 'listWorkspaces']);

        // Create a workspace owned by the signed-in user
        Route::post('/', [WorkspaceController::class, 'createWorkspace']);

        // Read a workspace the signed-in user can access
        Route::get('/{workspace}', [WorkspaceController::class, 'getWorkspace']);

        // Read a versioned workspace canvas
        Route::get('/{workspace}/canvas', [WorkspaceController::class, 'getCanvas']);

        // Save workspace canvas data with optimistic concurrency
        Route::put('/{workspace}/canvas', [WorkspaceController::class, 'saveCanvas']);

        // Update a workspace owned by the signed-in user
        Route::put('/{workspace}', [WorkspaceController::class, 'editWorkspace']);

        // Delete a workspace owned by the signed-in user
        Route::delete('/{workspace}', [WorkspaceController::class, 'deleteWorkspace']);

        // List members of a workspace
        Route::get('/{workspace}/members', [WorkspaceController::class, 'members']);

        // List active workspace invitations
        Route::get('/{workspace}/invites', [WorkspaceController::class, 'invites']);

        // Create a time-limited invitation link for an email address
        Route::post('/{workspace}/invites', [WorkspaceController::class, 'invite']);

        // Change a workspace member's role
        Route::patch('/{workspace}/members/{userId}/role', [WorkspaceController::class, 'updateMemberRole']);

        // Remove a member from a workspace
        Route::delete('/{workspace}/members/{userId}', [WorkspaceController::class, 'removeMember']);

        // Revoke a pending workspace invitation
        Route::delete('/{workspace}/invites/{inviteId}', [WorkspaceController::class, 'revokeInvite']);

    });

// ── WorkspaceMember ─────────────────────────────
Route::middleware(['api', 'auth:sanctum'])
    ->prefix('/api/decode/internal/workspace-members')
    ->group(function () {


    });

// ── WorkspaceInvite ─────────────────────────────
Route::middleware(['api', 'auth:sanctum'])
    ->prefix('/api/decode/internal/workspace-invites')
    ->group(function () {


    });

// ── Feedback ─────────────────────────────
Route::middleware(['api', 'auth:sanctum'])
    ->prefix('/api/decode/feedback')
    ->group(function () {

        // List the signed-in user's feedback
        Route::get('/', [FeedbackController::class, 'list']);

        // Submit feedback
        Route::post('/', [FeedbackController::class, 'submit']);

    });

// ── Custom: DecodePublicController ─────────────────────────────
Route::middleware(['api'])
    ->group(function () {
        Route::get('api/decode/public/{projectId}', [DecodePublicController::class, 'publicProject']);
        Route::post('api/decode/invites/{token}/accept', [DecodePublicController::class, 'acceptInvite']);
    });
