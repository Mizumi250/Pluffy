<?php

// ============================================================
// ARKZEN GENERATED CONTROLLER — WorkspaceController
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T06:48:50.774509Z
// ============================================================

namespace App\Http\Controllers\Arkzen\Decode;

use App\Http\Controllers\Controller;
use App\Models\Arkzen\Decode\Workspace;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;

class WorkspaceController extends Controller
{
    /**
     * List workspaces the signed-in user can access
     */
    public function listWorkspaces(Request $request): JsonResponse
    {
        $userId = $request->user()->id;
        $workspaceIds = \App\Models\Arkzen\Decode\WorkspaceMember::where('user_id', $userId)
            ->pluck('workspace_id');
        $workspaces = \App\Models\Arkzen\Decode\Workspace::where('owner_id', $userId)
            ->orWhereIn('id', $workspaceIds)
            ->orderBy('name')
            ->get();
        return response()->json(['data' => $workspaces]);
    }

    /**
     * Create a workspace owned by the signed-in user
     */
    public function createWorkspace(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:80',
            'description' => 'nullable|string|max:500',
            'color' => ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
        ]);
        $workspace = \Illuminate\Support\Facades\DB::transaction(function () use ($validated, $request) {
            $workspace = \App\Models\Arkzen\Decode\Workspace::create([
                'owner_id' => $request->user()->id,
                'name' => $validated['name'],
                'description' => $validated['description'] ?? null,
                'color' => $validated['color'] ?? '#2858d8',
            ]);
            \App\Models\Arkzen\Decode\WorkspaceMember::create([
                'workspace_id' => $workspace->id,
                'user_id' => $request->user()->id,
                'role' => 'owner',
            ]);
            return $workspace;
        });
        return response()->json($workspace, 201);
    }

    /**
     * Read a workspace the signed-in user can access
     */
    public function getWorkspace(Request $request): JsonResponse
    {
        $workspace = \App\Models\Arkzen\Decode\Workspace::find($request->route('workspace'));
        if (!$workspace) {
            return response()->json(['message' => 'Workspace not found.'], 404);
        }
        $userId = $request->user()->id;
        $membership = \App\Models\Arkzen\Decode\WorkspaceMember::where('workspace_id', $workspace->id)
            ->where('user_id', $userId)
            ->first();
        if ((int) $workspace->owner_id !== (int) $userId && !$membership) {
            return response()->json(['message' => 'Workspace not found.'], 404);
        }
        return response()->json($workspace);
    }

    /**
     * Read a versioned workspace canvas
     */
    public function getCanvas(Request $request): JsonResponse
    {
        $workspaceId = $request->route('workspace');
        $workspace = \App\Models\Arkzen\Decode\Workspace::find($workspaceId);
        $membership = \App\Models\Arkzen\Decode\WorkspaceMember::where('workspace_id', $workspaceId)
            ->where('user_id', $request->user()->id)
            ->first();
        if (!$workspace || ((int) $workspace->owner_id !== (int) $request->user()->id && !$membership)) {
            return response()->json(['message' => 'Workspace not found.'], 404);
        }
        return response()->json([
            'canvas_data' => $workspace->canvas_data,
            'version' => (int) $workspace->canvas_version,
        ]);
    }

    /**
     * Save workspace canvas data with optimistic concurrency
     */
    public function saveCanvas(Request $request): JsonResponse
    {
        $workspaceId = $request->route('workspace');
        $workspace = \App\Models\Arkzen\Decode\Workspace::find($workspaceId);
        $membership = \App\Models\Arkzen\Decode\WorkspaceMember::where('workspace_id', $workspaceId)
            ->where('user_id', $request->user()->id)
            ->first();
        if (!$workspace || ((int) $workspace->owner_id !== (int) $request->user()->id && !$membership)) {
            return response()->json(['message' => 'Workspace not found.'], 404);
        }
        if ((int) $workspace->owner_id !== (int) $request->user()->id && (!$membership || !in_array($membership->role, ['owner', 'editor'], true))) {
            return response()->json(['message' => 'You do not have edit access to this workspace canvas.'], 403);
        }
        $validated = $request->validate([
            'canvas_data' => 'required|string|max:5000000',
            'version' => 'required|integer|min:0',
        ]);
        $canvas = json_decode($validated['canvas_data'], true);
        if (json_last_error() !== JSON_ERROR_NONE || !is_array($canvas)) {
            return response()->json(['message' => 'The canvas data must be valid JSON.'], 422);
        }
        $canvasValidation = \Illuminate\Support\Facades\Validator::make($canvas, [
            'items' => 'required|array|max:150',
            'items.*.id' => 'required|string|max:80',
            'items.*.kind' => 'required|in:note,frame,project',
            'items.*.title' => 'required|string|max:100',
            'items.*.body' => 'required|string|max:1000',
            'items.*.x' => 'required|numeric|min:0|max:5000',
            'items.*.y' => 'required|numeric|min:0|max:5000',
            'items.*.color' => ['required', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'items.*.projectId' => 'nullable|integer|min:1',
            'items.*.assigneeId' => 'nullable|integer|min:1',
            'comments' => 'required|array|max:500',
            'comments.*.id' => 'required|string|max:80',
            'comments.*.author' => 'required|string|max:120',
            'comments.*.authorId' => 'nullable|integer|min:1',
            'comments.*.body' => 'required|string|max:1000',
            'comments.*.createdAt' => 'required|string|max:40',
        ]);
        if ($canvasValidation->fails()) {
            return response()->json(['message' => 'The canvas contains invalid items or comments.', 'errors' => $canvasValidation->errors()], 422);
        }
        $storedCanvas = $workspace->canvas_data ? json_decode($workspace->canvas_data, true) : [];
        $storedComments = is_array($storedCanvas) && isset($storedCanvas['comments']) && is_array($storedCanvas['comments'])
            ? $storedCanvas['comments']
            : [];
        $storedById = [];
        foreach ($storedComments as $storedComment) {
            if (is_array($storedComment) && isset($storedComment['id'])) {
                $storedById[$storedComment['id']] = $storedComment;
            }
        }
        $incomingById = [];
        $userId = (int) $request->user()->id;
        $allowedAuthors = array_filter([$request->user()->name, $request->user()->email]);
        foreach ($canvas['comments'] as $comment) {
            $incomingById[$comment['id']] = $comment;
            if (isset($storedById[$comment['id']])) {
                $storedComment = $storedById[$comment['id']];
                $isAuthor = isset($storedComment['authorId']) && (int) $storedComment['authorId'] === $userId;
                if (!$isAuthor) {
                    foreach (['author', 'authorId', 'body', 'createdAt'] as $field) {
                        if (($storedComment[$field] ?? null) !== ($comment[$field] ?? null)) {
                            return response()->json(['message' => 'You cannot change another member’s canvas comment.'], 403);
                        }
                    }
                } elseif (!isset($comment['authorId']) || (int) $comment['authorId'] !== $userId || !in_array($comment['author'], $allowedAuthors, true)) {
                    return response()->json(['message' => 'Canvas comment authorship cannot be changed.'], 403);
                }
            } elseif (!isset($comment['authorId']) || (int) $comment['authorId'] !== $userId || !in_array($comment['author'], $allowedAuthors, true)) {
                return response()->json(['message' => 'New canvas comments must use your account identity.'], 403);
            }
        }
        foreach ($storedComments as $storedComment) {
            if (!is_array($storedComment) || !isset($storedComment['id'])) {
                continue;
            }
            $isAuthor = isset($storedComment['authorId']) && (int) $storedComment['authorId'] === $userId;
            if (!$isAuthor && !isset($incomingById[$storedComment['id']])) {
                return response()->json(['message' => 'You cannot remove another member’s canvas comment.'], 403);
            }
        }
        $memberIds = \App\Models\Arkzen\Decode\WorkspaceMember::where('workspace_id', $workspace->id)
            ->pluck('user_id')
            ->map(function ($id) { return (int) $id; })
            ->all();
        $projectIds = \App\Models\Arkzen\Decode\Project::where('workspace_id', $workspace->id)
            ->pluck('id')
            ->map(function ($id) { return (int) $id; })
            ->all();
        foreach ($canvas['items'] as $item) {
            if ($item['kind'] === 'project' && (!isset($item['projectId']) || !in_array((int) $item['projectId'], $projectIds, true))) {
                return response()->json(['message' => 'Canvas project cards must reference a project in this workspace.'], 422);
            }
            if ($item['kind'] !== 'project' && isset($item['projectId'])) {
                return response()->json(['message' => 'Only project cards may reference a project.'], 422);
            }
            if (isset($item['assigneeId']) && !in_array((int) $item['assigneeId'], $memberIds, true)) {
                return response()->json(['message' => 'Canvas assignments must reference a workspace member.'], 422);
            }
        }
        $expectedVersion = (int) $validated['version'];
        $updated = \App\Models\Arkzen\Decode\Workspace::where('id', $workspace->id)
            ->where('canvas_version', $expectedVersion)
            ->update([
                'canvas_data' => $validated['canvas_data'],
                'canvas_version' => $expectedVersion + 1,
            ]);
        if (!$updated) {
            return response()->json(['message' => 'This canvas changed elsewhere. Refresh it before saving more changes.'], 409);
        }
        return response()->json([
            'canvas_data' => $validated['canvas_data'],
            'version' => $expectedVersion + 1,
        ]);
    }

    /**
     * Update a workspace owned by the signed-in user
     */
    public function editWorkspace(Request $request): JsonResponse
    {
        $workspace = \App\Models\Arkzen\Decode\Workspace::find($request->route('workspace'));
        if (!$workspace) {
            return response()->json(['message' => 'Workspace not found.'], 404);
        }
        if ((int) $workspace->owner_id !== (int) $request->user()->id) {
            return response()->json(['message' => 'Workspace not found.'], 404);
        }
        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:80',
            'description' => 'nullable|string|max:500',
            'color' => ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
        ]);
        $workspace->update($validated);
        \App\Models\Arkzen\Decode\Project::where('workspace_id', $workspace->id)
            ->update(['workspace' => $workspace->name]);
        return response()->json($workspace);
    }

    /**
     * Delete a workspace owned by the signed-in user
     */
    public function deleteWorkspace(Request $request): JsonResponse
    {
        $workspace = \App\Models\Arkzen\Decode\Workspace::find($request->route('workspace'));
        if (!$workspace) {
            return response()->json(['message' => 'Workspace not found.'], 404);
        }
        if ((int) $workspace->owner_id !== (int) $request->user()->id) {
            return response()->json(['message' => 'Workspace not found.'], 404);
        }
        \Illuminate\Support\Facades\DB::transaction(function () use ($workspace) {
            \App\Models\Arkzen\Decode\Project::where('workspace_id', $workspace->id)
                ->update(['workspace_id' => null, 'workspace' => null]);
            \App\Models\Arkzen\Decode\WorkspaceMember::where('workspace_id', $workspace->id)->delete();
            \App\Models\Arkzen\Decode\WorkspaceInvite::where('workspace_id', $workspace->id)->delete();
            $workspace->delete();
        });
        return response()->json(['message' => 'Workspace deleted.']);
    }

    /**
     * List members of a workspace
     */
    public function members(Request $request): JsonResponse
    {
        $workspaceId = $request->route('workspace');
        $userId = $request->user()->id;
        $workspace = \App\Models\Arkzen\Decode\Workspace::find($workspaceId);
        $access = \App\Models\Arkzen\Decode\WorkspaceMember::where('workspace_id', $workspaceId)
            ->where('user_id', $userId)
            ->exists();
        if (!$workspace || ((int) $workspace->owner_id !== (int) $userId && !$access)) {
            return response()->json(['message' => 'Workspace not found.'], 404);
        }
        $members = \App\Models\Arkzen\Decode\WorkspaceMember::where('workspace_id', $workspaceId)
            ->orderBy('created_at')
            ->get()
            ->map(function ($membership) {
                $member = \App\Models\User::find($membership->user_id);
                return [
                    'user_id' => $membership->user_id,
                    'name' => $member ? $member->name : 'Member ' . $membership->user_id,
                    'email' => $member ? $member->email : null,
                    'role' => $membership->role,
                    'joined_at' => $membership->created_at,
                ];
            });
        return response()->json(['data' => $members]);
    }

    /**
     * List active workspace invitations
     */
    public function invites(Request $request): JsonResponse
    {
        $workspaceId = $request->route('workspace');
        if (!\App\Models\Arkzen\Decode\Workspace::where('id', $workspaceId)
            ->where('owner_id', $request->user()->id)
            ->exists()) {
            return response()->json(['message' => 'Workspace not found.'], 404);
        }
        $invites = \App\Models\Arkzen\Decode\WorkspaceInvite::where('workspace_id', $workspaceId)
            ->whereNull('accepted_at')
            ->where('expires_at', '>', now())
            ->orderByDesc('created_at')
            ->get();
        return response()->json(['data' => $invites]);
    }

    /**
     * Create a time-limited invitation link for an email address
     */
    public function invite(Request $request): JsonResponse
    {
        $workspaceId = $request->route('workspace');
        $workspace = \App\Models\Arkzen\Decode\Workspace::where('id', $workspaceId)
            ->where('owner_id', $request->user()->id)
            ->first();
        if (!$workspace) {
            return response()->json(['message' => 'Workspace not found.'], 404);
        }
        $validated = $request->validate([
            'email' => 'required|email|max:254',
            'role' => 'required|in:editor,viewer',
        ]);
        $existingUser = \App\Models\User::where('email', $validated['email'])->first();
        if ($existingUser && \App\Models\Arkzen\Decode\WorkspaceMember::where('workspace_id', $workspaceId)
            ->where('user_id', $existingUser->id)
            ->exists()) {
            return response()->json(['message' => 'This person is already a workspace member.'], 422);
        }
        $invite = \App\Models\Arkzen\Decode\WorkspaceInvite::create([
            'workspace_id' => $workspace->id,
            'email' => strtolower($validated['email']),
            'role' => $validated['role'],
            'token' => bin2hex(random_bytes(32)),
            'invited_by' => $request->user()->id,
            'expires_at' => now()->addDays(7),
        ]);
        return response()->json([
            'invite' => $invite,
            'url' => url('/decode/invite?token=' . $invite->token),
        ], 201);
    }

    /**
     * Change a workspace member's role
     */
    public function updateMemberRole(Request $request): JsonResponse
    {
        $workspaceId = $request->route('workspace');
        $memberUserId = $request->route('userId');
        $workspace = \App\Models\Arkzen\Decode\Workspace::where('id', $workspaceId)
            ->where('owner_id', $request->user()->id)
            ->first();
        if (!$workspace) {
            return response()->json(['message' => 'Workspace not found.'], 404);
        }
        $membership = \App\Models\Arkzen\Decode\WorkspaceMember::where('workspace_id', $workspaceId)
            ->where('user_id', $memberUserId)
            ->first();
        if (!$membership || (int) $membership->user_id === (int) $workspace->owner_id) {
            return response()->json(['message' => 'Member not found.'], 404);
        }
        $validated = $request->validate(['role' => 'required|in:editor,viewer']);
        $membership->update(['role' => $validated['role']]);
        return response()->json($membership);
    }

    /**
     * Remove a member from a workspace
     */
    public function removeMember(Request $request): JsonResponse
    {
        $workspaceId = $request->route('workspace');
        $memberUserId = $request->route('userId');
        $workspace = \App\Models\Arkzen\Decode\Workspace::where('id', $workspaceId)
            ->where('owner_id', $request->user()->id)
            ->first();
        if (!$workspace || (int) $memberUserId === (int) $workspace->owner_id) {
            return response()->json(['message' => 'Member not found.'], 404);
        }
        \App\Models\Arkzen\Decode\WorkspaceMember::where('workspace_id', $workspaceId)
            ->where('user_id', $memberUserId)
            ->delete();
        return response()->json(['message' => 'Member removed.']);
    }

    /**
     * Revoke a pending workspace invitation
     */
    public function revokeInvite(Request $request): JsonResponse
    {
        $workspaceId = $request->route('workspace');
        $inviteId = $request->route('inviteId');
        $workspace = \App\Models\Arkzen\Decode\Workspace::where('id', $workspaceId)
            ->where('owner_id', $request->user()->id)
            ->first();
        if (!$workspace) {
            return response()->json(['message' => 'Workspace not found.'], 404);
        }
        $invite = \App\Models\Arkzen\Decode\WorkspaceInvite::where('workspace_id', $workspaceId)
            ->where('id', $inviteId)
            ->first();
        if (!$invite) {
            return response()->json(['message' => 'Invitation not found.'], 404);
        }
        $invite->delete();
        return response()->json(['message' => 'Invitation revoked.']);
    }
}
