<?php

// ============================================================
// ARKZEN GENERATED CONTROLLER — ProjectController
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T14:34:24.995422Z
// ============================================================

namespace App\Http\Controllers\Arkzen\Decode;

use App\Http\Controllers\Controller;
use App\Models\Arkzen\Decode\Project;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;
use App\Http\Resources\Arkzen\Decode\ProjectResource;

class ProjectController extends Controller
{
    /**
     * List the signed-in user's projects
     */
    public function index(Request $request): JsonResponse
    {
        $userId = $request->user()->id;
        $workspaceIds = \App\Models\Arkzen\Decode\WorkspaceMember::where('user_id', $userId)
            ->pluck('workspace_id');
        $memberships = \App\Models\Arkzen\Decode\WorkspaceMember::where('user_id', $userId)
            ->get()
            ->keyBy('workspace_id');
        $query = \App\Models\Arkzen\Decode\Project::where(function ($query) use ($userId, $workspaceIds) {
            $query->where('user_id', $userId)->orWhereIn('workspace_id', $workspaceIds);
        });
        if ($request->filled('search')) {
            $query->where('name', 'like', '%' . $request->string('search') . '%');
        }
        $projects = $query->orderByDesc('updated_at')->get()->map(function ($project) use ($userId, $memberships) {
            $membership = $project->workspace_id ? $memberships->get($project->workspace_id) : null;
            $canEdit = (int) $project->user_id === (int) $userId
                || ($membership && in_array($membership->role, ['owner', 'editor'], true));
            return array_merge($project->toArray(), ['can_edit' => (bool) $canEdit]);
        });
        return response()->json(['data' => $projects]);
    }

    /**
     * Create a project owned by the signed-in user
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:80',
            'description' => 'nullable|string|max:500',
            'workspace' => 'nullable|string|max:80',
            'workspace_id' => 'nullable|integer',
            'data' => 'required|string',
            'is_public' => 'sometimes|boolean',
        ]);
        $workspaceId = $validated['workspace_id'] ?? null;
        if ($workspaceId !== null) {
            $workspace = \App\Models\Arkzen\Decode\Workspace::find($workspaceId);
            $membership = \App\Models\Arkzen\Decode\WorkspaceMember::where('workspace_id', $workspaceId)
                ->where('user_id', $request->user()->id)
                ->first();
            if (!$workspace || !$membership || !in_array($membership->role, ['owner', 'editor'], true)) {
                return response()->json(['message' => 'You cannot create projects in this workspace.'], 403);
            }
            $validated['workspace'] = $workspace->name;
        } else {
            $validated['workspace'] = null;
        }
        $validated['user_id'] = $request->user()->id;
        $project = \App\Models\Arkzen\Decode\Project::create($validated);
        return response()->json(array_merge($project->toArray(), ['can_edit' => true]), 201);
    }

    /**
     * Read a project owned by the signed-in user
     */
    public function show(Request $request, Project $project): JsonResponse
    {
        $userId = $request->user()->id;
        $membership = $project->workspace_id
            ? \App\Models\Arkzen\Decode\WorkspaceMember::where('workspace_id', $project->workspace_id)
                ->where('user_id', $userId)
                ->first()
            : null;
        if ((int) $project->user_id !== (int) $userId && !$membership) {
            return response()->json(['message' => 'Project not found.'], 404);
        }
        $canEdit = (int) $project->user_id === (int) $userId
            || ($membership && in_array($membership->role, ['owner', 'editor'], true));
        return response()->json(array_merge($project->toArray(), ['can_edit' => (bool) $canEdit]));
    }

