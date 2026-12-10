<?php

// ============================================================
// ARKZEN GENERATED CONTROLLER — DecodePublicController
// Tatemono: decode
// Type: Custom Route Controller (no model/resource)
// DO NOT EDIT DIRECTLY. Edit the @arkzen:routes block in the tatemono instead.
// Generated: 2026-12-10T15:03:23.331095Z
// ============================================================

namespace App\Http\Controllers\Arkzen\Decode;

use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use App\Http\Controllers\Controller;

class DecodePublicController extends Controller
{
    /**
     * GET /api/decode/public/{projectId}
     */
    public function publicProject(Request $request, mixed ...$params): JsonResponse
    {
        $projectId = $params[0] ?? null;

        $project = \App\Models\Arkzen\Decode\Project::where('id', $request->route('projectId'))
            ->where('is_public', true)
            ->first();
        if (!$project) {
            return response()->json(['message' => 'This project is not public or no longer exists.'], 404);
        }
        $document = json_decode($project->data, true);
        if (!is_array($document) || !isset($document['pages']) || !is_array($document['pages'])) {
            return response()->json(['message' => 'This project contains unreadable design data.'], 500);
        }
        $document['comments'] = [];
        $document['revisions'] = [];
        return response()->json([
            'id' => (int) $project->id,
            'name' => $project->name,
            'data' => json_encode($document),
        ]);
    }

    /**
     * POST /api/decode/invites/{token}/accept
     */
    public function acceptInvite(Request $request, mixed ...$params): JsonResponse
    {
        $token = $params[0] ?? null;

        $token = $request->route('token');
        $invite = \App\Models\Arkzen\Decode\WorkspaceInvite::where('token', $token)->first();
        if (!$invite || $invite->accepted_at || \Illuminate\Support\Carbon::parse($invite->expires_at)->isPast()) {
            return response()->json(['message' => 'This invitation has expired or was already used.'], 404);
        }
        $user = $request->user();
        if (!$user) {
            return response()->json(['message' => 'Sign in before accepting this invitation.'], 401);
        }
        if (strtolower($user->email) !== strtolower($invite->email)) {
            return response()->json(['message' => 'Sign in with the email address this invitation was sent to.'], 403);
        }
        $membership = \App\Models\Arkzen\Decode\WorkspaceMember::firstOrCreate(
            ['workspace_id' => $invite->workspace_id, 'user_id' => $user->id],
            ['role' => $invite->role],
        );
        $invite->update(['accepted_at' => now()]);
        $workspace = \App\Models\Arkzen\Decode\Workspace::find($invite->workspace_id);
        return response()->json(['workspace' => $workspace, 'membership' => $membership]);
    }

}