    /**
     * Update a project owned by the signed-in user
     */
    public function update(Request $request, Project $project): JsonResponse
    {
        $userId = $request->user()->id;
        $membership = $project->workspace_id
            ? \App\Models\Arkzen\Decode\WorkspaceMember::where('workspace_id', $project->workspace_id)
                ->where('user_id', $userId)
                ->first()
            : null;
        $canEdit = (int) $project->user_id === (int) $userId
            || ($membership && in_array($membership->role, ['owner', 'editor'], true));
        if (!$canEdit) {
            return response()->json(['message' => 'Project not found.'], 404);
        }
        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:80',
            'description' => 'nullable|string|max:500',
            'workspace' => 'nullable|string|max:80',
            'workspace_id' => 'sometimes|nullable|integer',
            'data' => 'sometimes|required|string',
            'expected_revision' => 'sometimes|integer|min:0',
            'is_public' => 'sometimes|boolean',
        ]);
        $hasDesignData = array_key_exists('data', $validated);
        $expectedRevision = $validated['expected_revision'] ?? null;
        unset($validated['expected_revision']);
        if (array_key_exists('workspace_id', $validated)) {
            $workspaceId = $validated['workspace_id'];
            if ((int) $workspaceId !== (int) $project->workspace_id) {
                return response()->json(['message' => 'Move projects through the workspace action.'], 422);
            }
            if ($workspaceId === null) {
                $validated['workspace'] = null;
            } else {
                $workspace = \App\Models\Arkzen\Decode\Workspace::find($workspaceId);
                if (!$workspace) {
                    return response()->json(['message' => 'The project workspace no longer exists.'], 409);
                }
                $validated['workspace'] = $workspace->name;
            }
        }
        $saveResult = \Illuminate\Support\Facades\DB::transaction(function () use ($project, $validated, $expectedRevision, $hasDesignData, $userId) {
            $lockedProject = \App\Models\Arkzen\Decode\Project::whereKey($project->id)->lockForUpdate()->first();
            if (!$lockedProject) {
                return ['status' => 404, 'message' => 'Project not found.'];
            }
            $membership = $lockedProject->workspace_id
                ? \App\Models\Arkzen\Decode\WorkspaceMember::where('workspace_id', $lockedProject->workspace_id)
                    ->where('user_id', $userId)
                    ->first()
                : null;
            $canEdit = (int) $lockedProject->user_id === (int) $userId
                || ($membership && in_array($membership->role, ['owner', 'editor'], true));
            if (!$canEdit) {
                return ['status' => 404, 'message' => 'Project not found.'];
            }
            if ($hasDesignData) {
                $currentDocument = json_decode((string) $lockedProject->data, true);
                $currentRevision = is_array($currentDocument) ? ($currentDocument['revision'] ?? 0) : null;
                if (!is_int($currentRevision) || $expectedRevision === null || (int) $expectedRevision !== $currentRevision) {
                    return ['status' => 409, 'message' => 'This project changed in another session. Load the latest version before saving.'];
                }
                $incomingDocument = json_decode($validated['data'], true);
                if (!is_array($incomingDocument) || !is_array($incomingDocument['pages'] ?? null)) {
                    return ['status' => 422, 'message' => 'The submitted project document is invalid.'];
                }
                $incomingDocument['revision'] = $currentRevision + 1;
                $encodedDocument = json_encode($incomingDocument, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
                if ($encodedDocument === false) {
                    return ['status' => 422, 'message' => 'The submitted project document could not be encoded.'];
                }
                $validated['data'] = $encodedDocument;
            }
            $lockedProject->update($validated);
            return ['status' => 200, 'project' => $lockedProject->fresh()];
        });
        if ($saveResult['status'] !== 200) {
            return response()->json(['message' => $saveResult['message']], $saveResult['status']);
        }
        $project = $saveResult['project'];
        if ($hasDesignData) {
            $recipientIds = collect([(int) $project->user_id]);
            if ($project->workspace_id) {
                $recipientIds = $recipientIds->merge(
                    \App\Models\Arkzen\Decode\WorkspaceMember::where('workspace_id', $project->workspace_id)->pluck('user_id')
                );
            }
            $savedDocument = json_decode((string) $project->data, true);
            $eventData = [
                'project_id' => (int) $project->id,
                'kind' => 'document',
                'sender_id' => (int) $userId,
                'sender_name' => $request->user()->name ?? $request->user()->email ?? 'Collaborator',
                'revision' => (int) ($savedDocument['revision'] ?? 0),
                'updated_at' => $project->updated_at?->toISOString(),
            ];
            foreach ($recipientIds->unique() as $recipientId) {
                if ((int) $recipientId === (int) $userId) continue;
                broadcast(new \App\Events\Arkzen\Decode\Broadcast\ProjectCollaboration((int) $recipientId, $eventData));
            }
        }
        return response()->json(array_merge($project->toArray(), ['can_edit' => true]));
    }

    /**
     * Delete a project owned by the signed-in user
     */
    public function destroy(Request $request, Project $project): JsonResponse
    {
        $userId = $request->user()->id;
        $workspaceOwnerId = $project->workspace_id
            ? \App\Models\Arkzen\Decode\Workspace::where('id', $project->workspace_id)->value('owner_id')
            : null;
        if ((int) $project->user_id !== (int) $userId && (int) $workspaceOwnerId !== (int) $userId) {
            return response()->json(['message' => 'Project not found.'], 404);
        }
        \Illuminate\Support\Facades\DB::transaction(function () use ($project) {
            if ($project->workspace_id) {
                $workspace = \App\Models\Arkzen\Decode\Workspace::where('id', $project->workspace_id)
                    ->lockForUpdate()
                    ->first();
                if ($workspace && $workspace->canvas_data) {
                    $canvas = json_decode($workspace->canvas_data, true);
                    if (is_array($canvas) && isset($canvas['items']) && is_array($canvas['items'])) {
                        $items = array_values(array_filter($canvas['items'], function ($item) use ($project) {
                            return !is_array($item)
                                || ($item['kind'] ?? null) !== 'project'
                                || (int) ($item['projectId'] ?? 0) !== (int) $project->id;
                        }));
                        if (count($items) !== count($canvas['items'])) {
                            $canvas['items'] = $items;
                            $workspace->update([
                                'canvas_data' => json_encode($canvas),
                                'canvas_version' => (int) $workspace->canvas_version + 1,
                            ]);
                        }
                    }
                }
            }
            $project->delete();
        });
        return response()->json(['message' => 'Project deleted.']);
    }

    /**
     * Move a project into a workspace or back to personal projects
     */
    public function moveWorkspace(Request $request): JsonResponse
    {
        $userId = $request->user()->id;
        $validated = $request->validate(['workspace_id' => 'nullable|integer']);
        $currentWorkspaceOwnerId = $project->workspace_id
            ? \App\Models\Arkzen\Decode\Workspace::where('id', $project->workspace_id)->value('owner_id')
            : null;
        if ((int) $project->user_id !== (int) $userId && (int) $currentWorkspaceOwnerId !== (int) $userId) {
            return response()->json(['message' => 'Only the project owner or workspace owner can move this project.'], 403);
        }
        $workspaceId = $validated['workspace_id'] ?? null;
        $workspaceName = null;
        if ($workspaceId !== null) {
            $workspace = \App\Models\Arkzen\Decode\Workspace::find($workspaceId);
            $membership = \App\Models\Arkzen\Decode\WorkspaceMember::where('workspace_id', $workspaceId)
                ->where('user_id', $userId)
                ->first();
            if (!$workspace || !$membership || !in_array($membership->role, ['owner', 'editor'], true)) {
                return response()->json(['message' => 'You cannot move this project to that workspace.'], 403);
            }
            $workspaceName = $workspace->name;
        }
        $currentWorkspaceId = $project->workspace_id;
        $updatedProject = \Illuminate\Support\Facades\DB::transaction(function () use ($project, $currentWorkspaceId, $workspaceId, $workspaceName) {
            if ($currentWorkspaceId && (int) $currentWorkspaceId !== (int) $workspaceId) {
                $oldWorkspace = \App\Models\Arkzen\Decode\Workspace::where('id', $currentWorkspaceId)
                    ->lockForUpdate()
                    ->first();
                if ($oldWorkspace && $oldWorkspace->canvas_data) {
                    $canvas = json_decode($oldWorkspace->canvas_data, true);
                    if (is_array($canvas) && isset($canvas['items']) && is_array($canvas['items'])) {
                        $items = array_values(array_filter($canvas['items'], function ($item) use ($project) {
                            return !is_array($item)
                                || ($item['kind'] ?? null) !== 'project'
                                || (int) ($item['projectId'] ?? 0) !== (int) $project->id;
                        }));
                        if (count($items) !== count($canvas['items'])) {
                            $canvas['items'] = $items;
                            $oldWorkspace->update([
                                'canvas_data' => json_encode($canvas),
                                'canvas_version' => (int) $oldWorkspace->canvas_version + 1,
                            ]);
                        }
                    }
                }
            }
            $project->update(['workspace_id' => $workspaceId, 'workspace' => $workspaceName]);
            return $project;
        });
        return response()->json(array_merge($updatedProject->toArray(), ['can_edit' => true]));
    }

    /**
     * Send a cursor or presence update to project collaborators
     */
    public function collaboration(Request $request): JsonResponse
    {
        $user = $request->user('sanctum');
        $projectId = filter_var($request->route('project'), FILTER_VALIDATE_INT);
        if (!$user || !$projectId) {
            return response()->json(['message' => 'Project collaboration is unavailable.'], 404);
        }
        $project = \App\Models\Arkzen\Decode\Project::find($projectId);
        if (!$project) {
            return response()->json(['message' => 'Project not found.'], 404);
        }
        $membership = $project->workspace_id
            ? \App\Models\Arkzen\Decode\WorkspaceMember::where('workspace_id', $project->workspace_id)
                ->where('user_id', $user->id)
                ->first()
            : null;
        if ((int) $project->user_id !== (int) $user->id && !$membership) {
            return response()->json(['message' => 'Project not found.'], 404);
        }
        $validated = $request->validate([
            'kind' => 'required|in:cursor,join,leave,presence',
            'x' => 'required_if:kind,cursor|numeric|min:0|max:1',
            'y' => 'required_if:kind,cursor|numeric|min:0|max:1',
            'section_id' => 'nullable|string|max:100',
            'page_id' => 'nullable|string|max:100',
            'target_user_id' => 'nullable|integer|min:1',
        ]);
        $recipientIds = collect([(int) $project->user_id]);
        if ($project->workspace_id) {
            $recipientIds = $recipientIds->merge(
                \App\Models\Arkzen\Decode\WorkspaceMember::where('workspace_id', $project->workspace_id)->pluck('user_id')
            );
        }
        $recipientIds = $recipientIds->unique()->values();
        if (isset($validated['target_user_id'])) {
            $targetUserId = (int) $validated['target_user_id'];
            if (!$recipientIds->contains(fn ($recipientId) => (int) $recipientId === $targetUserId)) {
                return response()->json(['message' => 'That collaborator cannot access this project.'], 403);
            }
            $recipientIds = collect([$targetUserId]);
        }
        $eventData = [
            'project_id' => (int) $project->id,
            'kind' => $validated['kind'],
            'sender_id' => (int) $user->id,
            'sender_name' => $user->name ?? $user->email ?? 'Collaborator',
            'x' => isset($validated['x']) ? (float) $validated['x'] : null,
            'y' => isset($validated['y']) ? (float) $validated['y'] : null,
            'section_id' => $validated['section_id'] ?? null,
            'page_id' => $validated['page_id'] ?? null,
        ];
        $sent = 0;
        foreach ($recipientIds as $recipientId) {
            if ((int) $recipientId === (int) $user->id) continue;
            broadcast(new \App\Events\Arkzen\Decode\Broadcast\ProjectCollaboration((int) $recipientId, $eventData));
            $sent++;
        }
        return response()->json(['sent' => $sent]);
    }
}
