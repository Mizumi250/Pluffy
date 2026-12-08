/* @arkzen:meta
name: decode
version: 1.0.0
description: A visual page builder that turns editable sections into React and CSS.
auth: true
*/

/* @arkzen:meta:web
title: DeCode
description: Shape a page visually and work with the code it produces.
favicon: /tatemonos/decode/assets/images/decode-mark.svg
*/

/* @arkzen:web:config
layout:
  guest:
    className: "min-h-screen bg-white"
  auth:
    className: "min-h-screen bg-slate-50"
toast:
  position: top-right
  duration: 3000
*/

/* @arkzen:database:projects
table: projects
timestamps: true
softDeletes: false
columns:
  id:
    type: integer
    primary: true
    autoIncrement: true
  user_id:
    type: foreignId
    nullable: false
  name:
    type: string
    length: 80
    nullable: false
  description:
    type: text
    nullable: true
  workspace:
    type: string
    length: 80
    nullable: true
  workspace_id:
    type: integer
    nullable: true
  data:
    type: longText
    nullable: false
  is_public:
    type: boolean
    default: false
*/

/* @arkzen:database:feedback
table: feedbacks
timestamps: true
softDeletes: false
columns:
  id:
    type: integer
    primary: true
    autoIncrement: true
  user_id:
    type: integer
    nullable: false
  category:
    type: string
    length: 40
    nullable: false
  message:
    type: text
    nullable: false
  status:
    type: string
    length: 20
    default: received
*/

/* @arkzen:database:workspaces
table: workspaces
timestamps: true
columns:
  id:
    type: integer
    primary: true
    autoIncrement: true
  owner_id:
    type: integer
    nullable: false
  name:
    type: string
    length: 80
    nullable: false
  description:
    type: text
    nullable: true
  color:
    type: string
    length: 7
    default: "#2858d8"
  canvas_data:
    type: longText
    nullable: true
  canvas_version:
    type: integer
    default: 0
*/

/* @arkzen:database:workspace_members
table: workspace_members
timestamps: true
columns:
  id:
    type: integer
    primary: true
    autoIncrement: true
  workspace_id:
    type: integer
    nullable: false
  user_id:
    type: integer
    nullable: false
  role:
    type: string
    length: 16
    default: editor
indexes:
  - { columns: [workspace_id, user_id], unique: true }
*/

/* @arkzen:database:workspace_invites
table: workspace_invites
timestamps: true
columns:
  id:
    type: integer
    primary: true
    autoIncrement: true
  workspace_id:
    type: integer
    nullable: false
  email:
    type: string
    length: 254
    nullable: false
  role:
    type: string
    length: 16
    default: editor
  token:
    type: string
    length: 96
    unique: true
    nullable: false
  invited_by:
    type: integer
    nullable: false
  expires_at:
    type: datetime
    nullable: false
  accepted_at:
    type: datetime
    nullable: true
*/

/* @arkzen:api:projects
model: Project
controller: ProjectController
prefix: /api/decode
middleware: [auth:sanctum]
resource: true
policy: false
endpoints:
  index:
    method: GET
    route: /projects
    description: List the signed-in user's projects
    response:
      type: array
  store:
    method: POST
    route: /projects
    description: Create a project owned by the signed-in user
    response:
      type: single
  show:
    method: GET
    route: /projects/{project}
    description: Read a project owned by the signed-in user
    response:
      type: single
  update:
    method: PUT
    route: /projects/{project}
    description: Update a project owned by the signed-in user
    response:
      type: single
  destroy:
    method: DELETE
    route: /projects/{project}
    description: Delete a project owned by the signed-in user
    response:
      type: message
      value: Project deleted
  moveWorkspace:
    method: PUT
    route: /projects/{project}/workspace
    description: Move a project into a workspace or back to personal projects
    validation:
      workspace_id: nullable|integer
    response:
      type: single
  collaboration:
    method: POST
    route: /projects/{project}/collaboration
    description: Send a cursor or presence update to project collaborators
    response:
      type: single
*/

/* @arkzen:api:workspaces
model: Workspace
controller: WorkspaceController
prefix: /api/decode/workspaces
middleware: [auth:sanctum]
resource: false
policy: false
endpoints:
  listWorkspaces:
    method: GET
    route: /
    description: List workspaces the signed-in user can access
    response:
      type: array
  createWorkspace:
    method: POST
    route: /
    description: Create a workspace owned by the signed-in user
    validation:
      name: required|string|max:80
      description: nullable|string|max:500
      color: nullable|string|regex:/^#[0-9a-fA-F]{6}$/
    response:
      type: single
  getWorkspace:
    method: GET
    route: /{workspace}
    description: Read a workspace the signed-in user can access
    response:
      type: single
  getCanvas:
    method: GET
    route: /{workspace}/canvas
    description: Read a versioned workspace canvas
    response:
      type: single
  saveCanvas:
    method: PUT
    route: /{workspace}/canvas
    description: Save workspace canvas data with optimistic concurrency
    validation:
      canvas_data: required|string|max:5000000
      version: required|integer|min:0
    response:
      type: single
  editWorkspace:
    method: PUT
    route: /{workspace}
    description: Update a workspace owned by the signed-in user
    validation:
      name: sometimes|required|string|max:80
      description: nullable|string|max:500
      color: nullable|string|regex:/^#[0-9a-fA-F]{6}$/
    response:
      type: single
  deleteWorkspace:
    method: DELETE
    route: /{workspace}
    description: Delete a workspace owned by the signed-in user
    response:
      type: message
      value: Workspace deleted
  members:
    method: GET
    route: /{workspace}/members
    description: List members of a workspace
    response:
      type: array
  invites:
    method: GET
    route: /{workspace}/invites
    description: List active workspace invitations
    response:
      type: array
  invite:
    method: POST
    route: /{workspace}/invites
    description: Create a time-limited invitation link for an email address
    validation:
      email: required|email|max:254
      role: required|in:editor,viewer
    response:
      type: single
  updateMemberRole:
    method: PATCH
    route: /{workspace}/members/{userId}/role
    description: Change a workspace member's role
    validation:
      role: required|in:editor,viewer
    response:
      type: single
  removeMember:
    method: DELETE
    route: /{workspace}/members/{userId}
    description: Remove a member from a workspace
    response:
      type: message
      value: Member removed
  revokeInvite:
    method: DELETE
    route: /{workspace}/invites/{inviteId}
    description: Revoke a pending workspace invitation
    response:
      type: message
      value: Invitation revoked
*/

/* @arkzen:realtime:decode.{id}
type: private
*/
/* @arkzen:realtime:decode.{id}:end */

/* @arkzen:realtime:project-collaboration
channel: decode.{id}
type: private
*/
/* @arkzen:realtime:project-collaboration:end */

/* @arkzen:api:workspaceMemberModel
model: WorkspaceMember
controller: WorkspaceMemberModelController
prefix: /api/decode/internal/workspace-members
middleware: [auth:sanctum]
resource: false
policy: false
factory: false
endpoints: {}
*/

/* @arkzen:api:workspaceInviteModel
model: WorkspaceInvite
controller: WorkspaceInviteModelController
prefix: /api/decode/internal/workspace-invites
middleware: [auth:sanctum]
resource: false
policy: false
factory: false
endpoints: {}
*/

/* @arkzen:api:feedback
model: Feedback
controller: FeedbackController
prefix: /api/decode/feedback
middleware: [auth:sanctum]
policy: false
endpoints:
  list:
    method: GET
    route: /
    description: List the signed-in user's feedback
    response:
      type: array
  submit:
    method: POST
    route: /
    description: Submit feedback
    validation:
      category: required|string|max:40
      message: required|string|max:4000
    response:
      type: single
*/

/* @arkzen:endpoint:php:list
*/
$rows = \App\Models\Arkzen\Decode\Feedback::where('user_id', $request->user()->id)
    ->orderByDesc('created_at')
    ->get();
return response()->json(['data' => $rows]);
/* @arkzen:endpoint:php:list:end */

/* @arkzen:endpoint:php:submit
*/
$validated = $request->validate([
    'category' => 'required|string|max:40',
    'message' => 'required|string|max:4000',
]);
$validated['user_id'] = $request->user()->id;
$feedback = \App\Models\Arkzen\Decode\Feedback::create($validated);
return response()->json($feedback, 201);
/* @arkzen:endpoint:php:submit:end */

/* @arkzen:endpoint:php:index
*/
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
/* @arkzen:endpoint:php:index:end */

/* @arkzen:endpoint:php:store
*/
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
/* @arkzen:endpoint:php:store:end */

/* @arkzen:endpoint:php:show
*/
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
/* @arkzen:endpoint:php:show:end */

/* @arkzen:endpoint:php:update
*/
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
/* @arkzen:endpoint:php:update:end */

/* @arkzen:endpoint:php:collaboration
*/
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
/* @arkzen:endpoint:php:collaboration:end */

/* @arkzen:endpoint:php:destroy
*/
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
/* @arkzen:endpoint:php:destroy:end */

/* @arkzen:endpoint:php:moveWorkspace
*/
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
/* @arkzen:endpoint:php:moveWorkspace:end */

/* @arkzen:endpoint:php:listWorkspaces
*/
$userId = $request->user()->id;
$workspaceIds = \App\Models\Arkzen\Decode\WorkspaceMember::where('user_id', $userId)
    ->pluck('workspace_id');
$workspaces = \App\Models\Arkzen\Decode\Workspace::where('owner_id', $userId)
    ->orWhereIn('id', $workspaceIds)
    ->orderBy('name')
    ->get();
return response()->json(['data' => $workspaces]);
/* @arkzen:endpoint:php:listWorkspaces:end */

/* @arkzen:endpoint:php:createWorkspace
*/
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
/* @arkzen:endpoint:php:createWorkspace:end */

/* @arkzen:endpoint:php:getWorkspace
*/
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
/* @arkzen:endpoint:php:getWorkspace:end */

/* @arkzen:endpoint:php:getCanvas
*/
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
/* @arkzen:endpoint:php:getCanvas:end */

/* @arkzen:endpoint:php:saveCanvas
*/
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
/* @arkzen:endpoint:php:saveCanvas:end */

/* @arkzen:endpoint:php:editWorkspace
*/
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
/* @arkzen:endpoint:php:editWorkspace:end */

/* @arkzen:endpoint:php:deleteWorkspace
*/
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
/* @arkzen:endpoint:php:deleteWorkspace:end */

/* @arkzen:endpoint:php:members
*/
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
/* @arkzen:endpoint:php:members:end */

/* @arkzen:endpoint:php:invites
*/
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
/* @arkzen:endpoint:php:invites:end */

/* @arkzen:endpoint:php:invite
*/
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
/* @arkzen:endpoint:php:invite:end */

/* @arkzen:endpoint:php:updateMemberRole
*/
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
/* @arkzen:endpoint:php:updateMemberRole:end */

/* @arkzen:endpoint:php:removeMember
*/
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
/* @arkzen:endpoint:php:removeMember:end */

/* @arkzen:endpoint:php:revokeInvite
*/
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
/* @arkzen:endpoint:php:revokeInvite:end */

/* @arkzen:routes
controller: DecodePublicController
middleware: []
routes:
  - method: GET
    route: /api/decode/public/{projectId}
    handler: publicProject
  - method: POST
    route: /api/decode/invites/{token}/accept
    handler: acceptInvite
*/

/* @arkzen:handler:php:publicProject
*/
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
/* @arkzen:handler:php:publicProject:end */

/* @arkzen:handler:php:acceptInvite
*/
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
/* @arkzen:handler:php:acceptInvite:end */

/* @arkzen:web:components:shared */
'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  AlignCenter,
  AlignLeft,
  ArrowLeft,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Columns3,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileImage,
  FileCode2,
  Folder,
  FolderOpen,
  Globe2,
  Grid2X2,
  Home,
  Image,
  LayoutTemplate,
  Layers3,
  List,
  LogOut,
  LockKeyhole,
  Monitor,
  Minus,
  Moon,
  MoreHorizontal,
  MousePointer2,
  Palette,
  Plus,
  Quote,
  Redo2,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  Smartphone,
  Square,
  Star,
  Sun,
  Trash,
  Tablet,
  Trash2,
  Type,
  Upload,
  UnlockKeyhole,
  Users,
  Video,
  X,
  Undo2,
} from 'lucide-react'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'

export type SectionKind = 'nav' | 'hero' | 'story' | 'gallery' | 'cta' | 'button' | 'image' | 'card' | 'quote' | 'divider' | 'list' | 'form' | 'video' | 'container' | 'heading' | 'text'
export type TextAlign = 'left' | 'center' | 'right' | 'justify'
type CodeTab = 'jsx' | 'css' | 'html'
export type Viewport = 'desktop' | 'tablet' | 'mobile'
type ResponsiveSectionSettings = { fontSize?: number; padding?: number; columns?: number; hidden?: boolean }
type ResponsiveSectionOverrides = Partial<Record<Viewport, ResponsiveSectionSettings>>

export type CanvasSection = {
  id: string
  kind: SectionKind
  variant?: string
  label: string
  title: string
  body: string
  accent: string
  background: string
  fontSize: number
  align: TextAlign
  visible: boolean
  locked?: boolean
  padding?: number
  maxWidth?: number
  columns?: number
  gap?: number
  radius?: number
  fontFamily?: 'sans' | 'serif' | 'mono'
  fontWeight?: number
  lineHeight?: number
  letterSpacing?: number
  opacity?: number
  shadow?: boolean
  animation?: 'none' | 'fade' | 'rise' | 'scale'
  href?: string
  videoUrl?: string
  responsive?: ResponsiveSectionOverrides
  imageUrl?: string
  imageAlt?: string
  children?: CanvasSection[]
}

export type SitePage = {
  id: string
  name: string
  sections: CanvasSection[]
}

export type ProjectAsset = { id: string; name: string; mimeType: string; dataUrl: string; createdAt: string }
export type ProjectRevision = { id: string; title: string; createdAt: string; pages: SitePage[] }
export type ProjectComment = { id: string; author: string; authorId?: number; body: string; createdAt: string }
export type ProjectDocument = {
  version: 1
  revision: number
  pages: SitePage[]
  assets: ProjectAsset[]
  revisions: ProjectRevision[]
  comments: ProjectComment[]
  outputFormat: 'html' | 'react'
}
export type DecodeProject = {
  id: number
  user_id: number
  name: string
  description: string | null
  workspace: string | null
  workspace_id: number | null
  data: string
  is_public: boolean
  can_edit?: boolean
  created_at: string
  updated_at: string
}
export type DecodeWorkspace = {
  id: number
  owner_id: number
  name: string
  description: string | null
  color: string
  created_at: string
  updated_at: string
}
export type DecodeWorkspaceMember = {
  user_id: number
  name: string
  email: string | null
  role: 'owner' | 'editor' | 'viewer'
  joined_at: string
}
export type DecodeWorkspaceInvite = {
  id: number
  workspace_id: number
  email: string
  role: 'editor' | 'viewer'
  token: string
  expires_at: string
  created_at: string
}
export type WorkspaceCanvasItem = {
  id: string
  kind: 'note' | 'frame' | 'project'
  title: string
  body: string
  x: number
  y: number
  color: string
  projectId?: number
  assigneeId?: number | null
}
export type WorkspaceCanvasComment = {
  id: string
  author: string
  authorId?: number
  body: string
  createdAt: string
}
export type WorkspaceCanvas = { items: WorkspaceCanvasItem[]; comments: WorkspaceCanvasComment[] }
export type DecodeFeedback = { id: number; category: string; message: string; status: string; created_at: string }
export type EditorPreferences = {
  viewport: Viewport
  mode: 'design' | 'code'
  themeMode: 'light' | 'dark'
  accentColor: string
}
export type TemplateDefinition = {
  id: string
  name: string
  description: string
  image: string
  title: string
  body: string
  accent: string
  background: string
}

if (typeof window !== 'undefined') setActiveTatemono('decode')

const SECTION_KINDS: SectionKind[] = ['nav', 'hero', 'story', 'gallery', 'cta', 'button', 'image', 'card', 'quote', 'divider', 'list', 'form', 'video', 'container', 'heading', 'text']
const SECTION_VARIANTS: Partial<Record<SectionKind, { value: string; label: string }[]>> = {
  nav: [{ value: 'standard', label: 'Standard' }, { value: 'centered', label: 'Centered' }],
  hero: [{ value: 'split', label: 'Split' }, { value: 'centered', label: 'Centered' }],
  gallery: [{ value: 'grid', label: 'Grid' }, { value: 'featured', label: 'Featured' }],
  button: [
    { value: 'primary', label: 'Primary' }, { value: 'secondary', label: 'Secondary' },
    { value: 'success', label: 'Success' }, { value: 'warning', label: 'Warning' },
    { value: 'danger', label: 'Danger' }, { value: 'ghost', label: 'Ghost' },
  ],
  card: [{ value: 'standard', label: 'Standard' }, { value: 'outlined', label: 'Outlined' }, { value: 'elevated', label: 'Elevated' }],
  container: [{ value: 'stack', label: 'Stack' }, { value: 'row', label: 'Row' }, { value: 'grid', label: 'Grid' }],
}
const EDITOR_THEMES = [
  { name: 'DeCode', color: '#2858d8' }, { name: 'Mint', color: '#7dd3fc' },
  { name: 'Sunset', color: '#f97316' }, { name: 'Lavender', color: '#a855f7' },
  { name: 'Forest', color: '#059669' }, { name: 'Rose', color: '#ec4899' },
  { name: 'Ocean', color: '#1e40af' }, { name: 'Amber', color: '#d97706' },
  { name: 'Sage', color: '#10b981' }, { name: 'Purple', color: '#7c3aed' },
  { name: 'Teal', color: '#0f766e' }, { name: 'Crimson', color: '#dc2626' },
  { name: 'Indigo', color: '#4f46e5' }, { name: 'Emerald', color: '#16a34a' },
  { name: 'Pink', color: '#db2777' }, { name: 'Cyan', color: '#0891b2' },
  { name: 'Violet', color: '#6d28d9' }, { name: 'Lime', color: '#4d7c0f' },
  { name: 'Fuchsia', color: '#c026d3' }, { name: 'Sky', color: '#0284c7' },
  { name: 'Orange', color: '#ea580c' }, { name: 'Slate', color: '#475569' },
]

function isSectionKind(value: string): value is SectionKind {
  return SECTION_KINDS.some(kind => kind === value)
}

function canContainChildren(kind: SectionKind): boolean {
  return kind === 'container' || kind === 'card'
}

function isComponentTemplateId(value: string): value is ComponentTemplateId {
  return COMPONENT_OPTIONS.some(option => option.componentId === value)
}

type SectionTreeItem = { section: CanvasSection; depth: number; parentId: string | null }

function flattenSectionTree(sections: CanvasSection[], depth = 0, parentId: string | null = null): SectionTreeItem[] {
  return sections.flatMap(section => [
    { section, depth, parentId },
    ...(section.children ? flattenSectionTree(section.children, depth + 1, section.id) : []),
  ])
}

function findSectionInTree(sections: CanvasSection[], id: string): CanvasSection | undefined {
  for (const section of sections) {
    if (section.id === id) return section
    const child = section.children ? findSectionInTree(section.children, id) : undefined
    if (child) return child
  }
  return undefined
}

function updateSectionInTree(
  sections: CanvasSection[],
  id: string,
  update: (section: CanvasSection) => CanvasSection,
): CanvasSection[] {
  return sections.map(section => {
    if (section.id === id) return update(section)
    if (!section.children) return section
    return { ...section, children: updateSectionInTree(section.children, id, update) }
  })
}

function removeSectionFromTree(sections: CanvasSection[], id: string): CanvasSection[] {
  return sections
    .filter(section => section.id !== id)
    .map(section => section.children
      ? { ...section, children: removeSectionFromTree(section.children, id) }
      : section)
}

function insertAfterSection(sections: CanvasSection[], targetId: string, inserted: CanvasSection): CanvasSection[] {
  const index = sections.findIndex(section => section.id === targetId)
  if (index >= 0) return [...sections.slice(0, index + 1), inserted, ...sections.slice(index + 1)]
  let didInsert = false
  const next = sections.map(section => {
    if (didInsert || !section.children) return section
    const children = insertAfterSection(section.children, targetId, inserted)
    if (children !== section.children) {
      didInsert = true
      return { ...section, children }
    }
    return section
  })
  return didInsert ? next : sections
}

function insertBeforeSection(sections: CanvasSection[], targetId: string, inserted: CanvasSection): CanvasSection[] {
  const index = sections.findIndex(section => section.id === targetId)
  if (index >= 0) return [...sections.slice(0, index), inserted, ...sections.slice(index)]
  let didInsert = false
  const next = sections.map(section => {
    if (didInsert || !section.children) return section
    const children = insertBeforeSection(section.children, targetId, inserted)
    if (children !== section.children) {
      didInsert = true
      return { ...section, children }
    }
    return section
  })
  return didInsert ? next : sections
}

function sectionContainsId(section: CanvasSection, id: string): boolean {
  return section.id === id || Boolean(section.children?.some(child => sectionContainsId(child, id)))
}

function reorderSiblingsInTree(sections: CanvasSection[], sourceId: string, targetId: string): CanvasSection[] {
  const sourceIndex = sections.findIndex(section => section.id === sourceId)
  const targetIndex = sections.findIndex(section => section.id === targetId)
  if (sourceIndex >= 0 && targetIndex >= 0) {
    const next = [...sections]
    const [source] = next.splice(sourceIndex, 1)
    next.splice(targetIndex, 0, source)
    return next
  }
  return sections.map(section => section.children
    ? { ...section, children: reorderSiblingsInTree(section.children, sourceId, targetId) }
    : section)
}

function cloneSectionTree(section: CanvasSection, isRoot = true, regenerateIds = true): CanvasSection {
  return {
    ...section,
    id: regenerateIds ? `section-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` : section.id,
    label: isRoot ? `${section.label} copy` : section.label,
    locked: false,
    responsive: section.responsive ? { ...section.responsive } : undefined,
    children: section.children?.map(child => cloneSectionTree(child, false, regenerateIds)),
  }
}
const TEMPLATES: TemplateDefinition[] = [
  {
    id: 'studio',
    name: 'Studio portfolio',
    description: 'A focused home for a creative practice and its selected work.',
    image: '/tatemonos/decode/assets/images/template-studio.svg',
    title: 'Make room for good ideas.',
    body: 'A small independent studio building useful, thoughtful things for the web.',
    accent: '#2858d8',
    background: '#edf2ff',
  },
  {
    id: 'journal',
    name: 'Field journal',
    description: 'A calm editorial layout for stories, notes, and photography.',
    image: '/tatemonos/decode/assets/images/template-journal.svg',
    title: 'Stories from the everyday.',
    body: 'Observations, places, and small details worth keeping.',
    accent: '#315b70',
    background: '#eef4f6',
  },
]

const INITIAL_SECTIONS: CanvasSection[] = [
  {
    id: 'navigation',
    kind: 'nav',
    label: 'Navigation',
    title: 'northline',
    body: '',
    accent: '#2858d8',
    background: '#ffffff',
    fontSize: 20,
    align: 'left',
    visible: true,
  },
  {
    id: 'hero',
    kind: 'hero',
    label: 'Hero section',
    title: 'Make room for good ideas.',
    body: 'A small independent studio building useful, thoughtful things for the web.',
    accent: '#2858d8',
    background: '#edf2ff',
    fontSize: 56,
    align: 'left',
    visible: true,
  },
  {
    id: 'collection',
    kind: 'gallery',
    label: 'Featured collection',
    title: 'Selected work, made with care.',
    body: 'A few recent projects, built around clear thinking and considered details.',
    accent: '#2858d8',
    background: '#ffffff',
    fontSize: 38,
    align: 'left',
    visible: true,
  },
  {
    id: 'closing',
    kind: 'cta',
    label: 'Closing section',
    title: 'Have a good one in mind?',
    body: 'Tell us what you are trying to make and we will find a clear place to start.',
    accent: '#2858d8',
    background: '#e6edff',
    fontSize: 42,
    align: 'center',
    visible: true,
  },
]

const SECTION_OPTIONS: { kind: SectionKind; label: string; category: string; icon: typeof Type }[] = [
  { kind: 'nav', label: 'Navigation', category: 'Structure', icon: Columns3 },
  { kind: 'container', label: 'Container', category: 'Structure', icon: Square },
  { kind: 'hero', label: 'Hero section', category: 'Structure', icon: LayoutTemplate },
  { kind: 'heading', label: 'Heading', category: 'Content', icon: Type },
  { kind: 'text', label: 'Text', category: 'Content', icon: Type },
  { kind: 'story', label: 'Text block', category: 'Content', icon: Type },
  { kind: 'quote', label: 'Quote', category: 'Content', icon: Quote },
  { kind: 'list', label: 'List', category: 'Content', icon: List },
  { kind: 'card', label: 'Card', category: 'Content', icon: Square },
  { kind: 'gallery', label: 'Gallery', category: 'Media', icon: Image },
  { kind: 'image', label: 'Image', category: 'Media', icon: FileImage },
  { kind: 'video', label: 'Video', category: 'Media', icon: Video },
  { kind: 'divider', label: 'Divider', category: 'Structure', icon: Minus },
  { kind: 'button', label: 'Button', category: 'Actions', icon: MousePointer2 },
  { kind: 'cta', label: 'Call to action', category: 'Actions', icon: CheckCircle2 },
  { kind: 'form', label: 'Contact form', category: 'Actions', icon: Folder },
]
type ComponentTemplateId = 'hero' | 'feature-card' | 'call-to-action'
type PaletteOption = {
  id: string
  label: string
  category: string
  icon: typeof Type
  kind?: SectionKind
  componentId?: ComponentTemplateId
}
const ELEMENT_KINDS: SectionKind[] = ['heading', 'text', 'image', 'divider']
const ELEMENT_OPTIONS: PaletteOption[] = SECTION_OPTIONS
  .filter(option => ELEMENT_KINDS.includes(option.kind))
  .map(option => ({ ...option, id: option.kind, kind: option.kind }))
const COMPONENT_OPTIONS: PaletteOption[] = [
  { id: 'hero', componentId: 'hero', label: 'Hero', category: 'Page sections', icon: LayoutTemplate },
  { id: 'feature-card', componentId: 'feature-card', label: 'Feature card', category: 'Content', icon: Square },
  { id: 'call-to-action', componentId: 'call-to-action', label: 'Call to action', category: 'Actions', icon: CheckCircle2 },
]

function isCanvasSection(value: unknown, depth = 0): value is CanvasSection {
  if (typeof value !== 'object' || value === null) return false
  const section = value as Record<string, unknown>
  return (
    depth <= 12 &&
    typeof section.id === 'string' &&
    typeof section.kind === 'string' &&
    isSectionKind(section.kind) &&
    typeof section.label === 'string' &&
    typeof section.title === 'string' &&
    typeof section.body === 'string' &&
    isHexColor(section.accent) &&
    isHexColor(section.background) &&
    typeof section.fontSize === 'number' &&
    section.fontSize >= 10 &&
    section.fontSize <= 100 &&
    (section.align === 'left' || section.align === 'center' || section.align === 'right' || section.align === 'justify') &&
    typeof section.visible === 'boolean' &&
    (section.locked === undefined || typeof section.locked === 'boolean') &&
    (section.padding === undefined || (typeof section.padding === 'number' && section.padding >= 0 && section.padding <= 200)) &&
    (section.maxWidth === undefined || (typeof section.maxWidth === 'number' && section.maxWidth >= 240 && section.maxWidth <= 1600)) &&
    (section.columns === undefined || (typeof section.columns === 'number' && Number.isInteger(section.columns) && section.columns >= 1 && section.columns <= 4)) &&
    (section.gap === undefined || (typeof section.gap === 'number' && section.gap >= 0 && section.gap <= 64)) &&
    (section.radius === undefined || (typeof section.radius === 'number' && section.radius >= 0 && section.radius <= 64)) &&
    (section.fontFamily === undefined || section.fontFamily === 'sans' || section.fontFamily === 'serif' || section.fontFamily === 'mono') &&
    (section.fontWeight === undefined || (typeof section.fontWeight === 'number' && section.fontWeight >= 300 && section.fontWeight <= 900)) &&
    (section.lineHeight === undefined || (typeof section.lineHeight === 'number' && section.lineHeight >= 0.8 && section.lineHeight <= 2.5)) &&
    (section.letterSpacing === undefined || (typeof section.letterSpacing === 'number' && section.letterSpacing >= -5 && section.letterSpacing <= 20)) &&
    (section.opacity === undefined || (typeof section.opacity === 'number' && section.opacity >= 0.1 && section.opacity <= 1)) &&
    (section.shadow === undefined || typeof section.shadow === 'boolean') &&
    (section.animation === undefined || section.animation === 'none' || section.animation === 'fade' || section.animation === 'rise' || section.animation === 'scale') &&
    (section.href === undefined || (typeof section.href === 'string' && section.href.length <= 2048 && isSafeLinkUrl(section.href))) &&
    (section.videoUrl === undefined || (typeof section.videoUrl === 'string' && section.videoUrl.length <= 2048 && isSafeLinkUrl(section.videoUrl))) &&
    (section.responsive === undefined || isResponsiveSectionOverrides(section.responsive)) &&
    (section.imageUrl === undefined || (typeof section.imageUrl === 'string' && isSafeImageUrl(section.imageUrl))) &&
    (section.imageAlt === undefined || (typeof section.imageAlt === 'string' && section.imageAlt.length <= 160)) &&
    (section.variant === undefined || (typeof section.variant === 'string' &&
      SECTION_VARIANTS[section.kind]?.some(variant => variant.value === section.variant) === true)) &&
    (section.children === undefined || (canContainChildren(section.kind) &&
      Array.isArray(section.children) && section.children.length <= 100 &&
      section.children.every(child => isCanvasSection(child, depth + 1))))
  )
}

function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)
}

function isSafeImageUrl(value: string): boolean {
  return /^https?:\/\//i.test(value) || /^data:image\/(?:png|jpeg|webp|gif|avif);base64,/i.test(value)
}

function isSafeLinkUrl(value: string): boolean {
  return value === '' || value.startsWith('#') || value.startsWith('/') && !value.startsWith('//') ||
    /^(https?:|mailto:|tel:)/i.test(value)
}

function isResponsiveSectionOverrides(value: unknown): value is ResponsiveSectionOverrides {
  if (!isRecord(value)) return false
  return Object.entries(value).every(([viewport, settings]) => {
    if (viewport !== 'desktop' && viewport !== 'tablet' && viewport !== 'mobile') return false
    if (!isRecord(settings)) return false
    return (
      (settings.fontSize === undefined || typeof settings.fontSize === 'number' && settings.fontSize >= 10 && settings.fontSize <= 100) &&
      (settings.padding === undefined || typeof settings.padding === 'number' && settings.padding >= 0 && settings.padding <= 200) &&
      (settings.columns === undefined || typeof settings.columns === 'number' && Number.isInteger(settings.columns) && settings.columns >= 1 && settings.columns <= 4) &&
      (settings.hidden === undefined || typeof settings.hidden === 'boolean')
    )
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isSitePage(value: unknown): value is SitePage {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    Array.isArray(value.sections) &&
    value.sections.length > 0 &&
    value.sections.every(section => isCanvasSection(section))
}

function isProjectAsset(value: unknown): value is ProjectAsset {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.mimeType === 'string' &&
    value.mimeType.startsWith('image/') &&
    typeof value.dataUrl === 'string' &&
    isSafeImageUrl(value.dataUrl) &&
    typeof value.createdAt === 'string'
}

function isProjectRevision(value: unknown): value is ProjectRevision {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.createdAt === 'string' &&
    Array.isArray(value.pages) &&
    value.pages.every(isSitePage)
}

function isProjectComment(value: unknown): value is ProjectComment {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.author === 'string' &&
    (value.authorId === undefined || typeof value.authorId === 'number') &&
    typeof value.body === 'string' &&
    typeof value.createdAt === 'string'
}

export function parseProjectDocument(raw: string): ProjectDocument {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('This project has unreadable design data. It was not changed.')
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.pages) || !parsed.pages.every(isSitePage)) {
    throw new Error('This project has an unsupported design format. It was not changed.')
  }
  const assets = parsed.assets === undefined ? [] : parsed.assets
  const revisions = parsed.revisions === undefined ? [] : parsed.revisions
  const comments = parsed.comments === undefined ? [] : parsed.comments
  const revision = parsed.revision === undefined ? 0 : parsed.revision
  if (
    typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 0 ||
    !Array.isArray(assets) || !assets.every(isProjectAsset) ||
    !Array.isArray(revisions) || !revisions.every(isProjectRevision) ||
    !Array.isArray(comments) || !comments.every(isProjectComment)
  ) {
    throw new Error('This project contains invalid saved items. It was not changed.')
  }
  return {
    version: 1,
    revision,
    pages: parsed.pages,
    assets,
    revisions,
    comments,
    outputFormat: parsed.outputFormat === 'html' ? 'html' : 'react',
  }
}

function createDefaultDocument(templateId = 'studio'): ProjectDocument {
  const template = TEMPLATES.find(option => option.id === templateId) ?? TEMPLATES[0]
  const sections = INITIAL_SECTIONS.map(section => section.kind === 'hero'
    ? { ...section, title: template.title, body: template.body, accent: template.accent, background: template.background }
    : { ...section, accent: template.accent })
  return {
    version: 1,
    revision: 0,
    pages: [{ id: 'home', name: 'Home', sections }],
    assets: [],
    revisions: [],
    comments: [],
    outputFormat: 'react',
  }
}

export async function decodeApi(path: string, options: RequestInit = {}): Promise<unknown> {
  const response = await arkzenFetch(`/api/decode${path}`, options)
  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new Error(response.ok
      ? 'The server returned an unreadable response.'
      : `The request failed with status ${response.status}.`)
  }
  if (!response.ok) {
    const message = isRecord(payload) && typeof payload.message === 'string'
      ? payload.message
      : `The request failed with status ${response.status}.`
    throw new Error(message)
  }
  return payload
}

function isDecodeProject(value: unknown): value is DecodeProject {
  return isRecord(value) &&
    typeof value.id === 'number' &&
    typeof value.user_id === 'number' &&
    typeof value.name === 'string' &&
    (typeof value.description === 'string' || value.description === null) &&
    (typeof value.workspace === 'string' || value.workspace === null) &&
    (typeof value.workspace_id === 'number' || value.workspace_id === null) &&
    typeof value.data === 'string' &&
    typeof value.is_public === 'boolean' &&
    (value.can_edit === undefined || typeof value.can_edit === 'boolean') &&
    typeof value.created_at === 'string' &&
    typeof value.updated_at === 'string'
}

function isDecodeWorkspace(value: unknown): value is DecodeWorkspace {
  return isRecord(value) &&
    typeof value.id === 'number' &&
    typeof value.owner_id === 'number' &&
    typeof value.name === 'string' &&
    (typeof value.description === 'string' || value.description === null) &&
    typeof value.color === 'string' &&
    typeof value.created_at === 'string' &&
    typeof value.updated_at === 'string'
}

function isDecodeWorkspaceMember(value: unknown): value is DecodeWorkspaceMember {
  return isRecord(value) &&
    typeof value.user_id === 'number' &&
    typeof value.name === 'string' &&
    (typeof value.email === 'string' || value.email === null) &&
    (value.role === 'owner' || value.role === 'editor' || value.role === 'viewer') &&
    typeof value.joined_at === 'string'
}

function isDecodeWorkspaceInvite(value: unknown): value is DecodeWorkspaceInvite {
  return isRecord(value) &&
    typeof value.id === 'number' &&
    typeof value.workspace_id === 'number' &&
    typeof value.email === 'string' &&
    (value.role === 'editor' || value.role === 'viewer') &&
    typeof value.token === 'string' &&
    typeof value.expires_at === 'string' &&
    typeof value.created_at === 'string'
}

function isWorkspaceCanvasItem(value: unknown): value is WorkspaceCanvasItem {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    (value.kind === 'note' || value.kind === 'frame' || value.kind === 'project') &&
    typeof value.title === 'string' &&
    value.title.length <= 100 &&
    typeof value.body === 'string' &&
    value.body.length <= 1000 &&
    typeof value.x === 'number' &&
    Number.isFinite(value.x) &&
    value.x >= 0 &&
    value.x <= 5000 &&
    typeof value.y === 'number' &&
    Number.isFinite(value.y) &&
    value.y >= 0 &&
    value.y <= 5000 &&
    isHexColor(value.color) &&
    (value.projectId === undefined || (typeof value.projectId === 'number' && Number.isSafeInteger(value.projectId))) &&
    (value.assigneeId === undefined || value.assigneeId === null || (typeof value.assigneeId === 'number' && Number.isSafeInteger(value.assigneeId)))
}

function isWorkspaceCanvasComment(value: unknown): value is WorkspaceCanvasComment {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.author === 'string' &&
    (value.authorId === undefined || typeof value.authorId === 'number') &&
    typeof value.body === 'string' &&
    value.body.length <= 1000 &&
    typeof value.createdAt === 'string'
}

function parseWorkspaceCanvas(raw: unknown): WorkspaceCanvas {
  if (raw === null || raw === '') return { items: [], comments: [] }
  if (typeof raw !== 'string') throw new Error('The server returned invalid canvas data.')
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('This workspace canvas contains unreadable data.')
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.items) || parsed.items.length > 150
    || !parsed.items.every(isWorkspaceCanvasItem) || !Array.isArray(parsed.comments)
    || parsed.comments.length > 500 || !parsed.comments.every(isWorkspaceCanvasComment)) {
    throw new Error('This workspace canvas contains unsupported data.')
  }
  return { items: parsed.items, comments: parsed.comments }
}

function getProjectFromPayload(payload: unknown): DecodeProject {
  const candidate = isRecord(payload) && !('id' in payload) ? payload.data : payload
  if (!isDecodeProject(candidate)) throw new Error('The server returned an invalid project record.')
  return candidate
}

function getProjectsFromPayload(payload: unknown): DecodeProject[] {
  const rows = isRecord(payload) ? payload.data : payload
  if (!Array.isArray(rows) || !rows.every(isDecodeProject)) {
    throw new Error('The server returned an invalid project list.')
  }
  return rows
}

export async function loadDecodeProjects(): Promise<DecodeProject[]> {
  return getProjectsFromPayload(await decodeApi('/projects'))
}

export async function loadDecodeWorkspaces(): Promise<DecodeWorkspace[]> {
  const payload = await decodeApi('/workspaces')
  const rows = isRecord(payload) ? payload.data : payload
  if (!Array.isArray(rows) || !rows.every(isDecodeWorkspace)) {
    throw new Error('The server returned an invalid workspace list.')
  }
  return rows
}

export async function loadDecodeWorkspaceMembers(id: number): Promise<DecodeWorkspaceMember[]> {
  const payload = await decodeApi(`/workspaces/${id}/members`)
  const rows = isRecord(payload) ? payload.data : payload
  if (!Array.isArray(rows) || !rows.every(isDecodeWorkspaceMember)) {
    throw new Error('The server returned an invalid workspace member list.')
  }
  return rows
}

export async function loadDecodeWorkspaceInvites(id: number): Promise<DecodeWorkspaceInvite[]> {
  const payload = await decodeApi(`/workspaces/${id}/invites`)
  const rows = isRecord(payload) ? payload.data : payload
  if (!Array.isArray(rows) || !rows.every(isDecodeWorkspaceInvite)) {
    throw new Error('The server returned an invalid workspace invitation list.')
  }
  return rows
}

export async function loadDecodeWorkspaceCanvas(id: number): Promise<{ canvas: WorkspaceCanvas; version: number }> {
  const payload = await decodeApi(`/workspaces/${id}/canvas`)
  if (!isRecord(payload) || typeof payload.version !== 'number' || !Number.isSafeInteger(payload.version) || payload.version < 0) {
    throw new Error('The server returned an invalid workspace canvas version.')
  }
  return { canvas: parseWorkspaceCanvas(payload.canvas_data), version: payload.version }
}

export async function saveDecodeWorkspaceCanvas(
  id: number,
  canvas: WorkspaceCanvas,
  version: number,
): Promise<number> {
  const payload = await decodeApi(`/workspaces/${id}/canvas`, {
    method: 'PUT',
    body: JSON.stringify({ canvas_data: JSON.stringify(canvas), version }),
  })
  if (!isRecord(payload) || typeof payload.version !== 'number' || !Number.isSafeInteger(payload.version)) {
    throw new Error('The server returned an invalid workspace canvas version.')
  }
  return payload.version
}

export async function updateDecodeProject(
  id: number,
  changes: Partial<Pick<DecodeProject, 'workspace' | 'workspace_id' | 'data'>>,
): Promise<DecodeProject> {
  const payload = await decodeApi(`/projects/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(changes),
  })
  return getProjectFromPayload(payload)
}

export async function moveDecodeProject(id: number, workspaceId: number | null): Promise<DecodeProject> {
  return getProjectFromPayload(await decodeApi(`/projects/${id}/workspace`, {
    method: 'PUT',
    body: JSON.stringify({ workspace_id: workspaceId }),
  }))
}

export async function createDecodeWorkspace(input: {
  name: string
  description: string
  color: string
}): Promise<DecodeWorkspace> {
  const payload = await decodeApi('/workspaces', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  const candidate = isRecord(payload) && !('id' in payload) ? payload.data : payload
  if (!isDecodeWorkspace(candidate)) throw new Error('The server returned an invalid workspace record.')
  return candidate
}

export async function updateDecodeWorkspace(
  id: number,
  changes: Pick<DecodeWorkspace, 'name' | 'description' | 'color'>,
): Promise<DecodeWorkspace> {
  const payload = await decodeApi(`/workspaces/${id}`, {
    method: 'PUT',
    body: JSON.stringify(changes),
  })
  const candidate = isRecord(payload) && !('id' in payload) ? payload.data : payload
  if (!isDecodeWorkspace(candidate)) throw new Error('The server returned an invalid workspace record.')
  return candidate
}

export async function createDecodeWorkspaceInvite(
  workspaceId: number,
  email: string,
  role: 'editor' | 'viewer',
): Promise<{ invite: DecodeWorkspaceInvite; url: string }> {
  const payload = await decodeApi(`/workspaces/${workspaceId}/invites`, {
    method: 'POST',
    body: JSON.stringify({ email, role }),
  })
  if (!isRecord(payload) || !isDecodeWorkspaceInvite(payload.invite) || typeof payload.url !== 'string') {
    throw new Error('The server returned an invalid invitation.')
  }
  return { invite: payload.invite, url: payload.url }
}

export function getEditorPreferences(): EditorPreferences {
  const defaults: EditorPreferences = { viewport: 'desktop', mode: 'design', themeMode: 'light', accentColor: '#2858d8' }
  if (typeof window === 'undefined') return defaults
  try {
    const raw = window.localStorage.getItem('decode:editor-preferences')
    if (!raw) return defaults
    const value: unknown = JSON.parse(raw)
    if (
      isRecord(value) &&
      (value.viewport === 'desktop' || value.viewport === 'tablet' || value.viewport === 'mobile') &&
      (value.mode === 'design' || value.mode === 'code')
    ) return {
      viewport: value.viewport,
      mode: value.mode,
      themeMode: value.themeMode === 'dark' ? 'dark' : 'light',
      accentColor: isHexColor(value.accentColor) ? value.accentColor : defaults.accentColor,
    }
    window.localStorage.removeItem('decode:editor-preferences')
  } catch {
    return defaults
  }
  return defaults
}

export function saveEditorPreferences(preferences: EditorPreferences): void {
  try {
    window.localStorage.setItem('decode:editor-preferences', JSON.stringify(preferences))
  } catch {
    throw new Error('Your browser could not save these preferences.')
  }
}

function isDecodeFeedback(value: unknown): value is DecodeFeedback {
  return isRecord(value) &&
    typeof value.id === 'number' &&
    typeof value.category === 'string' &&
    typeof value.message === 'string' &&
    typeof value.status === 'string' &&
    typeof value.created_at === 'string'
}

export function getFeedbackFromPayload(payload: unknown): DecodeFeedback[] {
  const rows = isRecord(payload) ? payload.data : payload
  if (!Array.isArray(rows) || !rows.every(isDecodeFeedback)) {
    throw new Error('The server returned an invalid feedback list.')
  }
  return rows
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[character] ?? character))
}

function highlightGeneratedCode(source: string): React.ReactNode[] {
  const tokenPattern = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|<\/?[A-Za-z][\w.-]*|#[\da-f]{3,8}\b|\b(?:import|from|export|default|function|return|const|let|var|interface|type|as|className|style|aria-label|href|src|alt|rel|display|grid|flex|color|background|padding|margin|border|font-size|width|height)\b|\b\d+(?:\.\d+)?(?:px|rem|em|%)?\b/gi
  const output: React.ReactNode[] = []
  let cursor = 0
  let match: RegExpExecArray | null
  let index = 0
  while ((match = tokenPattern.exec(source)) !== null) {
    if (match.index > cursor) output.push(source.slice(cursor, match.index))
    const token = match[0]
    const className = token.startsWith('//') || token.startsWith('/*') || token.startsWith('<!--')
      ? 'decode-token-comment'
      : token.startsWith('"') || token.startsWith("'") || token.startsWith('`')
        ? 'decode-token-string'
        : token.startsWith('<')
          ? 'decode-token-tag'
          : token.startsWith('#')
            ? 'decode-token-color'
            : /^\d/.test(token)
              ? 'decode-token-number'
              : 'decode-token-keyword'
    output.push(<span className={className} key={`code-token-${index}`}>{token}</span>)
    cursor = match.index + token.length
    index += 1
  }
  if (cursor < source.length) output.push(source.slice(cursor))
  return output
}

function downloadText(filename: string, content: string, mimeType: string): void {
  const url = window.URL.createObjectURL(new Blob([content], { type: mimeType }))
  const link = window.document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => window.URL.revokeObjectURL(url), 1000)
}

function getSectionResponsiveSettings(section: CanvasSection, viewport: Viewport): ResponsiveSectionSettings {
  return viewport === 'desktop' ? {} : section.responsive?.[viewport] ?? {}
}

function getSectionFontFamily(section: CanvasSection): string {
  return section.fontFamily === 'serif'
    ? 'Georgia, "Times New Roman", serif'
    : section.fontFamily === 'mono'
      ? 'ui-monospace, SFMono-Regular, Consolas, monospace'
      : '"Segoe UI Variable", "Avenir Next", "Trebuchet MS", sans-serif'
}

function getSectionRuntimeStyle(section: CanvasSection, viewport: Viewport = 'desktop'): React.CSSProperties {
  const responsive = getSectionResponsiveSettings(section, viewport)
  const fontFamily = getSectionFontFamily(section)
  return {
    backgroundColor: section.background,
    '--section-accent': section.accent,
    '--section-heading-font': section.fontFamily === undefined ? 'Georgia, "Times New Roman", serif' : fontFamily,
    '--section-heading-weight': section.fontWeight ?? 400,
    '--section-heading-line-height': section.lineHeight ?? 1.04,
    '--section-heading-letter-spacing': section.letterSpacing === undefined ? '-.055em' : `${section.letterSpacing}px`,
    '--section-opacity': section.opacity ?? 1,
    '--heading-size': `${responsive.fontSize ?? section.fontSize}px`,
    '--section-padding': `${responsive.padding ?? section.padding ?? (section.kind === 'nav' ? 20 : 56)}px`,
    '--section-columns': responsive.columns ?? section.columns ?? 3,
    '--section-gap': `${section.gap ?? 16}px`,
    borderRadius: `${section.radius ?? 0}px`,
    fontFamily,
    fontWeight: section.fontWeight ?? 600,
    lineHeight: section.lineHeight ?? 1.45,
    letterSpacing: `${section.letterSpacing ?? 0}px`,
    opacity: section.opacity ?? 1,
    boxShadow: section.shadow ? '0 12px 30px rgba(27, 40, 67, .12)' : 'none',
    textAlign: section.align,
    maxWidth: `${section.maxWidth ?? 1120}px`,
    marginInline: 'auto',
  } as React.CSSProperties
}

function getSectionElementStyle(section: CanvasSection, viewport: Viewport = 'desktop'): React.CSSProperties {
  const style = getSectionRuntimeStyle(section, viewport)
  return section.kind === 'button' ? { ...style, borderRadius: 0 } : style
}

function getButtonElementStyle(section: CanvasSection, viewport: Viewport = 'desktop'): React.CSSProperties {
  const responsive = getSectionResponsiveSettings(section, viewport)
  return {
    borderRadius: `${section.radius ?? 0}px`,
    fontFamily: getSectionFontFamily(section),
    fontSize: `${responsive.fontSize ?? section.fontSize}px`,
    fontWeight: section.fontWeight ?? 600,
    lineHeight: section.lineHeight ?? 1.45,
    letterSpacing: `${section.letterSpacing ?? 0}px`,
    marginTop: section.body ? '20px' : '0px',
  }
}

function styleAttribute(style: React.CSSProperties): string {
  return Object.entries(style).map(([key, value]) => {
    const property = key.startsWith('--') ? key : key.replace(/[A-Z]/g, character => `-${character.toLowerCase()}`)
    return `${property}:${String(value)}`
  }).join(';')
}

function sectionStyleAttribute(section: CanvasSection): string {
  return styleAttribute(getSectionElementStyle(section))
}

function buttonStyleAttribute(section: CanvasSection): string {
  return styleAttribute(getButtonElementStyle(section))
}

function makeSection(kind: SectionKind): CanvasSection {
  const presets: Record<SectionKind, Omit<CanvasSection, 'id' | 'kind' | 'visible'>> = {
    nav: { label: 'Navigation', title: 'northline', body: 'Collection · Our story · Contact', accent: '#2858d8', background: '#ffffff', fontSize: 20, align: 'left' },
    hero: { label: 'Hero section', title: 'A good place to begin.', body: 'Introduce the idea behind your page in a few clear words.', accent: '#2858d8', background: '#edf2ff', fontSize: 52, align: 'left' },
    story: { label: 'Text block', title: 'Made with intention.', body: 'Share the details that make this work meaningful.', accent: '#2858d8', background: '#ffffff', fontSize: 40, align: 'left' },
    gallery: { label: 'Gallery', title: 'A few favorites.', body: 'A considered selection, with room for each piece to speak.', accent: '#2858d8', background: '#ffffff', fontSize: 38, align: 'left' },
    cta: { label: 'Call to action', title: 'Make it yours.', body: 'Give visitors one clear next step.', accent: '#2858d8', background: '#e6edff', fontSize: 42, align: 'center' },
    button: { label: 'Button', title: 'Get started', body: '', accent: '#2858d8', background: '#ffffff', fontSize: 18, align: 'center', href: '#contact' },
    image: { label: 'Image', title: 'Add image', body: '', accent: '#2858d8', background: '#eef1f6', fontSize: 28, align: 'center' },
    card: { label: 'Card', title: 'A thoughtful detail.', body: 'Use a card to group related content and actions.', accent: '#2858d8', background: '#f7f8fb', fontSize: 26, align: 'left' },
    quote: { label: 'Quote', title: '“Make it simple, but significant.”', body: 'A note worth remembering.', accent: '#2858d8', background: '#f5f2ec', fontSize: 34, align: 'center' },
    divider: { label: 'Divider', title: '', body: '', accent: '#2858d8', background: '#ffffff', fontSize: 16, align: 'left' },
    list: { label: 'List', title: 'A few details', body: 'First idea\\nSecond idea\\nThird idea', accent: '#2858d8', background: '#ffffff', fontSize: 28, align: 'left' },
    form: { label: 'Contact form', title: 'Start a conversation.', body: 'Tell us a little about what you are making.', accent: '#2858d8', background: '#f7f8fb', fontSize: 34, align: 'left' },
    video: { label: 'Video', title: 'A closer look.', body: 'Add a video link in the inspector.', accent: '#2858d8', background: '#eef1f6', fontSize: 32, align: 'center' },
    container: { label: 'Container', title: 'Group your content.', body: 'Use this section to introduce a group of related blocks.', accent: '#2858d8', background: '#ffffff', fontSize: 30, align: 'left' },
    heading: { label: 'Heading', title: 'A clear heading', body: '', accent: '#2858d8', background: '#ffffff', fontSize: 36, align: 'left' },
    text: { label: 'Text', title: 'Write your text here.', body: '', accent: '#2858d8', background: '#ffffff', fontSize: 16, align: 'left' },
  }
  const preset = presets[kind]
  const defaultVariants: Partial<Record<SectionKind, string>> = {
    nav: 'standard',
    hero: 'split',
    gallery: 'grid',
    button: 'primary',
    card: 'standard',
    container: 'stack',
  }
  return {
    ...preset,
    id: `section-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind,
    variant: defaultVariants[kind],
    visible: true,
    locked: false,
    padding: kind === 'nav' ? 20 : ['divider', 'heading', 'text', 'button', 'image'].includes(kind) ? 0 : 56,
    maxWidth: 1120,
    columns: kind === 'gallery' ? 3 : 1,
    gap: 16,
    radius: kind === 'button' ? 6 : ['heading', 'text', 'image', 'divider'].includes(kind) ? 0 : 12,
    fontFamily: 'sans',
    fontWeight: 600,
    lineHeight: 1.45,
    letterSpacing: 0,
    opacity: 1,
    shadow: kind === 'card',
    animation: 'none',
  }
}

function makeComponent(templateId: ComponentTemplateId): CanvasSection {
  const makeChild = (
    kind: SectionKind,
    label: string,
    title: string,
    fontSize: number,
    background = '#ffffff',
  ): CanvasSection => ({
    ...makeSection(kind),
    label,
    title,
    body: '',
    fontSize,
    background,
    padding: 0,
    radius: kind === 'button' ? 6 : 0,
  })
  const heading = (title: string, fontSize = 34) => makeChild('heading', 'Heading', title, fontSize)
  const text = (title: string) => makeChild('text', 'Text', title, 16)
  const button = (title: string) => makeChild('button', 'Button', title, 15, '#ffffff')
  const children: CanvasSection[] = templateId === 'feature-card'
    ? [
        makeChild('image', 'Image', 'Add an image', 24, '#eef1f6'),
        heading('A thoughtful detail.', 26),
        text('Describe the feature and why it matters.'),
        button('Learn more'),
      ]
    : templateId === 'call-to-action'
      ? [
          heading('Make it yours.', 38),
          text('Give visitors one clear next step.'),
          button('Get started'),
        ]
      : [
          heading('A good place to begin.', 48),
          text('Introduce your idea in a few clear words.'),
          button('Explore the collection'),
        ]
  const groupKind = templateId === 'feature-card' ? 'card' : 'container'
  const labels: Record<ComponentTemplateId, string> = {
    hero: 'Hero component',
    'feature-card': 'Feature card component',
    'call-to-action': 'Call to action component',
  }
  return {
    ...makeSection(groupKind),
    label: labels[templateId],
    title: '',
    body: '',
    background: templateId === 'hero' ? '#edf2ff' : templateId === 'call-to-action' ? '#e6edff' : '#f7f8fb',
    padding: templateId === 'feature-card' ? 24 : 40,
    radius: templateId === 'feature-card' ? 16 : 12,
    fontSize: 18,
    children,
  }
}

function makeJsx(sections: CanvasSection[]): string {
  const renderSection = (section: CanvasSection): string => {
    const title = JSON.stringify(section.title)
    const body = JSON.stringify(section.body)
    const style = `${JSON.stringify(getSectionElementStyle(section))} as React.CSSProperties`
    const href = JSON.stringify(isSafeLinkUrl(section.href ?? '') ? section.href ?? '#' : '#')
    const variantClass = section.variant ? ` site-variant--${section.variant}` : ''

    if (section.kind === 'nav') {
      return `      <header className="site-nav${variantClass}" style={${style}}>
        <a className="site-logo" href="/">{${title}}</a>
        <nav aria-label="Main navigation"><a href="#collection">Collection</a><a href="#story">Our story</a></nav>
        <a className="site-link" href="#collection">Explore <span aria-hidden="true">↗</span></a>
      </header>`
    }

    if (section.kind === 'divider') return `      <hr className="site-divider${variantClass}" style={${style}} />`
    if (section.kind === 'heading') {
      return `      <section className="site-element site-element--heading${variantClass}" style={${style}}><h2>{${title}}</h2></section>`
    }
    if (section.kind === 'text') {
      return `      <section className="site-element site-element--text${variantClass}" style={${style}}><p>{${title}}</p></section>`
    }
    if (section.kind === 'button') {
      const buttonStyle = `${JSON.stringify(getButtonElementStyle(section))} as React.CSSProperties`
      return `      <section className="site-component site-component--button${variantClass}" style={${style}}><a className="action-link" style={${buttonStyle}} href={${href}}>{${title}}</a>${section.body ? `<p className="section-copy">{${body}}</p>` : ''}</section>`
    }
    if (section.kind === 'image') {
      const image = section.imageUrl && isSafeImageUrl(section.imageUrl)
        ? `<img src={${JSON.stringify(section.imageUrl)}} alt={${JSON.stringify(section.imageAlt ?? section.title)}} />`
        : `<div className="image-placeholder">Choose an image in the editor</div>`
      return `      <figure className="site-component site-component--image${variantClass}" style={${style}}>${image}${section.body ? `<figcaption>{${body}}</figcaption>` : ''}</figure>`
    }
    if (section.kind === 'quote') {
      return `      <blockquote className="site-component site-component--quote${variantClass}" style={${style}}><p>{${title}}</p><cite>{${body}}</cite></blockquote>`
    }
    if (section.kind === 'list') {
      const rows = section.body.split(/\r?\n/).map(row => `          <li>{${JSON.stringify(row)}}</li>`).join('\n')
      return `      <section className="site-component site-component--list${variantClass}" style={${style}}><h2>{${title}}</h2><ul>\n${rows}\n        </ul></section>`
    }
    if (section.kind === 'form') {
      return `      <section className="site-component site-component--form${variantClass}" style={${style}}><h2>{${title}}</h2><p>{${body}}</p><form><label>Email address<input type="email" placeholder="you@example.com" /></label><button type="button">Send inquiry</button></form></section>`
    }
    if (section.kind === 'video') {
      const videoUrl = JSON.stringify(isSafeLinkUrl(section.videoUrl ?? '') ? section.videoUrl ?? '#' : '#')
      return `      <section className="site-component site-component--video${variantClass}" style={${style}}><h2>{${title}}</h2><p>{${body}}</p><a href={${videoUrl}} rel="noreferrer">Open video ↗</a></section>`
    }
    if (section.kind === 'card' || section.kind === 'container') {
      const children = section.children?.filter(child => child.visible).map(renderSection).join('\n') ?? ''
      const heading = section.title ? `<h2>{${title}}</h2>` : ''
      const copy = section.body ? `<p>{${body}}</p>` : ''
      return `      <section className="site-component site-component--${section.kind}${variantClass}" style={${style}}>${heading}${copy}<div className="site-node-children site-node-children--${section.variant ?? 'stack'}">\n${children}\n        </div></section>`
    }

    const tag = section.kind === 'hero' ? 'hero' : section.kind === 'gallery' ? 'collection' : section.kind
    const headingTag = section.kind === 'hero' ? 'h1' : 'h2'
    const galleryItems = ['Mizu cup', 'Asa vase', 'Nagi bowl'].map((name, index) => (
      `          <article className="collection-item">
            <div className="collection-art collection-art--${index + 1}" aria-hidden="true"></div>
            <span>${name}</span>
          </article>`
    )).join('\n')
    const heroArt = section.imageUrl && isSafeImageUrl(section.imageUrl)
      ? `<img className="hero-image" src={${JSON.stringify(section.imageUrl)}} alt={${JSON.stringify(section.imageAlt ?? '')}} />`
      : `<div className="hero-art-sun"></div>
          <div className="hero-vase"><span></span></div>
          <div className="hero-art-caption">FORM 04 <span>STONEWARE / 2025</span></div>`
    const heroAria = section.imageUrl && isSafeImageUrl(section.imageUrl) ? '' : ' aria-hidden="true"'
    const extra = section.kind === 'hero'
      ? `\n        <div className="hero-art"${heroAria}>
          ${heroArt}
        </div>`
      : section.kind === 'gallery'
        ? `\n        <div className="collection-grid">\n${galleryItems}\n        </div>`
        : section.kind === 'cta'
          ? `\n        <a className="action-link" href="#collection">Find your piece <span aria-hidden="true">→</span></a>`
          : ''
    const eyebrow = JSON.stringify(section.kind === 'hero' ? 'A quieter kind of form' : section.label)

    return `      <section id="${tag}" className="site-section site-section--${tag}${variantClass}" style={${style}}>
        <p className="section-label">{${eyebrow}}</p>
        <${headingTag}>{${title}}</${headingTag}>
        <p className="section-copy">{${body}}</p>${extra}
      </section>`
  }
  const blocks = sections.filter(section => section.visible).map(renderSection)

  const generatedCssImport = ['import', "'./page.css'"].join(' ')

  return `import React from 'react'
${generatedCssImport}

export default function SiteHomePage() {
  return (
    <main className="studio-page">
${blocks.join('\n')}
    </main>
  )
}`
}

function makeCss(): string {
  return `.studio-page {
  color: #242621;
  font-family: "Segoe UI Variable", "Avenir Next", "Trebuchet MS", sans-serif;
  margin: 0 auto;
  max-width: 1120px;
}

.site-nav {
  align-items: center;
  display: flex;
  justify-content: space-between;
  padding: 24px clamp(20px, 5vw, 64px);
}

.site-nav nav {
  display: flex;
  gap: 28px;
}

.site-nav a,
.action-link {
  color: inherit;
  text-decoration: none;
}

.site-logo {
  font-size: var(--heading-size, 22px);
  font-weight: 700;
  letter-spacing: -0.06em;
}

.site-section {
  padding: clamp(52px, 8vw, 104px) clamp(20px, 8vw, 112px);
}

.site-element {
  padding: var(--section-padding, 0) 8%;
}

.site-element--heading h2 {
  color: #242621;
  font-family: var(--section-heading-font, Georgia, serif);
  font-size: var(--heading-size, 36px);
  font-weight: var(--section-heading-weight, 600);
  letter-spacing: var(--section-heading-letter-spacing, -.055em);
  line-height: var(--section-heading-line-height, 1.04);
  margin: 0;
}

.site-element--text p {
  color: #66675f;
  font-size: var(--heading-size, 16px);
  line-height: 1.65;
  margin: 0;
  max-width: 720px;
}

.site-section--hero {
  min-height: 440px;
  padding-right: 42%;
  position: relative;
}

.site-section h1,
.site-section h2 {
  font-size: var(--heading-size, 52px);
  letter-spacing: -0.055em;
  line-height: 1.04;
  margin: 14px 0;
  max-width: 720px;
}

.section-label {
  color: var(--accent, #2858d8);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.section-copy {
  color: #66675f;
  line-height: 1.7;
  max-width: 480px;
}

.hero-art {
  align-items: center;
  background: #dfe6f3;
  bottom: 8%;
  display: flex;
  justify-content: center;
  overflow: hidden;
  position: absolute;
  right: 6%;
  top: 8%;
  width: 32%;
}

.hero-image {
  height: 100%;
  inset: 0;
  object-fit: cover;
  position: absolute;
  width: 100%;
}

.hero-art::before {
  border: 1px solid #fff9;
  border-radius: 50%;
  content: "";
  height: 170px;
  position: absolute;
  right: -32px;
  top: -54px;
  width: 170px;
}

.hero-art-sun {
  background: #f0c99b;
  border-radius: 50%;
  height: 90px;
  position: absolute;
  right: 22%;
  top: 18%;
  width: 90px;
}

.hero-vase {
  background: linear-gradient(110deg, #8b9db9, #b8c2d2 55%, #798aa6);
  border-radius: 38% 38% 24% 24% / 25% 25% 10% 10%;
  bottom: 20%;
  height: 47%;
  position: absolute;
  width: 38%;
}

.hero-vase::before {
  background: #8293ac;
  border-radius: 35% 35% 0 0;
  content: "";
  height: 14%;
  left: 33%;
  position: absolute;
  top: -10%;
  width: 34%;
}

.hero-vase::after {
  background: #6f809a;
  border-radius: 50%;
  content: "";
  height: 9px;
  left: 0;
  position: absolute;
  right: 0;
  top: -2px;
}

.hero-vase span {
  background: #ffffff24;
  border-radius: 50%;
  height: 57%;
  left: 18%;
  position: absolute;
  top: 22%;
  width: 8%;
}

.hero-art-caption {
  bottom: 12px;
  color: #5d6b82;
  display: flex;
  font-size: 7px;
  justify-content: space-between;
  left: 12px;
  letter-spacing: .1em;
  position: absolute;
  right: 12px;
}

.hero-art-caption span { color: #78869d; }

.collection-grid {
  display: grid;
  gap: 11px;
  grid-template-columns: repeat(3, 1fr);
  margin-top: 26px;
}

.collection-item {
  color: #5c605b;
  display: flex;
  flex-direction: column;
  font-size: 9px;
  gap: 8px;
}

.collection-art {
  align-items: center;
  background: #e9e5db;
  display: flex;
  height: 92px;
  justify-content: center;
  overflow: hidden;
  position: relative;
}

.collection-art::before {
  background: linear-gradient(115deg, #b9a995, #d6c9b8 60%, #ad9c87);
  content: "";
  height: 46px;
  position: absolute;
  width: 42px;
}

.collection-art--1::before { border-radius: 25% 25% 35% 35%; }
.collection-art--1::after { background: #b7a792; border-radius: 50%; content: ""; height: 7px; position: absolute; top: 23px; width: 19px; }
.collection-art--2 { background: #e8ebee; }
.collection-art--2::before { background: linear-gradient(105deg, #778ba9, #a5b2c3 58%, #687b99); border-radius: 30% 30% 16% 16% / 16% 16% 8% 8%; height: 55px; width: 38px; }
.collection-art--3 { background: #edf0e9; }
.collection-art--3::before { background: linear-gradient(115deg, #9aab96, #bdc5b4 60%, #879483); border-radius: 50% 50% 42% 42%; height: 33px; width: 58px; }

.action-link {
  background: var(--section-accent, #2858d8);
  border-radius: 999px;
  color: #fff;
  display: inline-flex;
  gap: 14px;
  margin-top: 20px;
  padding: 13px 20px;
}

.site-section--cta h2,
.site-section--cta .section-copy { margin-left: auto; margin-right: auto; }

.site-component { margin: 0 auto; padding: 48px; }
.site-component--button { padding: var(--section-padding, 0) 8%; text-align: center; }
.site-component--button .section-copy { color: #75766f; font-size: 11px; line-height: var(--section-heading-line-height, 1.75); margin: 14px auto 0; max-width: 340px; }
.site-node-children { display: grid; gap: var(--section-gap, 16px); margin-top: 20px; }
.site-node-children--row { grid-auto-columns: minmax(0, 1fr); grid-auto-flow: column; }
.site-node-children--grid { grid-template-columns: repeat(var(--section-columns, 2), minmax(0, 1fr)); }
.site-component--button.site-variant--secondary .action-link { background: transparent; border: 1px solid var(--section-accent); color: var(--section-accent); }
.site-component--button.site-variant--success .action-link { background: #16835d; }
.site-component--button.site-variant--warning .action-link { background: #d97706; }
.site-component--button.site-variant--danger .action-link { background: #c2414b; }
.site-component--button.site-variant--ghost .action-link { background: transparent; color: var(--section-accent); }
.site-component--card { border: 1px solid #e4e8ef; }
.site-component--image img { display: block; height: auto; max-height: 520px; object-fit: cover; width: 100%; }
.site-component--image figcaption { color: #707784; font-size: 13px; margin-top: 10px; }
.site-component--quote { border-left: 4px solid var(--accent, #2858d8); font-size: var(--heading-size, 30px); }
.site-component--quote cite { color: #767d88; display: block; font-size: 13px; font-style: normal; margin-top: 16px; }
.site-component--list ul { line-height: 1.8; margin: 18px 0 0; padding-left: 22px; }
.site-component--form form { display: grid; gap: 12px; margin-top: 22px; max-width: 440px; }
.site-component--form label { display: grid; font-size: 12px; gap: 7px; }
.site-component--form input { border: 1px solid #dfe4ec; border-radius: 6px; font: inherit; padding: 12px; }
.site-component--form button { background: var(--accent, #2858d8); border: 0; border-radius: 6px; color: white; cursor: pointer; padding: 12px 18px; }
.site-component--video { text-align: center; }
.site-component--video a { color: var(--accent, #2858d8); }
.site-divider { border: 0; border-top: 1px solid #dfe4ec; margin: 0 auto; width: min(100% - 40px, 1120px); }
.image-placeholder { align-items: center; background: #e8ebf1; color: #778191; display: flex; justify-content: center; min-height: 220px; }

@media (max-width: 640px) {
  .site-nav nav { display: none; }
  .site-section--hero { min-height: 360px; padding-right: 43%; }
  .collection-grid { gap: 8px; grid-template-columns: repeat(min(var(--section-columns, 3), 2), minmax(0, 1fr)); }
}`
}

function makeHtml(sections: CanvasSection[]): string {
  const renderSection = (section: CanvasSection): string => {
    const style = escapeHtml(sectionStyleAttribute(section))
    const variantClass = section.variant ? ` site-variant--${escapeHtml(section.variant)}` : ''
    if (section.kind === 'nav') {
      return `<header class="site-nav${variantClass}" style="${style}">
  <a class="site-logo" href="#">${escapeHtml(section.title)}</a>
  <nav aria-label="Main navigation"><a href="#collection">Collection</a><a href="#story">Our story</a></nav>
  <a class="site-link" href="#collection">Explore <span aria-hidden="true">↗</span></a>
</header>`
    }
    if (section.kind === 'divider') return `<hr class="site-divider${variantClass}" style="${style}">`
    if (section.kind === 'heading') {
      return `<section class="site-element site-element--heading${variantClass}" style="${style}"><h2>${escapeHtml(section.title)}</h2></section>`
    }
    if (section.kind === 'text') {
      return `<section class="site-element site-element--text${variantClass}" style="${style}"><p>${escapeHtml(section.title)}</p></section>`
    }
    if (section.kind === 'button') {
      const href = isSafeLinkUrl(section.href ?? '') ? section.href ?? '#' : '#'
      const buttonStyle = escapeHtml(buttonStyleAttribute(section))
      return `<section class="site-component site-component--button${variantClass}" style="${style}"><a class="action-link" style="${buttonStyle}" href="${escapeHtml(href)}">${escapeHtml(section.title)}</a>${section.body ? `<p class="section-copy">${escapeHtml(section.body)}</p>` : ''}</section>`
    }
    if (section.kind === 'image') {
      const image = section.imageUrl && isSafeImageUrl(section.imageUrl)
        ? `<img src="${escapeHtml(section.imageUrl)}" alt="${escapeHtml(section.imageAlt ?? section.title)}">`
        : '<div class="image-placeholder">Choose an image in the editor</div>'
      return `<figure class="site-component site-component--image${variantClass}" style="${style}">${image}${section.body ? `<figcaption>${escapeHtml(section.body)}</figcaption>` : ''}</figure>`
    }
    if (section.kind === 'quote') {
      return `<blockquote class="site-component site-component--quote${variantClass}" style="${style}"><p>${escapeHtml(section.title)}</p><cite>${escapeHtml(section.body)}</cite></blockquote>`
    }
    if (section.kind === 'list') {
      const rows = section.body.split(/\r?\n/).map(row => `<li>${escapeHtml(row)}</li>`).join('')
      return `<section class="site-component site-component--list${variantClass}" style="${style}"><h2>${escapeHtml(section.title)}</h2><ul>${rows}</ul></section>`
    }
    if (section.kind === 'form') {
      return `<section class="site-component site-component--form${variantClass}" style="${style}"><h2>${escapeHtml(section.title)}</h2><p>${escapeHtml(section.body)}</p><form><label>Email address<input type="email" placeholder="you@example.com"></label><button type="button">Send inquiry</button></form></section>`
    }
    if (section.kind === 'video') {
      const videoUrl = isSafeLinkUrl(section.videoUrl ?? '') ? section.videoUrl ?? '#' : '#'
      return `<section class="site-component site-component--video${variantClass}" style="${style}"><h2>${escapeHtml(section.title)}</h2><p>${escapeHtml(section.body)}</p><a href="${escapeHtml(videoUrl)}" rel="noreferrer">Open video ↗</a></section>`
    }
    if (section.kind === 'card' || section.kind === 'container') {
      const children = section.children?.filter(child => child.visible).map(renderSection).join('\n') ?? ''
      const heading = section.title ? `<h2>${escapeHtml(section.title)}</h2>` : ''
      const copy = section.body ? `<p>${escapeHtml(section.body)}</p>` : ''
      return `<section class="site-component site-component--${section.kind}${variantClass}" style="${style}">${heading}${copy}<div class="site-node-children site-node-children--${section.variant ?? 'stack'}">\n${children}\n  </div></section>`
    }
    const id = section.kind === 'gallery' ? 'collection' : section.kind
    const heading = section.kind === 'hero' ? 'h1' : 'h2'
    const image = section.imageUrl && isSafeImageUrl(section.imageUrl)
      ? `<img class="hero-image" src="${escapeHtml(section.imageUrl)}" alt="${escapeHtml(section.imageAlt ?? '')}">`
      : '<div class="hero-art-sun"></div><div class="hero-vase"><span></span></div>'
    const heroAria = section.imageUrl && isSafeImageUrl(section.imageUrl) ? '' : ' aria-hidden="true"'
    const gallery = section.kind === 'gallery'
      ? '<div class="collection-grid"><article class="collection-item">Selected project 01</article><article class="collection-item">Selected project 02</article><article class="collection-item">Selected project 03</article></div>'
      : ''
    const action = section.kind === 'hero' || section.kind === 'cta'
      ? '<a class="action-link" href="#collection">Explore the work <span aria-hidden="true">→</span></a>'
      : ''
    return `<section id="${id}" class="site-section site-section--${section.kind}${variantClass}" style="${style}">
  <p class="section-label">${escapeHtml(section.label)}</p>
  <${heading}>${escapeHtml(section.title)}</${heading}>
  <p class="section-copy">${escapeHtml(section.body)}</p>
  ${section.kind === 'hero' ? `<div class="hero-art"${heroAria}>${image}</div>` : ''}
  ${gallery}
  ${action}
</section>`
  }
  const markup = sections.filter(section => section.visible).map(renderSection)
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Designed with DeCode</title>
  <link rel="stylesheet" href="page.css">
</head>
<body>
  <main class="studio-page">
${markup.join('\n')}
  </main>
</body>
</html>`
}

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
}

function AppShell({
  active,
  title,
  description,
  actions,
  workspaceSelection,
  children,
}: {
  active: string
  title: string
  description: string
  actions?: React.ReactNode
  workspaceSelection?: string
  children: React.ReactNode
}) {
  const { user } = useAuthStore()
  const [workspaces, setWorkspaces] = useState<DecodeWorkspace[]>([])
  const [workspaceError, setWorkspaceError] = useState<string | null>(null)
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState(() => {
    if (typeof window === 'undefined') return 'all'
    return new URLSearchParams(window.location.search).get('workspace')
      ?? window.localStorage.getItem('decode:workspace')
      ?? 'all'
  })
  useEffect(() => {
    if (workspaceSelection) setSelectedWorkspaceId(workspaceSelection)
  }, [workspaceSelection])
  const navigation = [
    { key: 'projects', label: 'Projects', href: '/decode/projects', icon: Home },
    { key: 'templates', label: 'Templates', href: '/decode/templates', icon: LayoutTemplate },
    { key: 'assets', label: 'Assets', href: '/decode/assets', icon: Image },
    { key: 'canvas', label: 'Canvas', href: '/decode/canvas', icon: Grid2X2 },
    { key: 'workspaces', label: 'Workspaces', href: '/decode/workspaces', icon: Users },
    { key: 'activity', label: 'Activity', href: '/decode/activity', icon: Bell },
    { key: 'feedback', label: 'Feedback', href: '/decode/feedback', icon: BookOpen },
    { key: 'settings', label: 'Settings', href: '/decode/settings', icon: Settings },
  ]

  useEffect(() => {
    let active = true
    loadDecodeWorkspaces()
      .then(rows => {
        if (!active) return
        setWorkspaces(rows)
        const selected = selectedWorkspaceId
        if (selected && /^\d+$/.test(selected) && !rows.some(workspace => String(workspace.id) === selected)) {
          setSelectedWorkspaceId('all')
          window.localStorage.setItem('decode:workspace', 'all')
        }
      })
      .catch(cause => {
        if (active) setWorkspaceError(cause instanceof Error ? cause.message : 'Workspaces could not be loaded.')
      })
    return () => { active = false }
  }, [])

  const changeWorkspace = (value: string) => {
    setSelectedWorkspaceId(value)
    window.localStorage.setItem('decode:workspace', value)
    const query = value === 'all' ? '' : `?workspace=${encodeURIComponent(value)}`
    window.location.assign(`/decode/projects${query}`)
  }

  return (
    <div className="dc-shell">
      <aside className="dc-sidebar">
        <Link className="dc-brand" href="/decode/projects">
          <img src="/tatemonos/decode/assets/images/decode-mark.svg" alt="" />
          <span>DeCode</span>
        </Link>
        <label className="dc-workspace-label">
          <span className="dc-workspace-dot" aria-hidden="true" />
          <select
            className="dc-workspace-select"
            aria-label="Select workspace"
            value={selectedWorkspaceId}
            onChange={event => changeWorkspace(event.target.value)}
          >
            <option value="all">All projects</option>
            <option value="personal">Personal workspace</option>
            {workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
          </select>
          <ChevronDown size={14} aria-hidden="true" />
        </label>
        {workspaceError && <p className="dc-sidebar-error" role="alert">{workspaceError}</p>}
        <nav className="dc-nav" aria-label="Main navigation">
          <p className="dc-nav-caption">Workspace</p>
          {navigation.map(item => {
            const Icon = item.icon
            return (
              <Link
                className={`dc-nav-link${active === item.key ? ' is-active' : ''}`}
                href={item.href}
                key={item.key}
                aria-current={active === item.key ? 'page' : undefined}
              >
                <Icon size={17} strokeWidth={1.8} />
                <span>{item.label}</span>
                {item.key === 'projects' && <span className="dc-nav-count">⌘</span>}
              </Link>
            )
          })}
        </nav>
        <div className="dc-sidebar-bottom">
          <div className="dc-help-card">
            <div className="dc-help-icon"><BookOpen size={16} /></div>
            <strong>Need a hand?</strong>
            <span>Send feedback or browse the guide.</span>
            <Link href="/decode/feedback">Get help <ArrowRight size={13} /></Link>
          </div>
          <Link className="dc-account" href="/decode/profile">
            <span className="dc-avatar">{(user?.name ?? 'D').slice(0, 1).toUpperCase()}</span>
            <span className="dc-account-copy"><strong>{user?.name ?? 'Your account'}</strong><small>{user?.email ?? 'Profile and preferences'}</small></span>
            <MoreHorizontal size={17} />
          </Link>
        </div>
      </aside>
      <div className="dc-main">
        <header className="dc-topbar">
          <div className="dc-breadcrumb"><span>DeCode</span><ChevronRight size={13} /><strong>{title}</strong></div>
          <div className="dc-topbar-right">
            <span className="dc-status"><span /> Your work is private</span>
            <Link className="dc-topbar-icon" href="/decode/profile" aria-label="Account settings"><Settings size={17} /></Link>
          </div>
        </header>
        <main className="dc-content">
          <div className="dc-page-heading">
            <div><p className="dc-kicker">DESIGN TO CODE</p><h1>{title}</h1><p>{description}</p></div>
            {actions && <div className="dc-heading-actions">{actions}</div>}
          </div>
          {children}
        </main>
      </div>
    </div>
  )
}

function ProjectCard({
  project,
  onDelete,
  onOpen,
  onDuplicate,
  onToggleShare,
  onExport,
}: {
  project: DecodeProject
  onDelete: (project: DecodeProject) => void
  onOpen: (project: DecodeProject) => void
  onDuplicate: (project: DecodeProject) => void
  onToggleShare: (project: DecodeProject) => void
  onExport: (project: DecodeProject) => void
}) {
  const { user } = useAuthStore()
  const canDelete = project.user_id === user?.id
  const canEdit = project.can_edit !== false
  let pageCount = 0
  try {
    const parsed: unknown = JSON.parse(project.data)
    if (isRecord(parsed) && Array.isArray(parsed.pages)) pageCount = parsed.pages.length
  } catch {
    pageCount = 0
  }
  return (
    <article className="dc-project-card">
      <button className="dc-project-open" type="button" onClick={() => onOpen(project)} aria-label={`Open ${project.name}`}>
        <div className="dc-project-cover">
          <div className="dc-cover-window">
            <div className="dc-cover-nav"><span /> <i /><i /><i /></div>
            <div className="dc-cover-hero"><div><b /> <b /> <small /></div><span /></div>
            <div className="dc-cover-cards"><i /><i /><i /></div>
          </div>
        </div>
        <div className="dc-project-card-info">
          <div><h2>{project.name}</h2><p>{project.workspace_id === null ? 'Personal' : project.workspace || 'Workspace'} · {pageCount} {pageCount === 1 ? 'page' : 'pages'}</p></div>
          <span className={`dc-project-visibility${project.is_public ? ' is-public' : ''}`}>
            {project.is_public ? <Globe2 size={13} /> : <ShieldCheck size={13} />}
            {project.is_public ? 'Public' : 'Private'}
          </span>
        </div>
      </button>
      <div className="dc-project-card-foot">
        <span>Edited {formatDate(project.updated_at)}</span>
        <div className="dc-project-actions">
          <button type="button" className="dc-icon-action" disabled={!canEdit} onClick={() => onDuplicate(project)} aria-label={`Duplicate ${project.name}`} title="Duplicate"><Copy size={14} /></button>
          <button type="button" className="dc-icon-action" disabled={!canEdit} onClick={() => onToggleShare(project)} aria-label={`${project.is_public ? 'Make private' : 'Share'} ${project.name}`} title={project.is_public ? 'Make private' : 'Share'}><Share2 size={14} /></button>
          <button type="button" className="dc-icon-action" onClick={() => onExport(project)} aria-label={`Export ${project.name}`} title="Export"><Download size={14} /></button>
        {canDelete && <button type="button" className="dc-icon-action" onClick={() => onDelete(project)} aria-label={`Delete ${project.name}`}><Trash2 size={15} /></button>}
        </div>
      </div>
    </article>
  )
}

function TemplateCard({
  template,
  onUse,
}: {
  template: TemplateDefinition
  onUse: (template: TemplateDefinition) => void
}) {
  return (
    <article className="dc-template-card">
      <img src={template.image} alt="" className="dc-template-cover" />
      <div className="dc-template-copy"><h2>{template.name}</h2><p>{template.description}</p></div>
      <button type="button" className="dc-secondary-button" onClick={() => onUse(template)}>Use this template <ArrowRight size={14} /></button>
    </article>
  )
}

function getPreferredWorkspaceId(): number | null {
  if (typeof window === 'undefined') return null
  const value = window.localStorage.getItem('decode:workspace')
  if (!value || value === 'all' || value === 'personal') return null
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

export async function createDecodeProject(
  template: TemplateDefinition,
  name = template.name,
  workspaceId: number | null = getPreferredWorkspaceId(),
): Promise<DecodeProject> {
  const payload = await decodeApi('/projects', {
    method: 'POST',
    body: JSON.stringify({
      name,
      description: template.description,
      workspace: null,
      workspace_id: workspaceId,
      data: JSON.stringify(createDefaultDocument(template.id)),
      is_public: false,
    }),
  })
  return getProjectFromPayload(payload)
}

function CanvasSectionView({
  section,
  selected,
  onSelect,
  interactive = true,
  viewport = 'desktop',
  selectedId,
  onSelectSection,
  onSectionDragStart,
  onSectionDragOver,
  onSectionDrop,
  canEdit = true,
}: {
  section: CanvasSection
  selected: boolean
  onSelect: () => void
  interactive?: boolean
  viewport?: Viewport
  selectedId?: string
  onSelectSection?: (id: string) => void
  onSectionDragStart?: (event: React.DragEvent<HTMLElement>, section: CanvasSection) => void
  onSectionDragOver?: (event: React.DragEvent<HTMLElement>) => void
  onSectionDrop?: (event: React.DragEvent<HTMLElement>, targetId: string) => void
  canEdit?: boolean
}) {
  const animationClass = section.animation && section.animation !== 'none' ? ` decode-animate-${section.animation}` : ''
  const variantClass = section.variant ? ` decode-variant-${section.variant}` : ''
  const className = `decode-canvas-section decode-canvas-section--${section.kind}${variantClass}${selected ? ' is-selected' : ''}${animationClass}`
  const style = getSectionElementStyle(section, viewport)
  const nestedChildren = section.children?.filter(child =>
    child.visible && !getSectionResponsiveSettings(child, viewport).hidden
  ).map(child => (
    <div
      className="decode-drag-layer decode-nested-layer"
      key={child.id}
      draggable={interactive && canEdit && !child.locked}
      onDragStart={event => onSectionDragStart?.(event, child)}
      onDragOver={onSectionDragOver}
      onDrop={event => onSectionDrop?.(event, child.id)}
    >
      <CanvasSectionView
        section={child}
        selected={child.id === selectedId}
        onSelect={() => onSelectSection?.(child.id)}
        interactive={interactive}
        viewport={viewport}
        selectedId={selectedId}
        onSelectSection={onSelectSection}
        onSectionDragStart={onSectionDragStart}
        onSectionDragOver={onSectionDragOver}
        onSectionDrop={onSectionDrop}
        canEdit={canEdit}
      />
    </div>
  ))

  if (section.kind === 'nav') {
    return (
      <header className={className} style={style}>
        <div className="preview-nav">
          <strong>{section.title}</strong>
          <nav aria-label="Preview navigation"><span>Collection</span><span>Our story</span></nav>
          <span className="preview-nav-action">Explore <ArrowRight size={13} /></span>
        </div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </header>
    )
  }

  if (section.kind === 'divider') {
    return (
      <div className={className} style={style}>
        <hr className="decode-divider-line" />
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </div>
    )
  }
  if (section.kind === 'heading') {
    return (
      <section className={className} style={style}>
        <div className="preview-content preview-content--element">
          <h2 className="preview-element-heading">{section.title}</h2>
        </div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </section>
    )
  }
  if (section.kind === 'text') {
    return (
      <section className={className} style={style}>
        <div className="preview-content preview-content--element">
          <p className="preview-element-text">{section.title}</p>
        </div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </section>
    )
  }
  if (section.kind === 'button') {
    const href = isSafeLinkUrl(section.href ?? '') ? section.href ?? '#' : '#'
    return (
      <section className={className} style={style}>
        <div className="preview-content preview-content--component">
          <a className="preview-action" href={href} style={getButtonElementStyle(section, viewport)}>{section.title}</a>
          {section.body && <p className="preview-copy">{section.body}</p>}
        </div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </section>
    )
  }
  if (section.kind === 'image') {
    return (
      <section className={className} style={style}>
        <div className="preview-content preview-content--component">
          {section.imageUrl && isSafeImageUrl(section.imageUrl)
            ? <img className="decode-content-image" src={section.imageUrl} alt={section.imageAlt ?? section.title} />
            : <div className="decode-image-placeholder"><Image size={20} /><span>Choose an image in the inspector</span></div>}
          {section.body && <p className="preview-copy">{section.body}</p>}
        </div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </section>
    )
  }
  if (section.kind === 'quote') {
    return (
      <section className={className} style={style}>
        <div className="preview-content preview-content--component"><blockquote>{section.title}<cite>{section.body}</cite></blockquote></div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </section>
    )
  }
  if (section.kind === 'list') {
    return (
      <section className={className} style={style}>
        <div className="preview-content preview-content--component preview-content--list">
          <h2>{section.title}</h2><ul>{section.body.split(/\r?\n/).filter(Boolean).map((item, index) => <li key={`${section.id}-item-${index}`}>{item}</li>)}</ul>
        </div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </section>
    )
  }
  if (section.kind === 'form') {
    return (
      <section className={className} style={style}>
        <div className="preview-content preview-content--component">
          <h2>{section.title}</h2><p className="preview-copy">{section.body}</p>
          <form className="decode-preview-form" onSubmit={event => event.preventDefault()}><label>Email address<input type="email" placeholder="you@example.com" /></label><button type="button">Send inquiry</button></form>
        </div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </section>
    )
  }
  if (section.kind === 'video') {
    const videoUrl = isSafeLinkUrl(section.videoUrl ?? '') ? section.videoUrl ?? '#' : '#'
    return (
      <section className={className} style={style}>
        <div className="preview-content preview-content--component"><h2>{section.title}</h2><p className="preview-copy">{section.body}</p><a className="decode-video-link" href={videoUrl} target="_blank" rel="noreferrer">Open video <ExternalLink size={12} /></a></div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </section>
    )
  }
  if (section.kind === 'card' || section.kind === 'container') {
    return (
      <section className={className} style={style}>
        <div className={`preview-content preview-content--component preview-content--${section.kind}`}>
          {section.title && <h2>{section.title}</h2>}
          {section.body && <p className="preview-copy">{section.body}</p>}
          {nestedChildren?.length ? <div className={`decode-node-children decode-node-children--${section.variant ?? 'stack'}`}>{nestedChildren}</div> : interactive ? <div className="decode-node-empty">Add elements to this group.</div> : null}
        </div>
        {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
      </section>
    )
  }

  return (
    <section className={className} style={style}>
      <div className={`preview-content preview-content--${section.kind}`}>
        <p className="preview-eyebrow">{section.label === 'Hero section' ? 'A quieter kind of form' : section.label}</p>
        <h2>{section.title}</h2>
        <p className="preview-copy">{section.body}</p>
        {section.kind === 'hero' && (
          <span className="preview-action">Explore the collection <ArrowRight size={14} /></span>
        )}
        {section.kind === 'hero' && (
          <div className="hero-art" aria-hidden={section.imageUrl && isSafeImageUrl(section.imageUrl) ? undefined : true}>
            {section.imageUrl && isSafeImageUrl(section.imageUrl)
              ? <img className="hero-image" src={section.imageUrl} alt={section.imageAlt ?? ''} />
              : <><div className="hero-art-sun" /><div className="hero-vase"><span /></div><div className="hero-art-caption">FORM 04 <span>STONEWARE / 2025</span></div></>}
          </div>
        )}
        {section.kind === 'gallery' && (
          <div className="preview-products">
            {['Mizu cup', 'Asa vase', 'Nagi bowl'].map((name, index) => (
              <div className="preview-product" key={name}>
                <div className={`product-shape product-shape--${index + 1}`} aria-hidden="true"><span /></div>
                <span>{name}</span>
              </div>
            ))}
          </div>
        )}
        {section.kind === 'cta' && <span className="preview-action">Find your piece <ArrowRight size={14} /></span>}
      </div>
      {interactive && <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />}
    </section>
  )
}

export const DecodeAuthFrame = ({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string
  title: string
  description: string
  children: React.ReactNode
}) => (
  <main className="decode-auth">
    <header className="decode-auth-header">
      <Link className="decode-auth-brand" href="/decode">
        <img src="/tatemonos/decode/assets/images/decode-mark.svg" alt="" />
        <span>DeCode</span>
      </Link>
      <Link className="decode-auth-back" href="/decode">Back to DeCode</Link>
    </header>
    <div className="decode-auth-layout">
      <section className="decode-auth-main">
        <div className="decode-auth-form">
          <p className="decode-auth-eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          <p className="decode-auth-description">{description}</p>
          {children}
        </div>
      </section>
      <aside className="decode-auth-art" aria-label="DeCode page and code preview">
        <img src="/tatemonos/decode/assets/images/landing-canvas.svg" alt="A page layout preview inside the DeCode editor" />
        <div className="decode-auth-art-caption">
          <span>DESIGN VIEW</span>
          <span>HTML · CSS · REACT</span>
        </div>
        <p>Keep the design. Take the code.</p>
      </aside>
    </div>
  </main>
)

/* @arkzen:web:components:shared:end */

/* @arkzen:web:style */
.decode-auth { background: #fff; color: #202838; font-family: "Segoe UI Variable", "Avenir Next", "Trebuchet MS", sans-serif; min-height: 100vh; }
.decode-auth-header { align-items: center; display: flex; height: 70px; justify-content: space-between; margin: 0 auto; max-width: 1440px; padding: 0 clamp(20px, 5vw, 72px); }
.decode-auth-brand { align-items: center; color: #202838; display: inline-flex; font-size: 16px; font-weight: 700; gap: 9px; text-decoration: none; }
.decode-auth-brand img { height: 30px; width: 30px; }
.decode-auth-back { color: #5e6a7c; font-size: 13px; text-decoration: none; }
.decode-auth-back:hover { color: #244eb8; text-decoration: underline; }
.decode-auth-layout { display: grid; grid-template-columns: minmax(420px, 1fr) minmax(380px, .92fr); min-height: calc(100vh - 70px); }
.decode-auth-main { align-items: center; display: flex; justify-content: center; padding: 42px clamp(24px, 8vw, 112px) 68px; }
.decode-auth-form { max-width: 430px; width: 100%; }
.decode-auth-eyebrow { color: #3159c7; font-size: 12px; font-weight: 700; letter-spacing: .08em; margin: 0 0 12px; text-transform: uppercase; }
.decode-auth-form h1 { color: #202838; font-family: Georgia, "Times New Roman", serif; font-size: clamp(32px, 4vw, 44px); font-weight: 400; letter-spacing: -.035em; line-height: 1.12; margin: 0; }
.decode-auth-description { color: #596576; font-size: 16px; line-height: 1.6; margin: 12px 0 30px; max-width: 40ch; }
.decode-auth-fields { display: grid; gap: 18px; }
.decode-auth-field { color: #354052; display: grid; font-size: 14px; font-weight: 600; gap: 7px; }
.decode-auth-field input { background: #fff; border: 1px solid #aeb8c9; border-radius: 4px; color: #202838; font-size: 16px; height: 48px; padding: 0 12px; width: 100%; }
.decode-auth-field input::placeholder { color: #687588; }
.decode-auth-field input:focus-visible { border-color: #2858d8; outline: 3px solid #2858d833; outline-offset: 1px; }
.decode-auth-error { background: #fff5f4; border-left: 3px solid #a63e48; color: #812c36; font-size: 14px; line-height: 1.5; margin: 20px 0 0; padding: 12px 14px; }
.decode-auth-submit { background: #2858d8; border: 1px solid #2858d8; border-radius: 4px; color: #fff; cursor: pointer; font-size: 16px; font-weight: 650; min-height: 48px; margin-top: 23px; padding: 0 18px; width: 100%; }
.decode-auth-submit:hover { background: #1d43ab; }
.decode-auth-submit:focus-visible, .decode-auth-switch a:focus-visible { outline: 3px solid #2858d855; outline-offset: 3px; }
.decode-auth-submit:disabled { cursor: progress; opacity: .7; }
.decode-auth-switch { color: #596576; font-size: 14px; line-height: 1.6; margin: 20px 0 0; }
.decode-auth-switch a { color: #244eb8; font-weight: 650; text-underline-offset: 3px; }
.decode-auth-art { align-content: center; background: #e8eefb; display: flex; flex-direction: column; justify-content: center; min-height: 520px; padding: clamp(34px, 5vw, 72px); }
.decode-auth-art img { display: block; height: auto; margin: 0 auto; max-width: 660px; width: 100%; }
.decode-auth-art-caption { border-top: 1px solid #b8c5e1; color: #435b90; display: flex; font-size: 11px; font-weight: 650; justify-content: space-between; margin: 28px auto 0; max-width: 660px; padding-top: 10px; width: 100%; }
.decode-auth-art > p { color: #263d75; font-family: Georgia, "Times New Roman", serif; font-size: clamp(24px, 3vw, 34px); line-height: 1.2; margin: 15px auto 0; max-width: 660px; width: 100%; }
.dc-shell { background: #f6f7fa; color: #202838; display: flex; font-family: "Segoe UI Variable", "Avenir Next", "Trebuchet MS", sans-serif; min-height: 100vh; }
.dc-sidebar { background: #fff; border-right: 1px solid #e7eaf0; display: flex; flex: 0 0 244px; flex-direction: column; min-height: 100vh; padding: 22px 14px 14px; }
.dc-brand { align-items: center; color: #202838; display: flex; font-size: 15px; font-weight: 750; gap: 10px; padding: 0 10px; text-decoration: none; }
.dc-brand img { height: 30px; width: 30px; }
.dc-workspace-label { align-items: center; background: #f7f8fa; border: 1px solid #eaedf2; border-radius: 7px; color: #5b6574; display: flex; font-size: 11px; gap: 8px; margin: 28px 2px 22px; min-height: 38px; padding: 0 10px; }
.dc-workspace-label svg { margin-left: auto; }
.dc-workspace-select { appearance: none; background: transparent; border: 0; color: inherit; flex: 1; font: inherit; min-width: 0; outline: none; }
.dc-workspace-select:focus-visible { outline: 2px solid #2858d8; outline-offset: 3px; }
.dc-sidebar-error { color: #a43838; font-size: 10px; line-height: 1.4; margin: -14px 4px 14px; }
.dc-workspace-dot { background: #6684dc; border-radius: 50%; height: 8px; width: 8px; }
.dc-nav { display: grid; gap: 4px; }
.dc-nav-caption, .dc-kicker { color: #929aa7; font-size: 9px; font-weight: 700; letter-spacing: .12em; margin: 0 9px 7px; text-transform: uppercase; }
.dc-nav-link { align-items: center; border-radius: 7px; color: #687281; display: flex; font-size: 11px; gap: 10px; min-height: 37px; padding: 0 10px; text-decoration: none; }
.dc-nav-link:hover { background: #f6f8fc; color: #3159c7; }
.dc-nav-link.is-active { background: #edf2ff; color: #2858d8; font-weight: 650; }
.dc-nav-count { color: #9aa2af; font-size: 10px; margin-left: auto; }
.dc-sidebar-bottom { margin-top: auto; }
.dc-help-card { background: #f6f8fd; border: 1px solid #e8edf8; border-radius: 9px; display: grid; gap: 7px; margin: 0 2px 16px; padding: 13px; }
.dc-help-card strong { color: #394354; font-size: 11px; }
.dc-help-card > span { color: #7c8695; font-size: 10px; line-height: 1.5; }
.dc-help-card a { align-items: center; color: #3159c7; display: flex; font-size: 10px; gap: 4px; text-decoration: none; }
.dc-help-icon { color: #5272ce; }
.dc-account { align-items: center; border-top: 1px solid #edf0f4; color: #5d6776; display: flex; gap: 9px; padding: 15px 3px 0; text-decoration: none; }
.dc-avatar { align-items: center; background: #e8edfb; border-radius: 50%; color: #3956a7; display: flex; font-size: 11px; height: 30px; justify-content: center; width: 30px; }
.dc-account-copy { display: grid; flex: 1; min-width: 0; }
.dc-account-copy strong { font-size: 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dc-account-copy small { color: #959daa; font-size: 9px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dc-main { display: flex; flex: 1; flex-direction: column; min-width: 0; }
.dc-topbar { align-items: center; background: #fff; border-bottom: 1px solid #e7eaf0; display: flex; flex: 0 0 57px; justify-content: space-between; padding: 0 34px; }
.dc-breadcrumb { align-items: center; color: #8d96a3; display: flex; font-size: 10px; gap: 8px; }
.dc-breadcrumb strong { color: #485363; font-weight: 600; }
.dc-topbar-right { align-items: center; display: flex; gap: 18px; }
.dc-status { align-items: center; color: #7b8795; display: flex; font-size: 10px; gap: 6px; }
.dc-status span { background: #65a67b; border-radius: 50%; height: 6px; width: 6px; }
.dc-topbar-icon { color: #798391; }
.dc-content { margin: 0 auto; max-width: 1280px; padding: 38px clamp(20px, 4vw, 58px) 60px; width: 100%; }
.dc-page-heading { align-items: flex-end; display: flex; gap: 20px; justify-content: space-between; margin-bottom: 28px; }
.dc-page-heading h1 { color: #202838; font-size: clamp(24px, 3vw, 34px); letter-spacing: -.045em; margin: 8px 0; }
.dc-page-heading p:not(.dc-kicker) { color: #7b8492; font-size: 12px; line-height: 1.6; margin: 0; max-width: 560px; }
.dc-kicker { color: #4465c4; margin: 0; }
.dc-heading-actions { align-items: center; display: flex; gap: 9px; }
.dc-primary-button, .dc-secondary-button { align-items: center; border-radius: 7px; cursor: pointer; display: inline-flex; font-size: 11px; font-weight: 650; gap: 7px; justify-content: center; min-height: 37px; padding: 0 13px; text-decoration: none; }
.dc-primary-button { background: #2858d8; border: 1px solid #2858d8; color: #fff; }
.dc-primary-button:hover { background: #1d43ab; }
.dc-secondary-button { background: #fff; border: 1px solid #e2e6ee; color: #536071; }
.dc-secondary-button:hover { border-color: #b8c8f5; color: #2858d8; }
.dc-danger-button { background: #fff; border: 1px solid #eccaca; border-radius: 7px; color: #a43838; cursor: pointer; font: inherit; font-size: 11px; font-weight: 650; min-height: 37px; padding: 0 13px; }
.dc-danger-button:hover { background: #fff7f7; border-color: #d99a9a; }
.dc-danger-button:disabled, .dc-primary-button:disabled { cursor: not-allowed; opacity: .6; }
.dc-workspace-columns { display: grid; gap: 18px; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 18px 0; }
.dc-workspace-overview { align-items: stretch; grid-template-columns: minmax(0, 1.05fr) minmax(0, .95fr); margin: 4px 0 34px; }
.dc-workspace-overview .dc-form-panel { border-radius: 8px; gap: 18px; padding: 24px; }
.dc-workspace-create-card { border-top: 3px solid #2858d8; }
.dc-workspace-card-heading { align-items: flex-start; display: flex; gap: 14px; }
.dc-workspace-card-icon { align-items: center; background: #edf2ff; border: 1px solid #dfe7fb; color: #2858d8; display: flex; flex: 0 0 42px; height: 42px; justify-content: center; }
.dc-workspace-card-heading > div { min-width: 0; }
.dc-workspace-card-heading h2 { color: #202838; font-size: 17px; letter-spacing: -.025em; margin: 0; }
.dc-workspace-card-heading p:last-child { color: #707b8b; font-size: 12px; line-height: 1.5; margin: 5px 0 0; }
.dc-workspace-create-card label, .dc-workspace-scope-card label { color: #475264; display: grid; font-size: 12px; font-weight: 600; gap: 7px; }
.dc-workspace-overview .dc-workspace-create-card textarea { min-height: 82px; resize: vertical; }
.dc-workspace-scope-card { align-content: start; }
.dc-workspace-scope-card select { min-height: 42px; }
.dc-workspace-scope-stats { border-bottom: 1px solid #e8ebf1; border-top: 1px solid #e8ebf1; display: grid; grid-template-columns: 1fr 1fr; padding: 13px 0; }
.dc-workspace-scope-stats > div { display: grid; gap: 3px; padding: 0 12px; }
.dc-workspace-scope-stats > div:first-child { border-right: 1px solid #e8ebf1; padding-left: 0; }
.dc-workspace-scope-stats strong { color: #28354b; font-size: 21px; font-variant-numeric: tabular-nums; line-height: 1; }
.dc-workspace-scope-stats span { color: #7a8492; font-size: 11px; }
.dc-workspace-scope-note { border-left: 2px solid #8da7e8; color: #687486; font-size: 11px; line-height: 1.55; margin: 0; padding: 2px 0 2px 11px; }
.dc-workspace-columns > section { min-width: 0; }
.dc-workspace-columns .dc-form-panel { max-width: none; }
.dc-workspace-columns h2 { color: #394353; font-size: 13px; margin: 0; }
.dc-workspace-actions, .dc-member-actions { align-items: center; display: flex; flex-wrap: wrap; gap: 9px; }
.dc-member-role { background: #fff; border: 1px solid #dfe4ec; border-radius: 6px; color: #536071; font: inherit; font-size: 10px; min-height: 32px; max-width: 160px; padding: 6px 8px; }
.dc-member-role:focus-visible { border-color: #5272ce; outline: 3px solid #2858d822; }
.dc-form-panel input[type="color"] { min-height: 38px; padding: 3px; width: 66px; }
.dc-success-message { background: #edf8f1; border: 1px solid #d6ebdd; border-radius: 7px; color: #287044; font-size: 11px; margin: 0 0 14px; padding: 10px 12px; }
.dc-canvas-toolbar { align-items: end; display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; margin: 18px 0 12px; }
.dc-canvas-toolbar > label { color: #475264; display: grid; flex: 0 0 220px; font-size: 10px; font-weight: 650; gap: 6px; }
.dc-canvas-toolbar select { background: #fff; border: 1px solid #dfe4ec; border-radius: 6px; color: #303b4b; font: inherit; font-size: 11px; min-height: 36px; padding: 8px; }
.dc-canvas-actions { align-items: center; display: flex; flex: 1; flex-wrap: wrap; gap: 7px; justify-content: flex-end; }
.dc-board-layout { display: grid; gap: 14px; grid-template-columns: minmax(0, 1fr) 250px; min-height: 660px; }
.dc-board-viewport { background: #f9fafc; border: 1px solid #e3e7ed; border-radius: 9px; min-height: 660px; overflow: auto; }
.dc-board-surface { background-color: #f9fafc; background-image: radial-gradient(#cfd6e2 1px, transparent 1px); background-size: 22px 22px; height: 1100px; min-height: 100%; min-width: 1500px; position: relative; width: 1800px; }
.dc-board-item { background: var(--board-item-color, #fff); border: 1px solid #dfe4ec; border-radius: 9px; box-shadow: 0 4px 18px #29375012; display: grid; gap: 8px; padding: 10px; position: absolute; width: 250px; }
.dc-board-item--frame { border-style: dashed; min-height: 180px; width: 350px; }
.dc-board-item--project { min-height: 170px; width: 285px; }
.dc-board-item-header { align-items: center; display: flex; gap: 5px; }
.dc-board-item-header[draggable="true"] { cursor: grab; }
.dc-board-item-header input { background: transparent; border: 0; color: #394353; flex: 1; font-size: 11px; font-weight: 700; min-width: 0; outline: none; }
.dc-board-item textarea { background: #ffffffb8; border: 1px solid #e7eaf0; border-radius: 5px; color: #596575; font: inherit; font-size: 10px; line-height: 1.5; min-height: 67px; padding: 7px; resize: vertical; }
.dc-board-item textarea:disabled { background: transparent; border-color: transparent; }
.dc-board-open-link { align-items: center; color: #2858d8; display: inline-flex; font-size: 10px; gap: 5px; text-decoration: none; }
.dc-board-assignee { color: #7d8794; display: grid; font-size: 9px; gap: 4px; }
.dc-board-assignee select { background: #fff; border: 1px solid #e2e6ed; border-radius: 5px; font: inherit; font-size: 9px; min-height: 27px; padding: 4px 6px; }
.dc-board-empty { align-items: center; color: #8490a0; display: flex; flex-direction: column; font-size: 10px; gap: 8px; left: 50%; position: absolute; text-align: center; top: 50%; transform: translate(-50%, -50%); }
.dc-board-empty strong { color: #556171; font-size: 12px; }
.dc-board-discussion { background: #fff; border: 1px solid #e3e7ed; border-radius: 9px; display: flex; flex-direction: column; max-height: 660px; min-width: 0; padding: 14px; }
.dc-board-discussion h2 { color: #394353; font-size: 13px; margin: 0; }
.dc-board-discussion > div:first-child p { color: #8993a0; font-size: 10px; margin: 4px 0 12px; }
.dc-comment-form { display: grid; gap: 8px; }
.dc-comment-form textarea { border: 1px solid #dfe4ec; border-radius: 6px; font: inherit; font-size: 10px; min-height: 72px; padding: 8px; resize: vertical; }
.dc-board-comments { flex: 1; margin-top: 12px; min-height: 0; overflow: auto; }
.dc-board-comment { border-bottom: 1px solid #edf0f4; padding: 10px 0; }
.dc-board-comment strong { color: #465161; font-size: 10px; }
.dc-board-comment time { color: #939ca8; display: block; font-size: 9px; margin-top: 3px; }
.dc-board-comment p { color: #647080; font-size: 10px; line-height: 1.5; margin: 6px 0 0; overflow-wrap: anywhere; }
.dc-section-heading { align-items: center; display: flex; justify-content: space-between; margin: 30px 0 14px; }
.dc-section-heading h2 { color: #394353; font-size: 13px; margin: 0; }
.dc-section-heading p { color: #939ba7; font-size: 10px; margin: 4px 0 0; }
.dc-project-grid, .dc-template-grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); }
.dc-project-card, .dc-template-card { background: #fff; border: 1px solid #e7eaf0; border-radius: 10px; overflow: hidden; }
.dc-project-card:hover, .dc-template-card:hover { border-color: #cbd6f2; box-shadow: 0 8px 24px #2637520b; }
.dc-project-open { background: transparent; border: 0; cursor: pointer; padding: 0; text-align: left; width: 100%; }
.dc-project-cover { align-items: center; background: #e8eefb; display: flex; height: 148px; justify-content: center; overflow: hidden; }
.dc-project-cover img { height: 100%; object-fit: cover; width: 100%; }
.dc-project-cover-placeholder { color: #5674c7; font-size: 30px; font-weight: 750; letter-spacing: -.08em; }
.dc-cover-window { background: #fff; border: 1px solid #e6eaf1; box-shadow: 0 7px 18px #3d4d7020; height: 116px; overflow: hidden; padding: 8px; transform: rotate(-2deg); width: 190px; }
.dc-cover-nav { align-items: center; display: flex; gap: 7px; height: 12px; }
.dc-cover-nav span { background: #4f70d0; border-radius: 2px; height: 6px; margin-right: auto; width: 19px; }
.dc-cover-nav i { background: #d7dce5; border-radius: 2px; height: 3px; width: 16px; }
.dc-cover-hero { background: #edf2ff; display: flex; height: 58px; justify-content: space-between; margin-top: 5px; padding: 8px; }
.dc-cover-hero div { display: grid; gap: 4px; padding-top: 3px; }
.dc-cover-hero b { background: #536cae; height: 4px; width: 48px; }
.dc-cover-hero b + b { width: 34px; }
.dc-cover-hero small { background: #adc0f2; height: 4px; margin-top: 3px; width: 24px; }
.dc-cover-hero > span { background: #9cacc9; border-radius: 28% 28% 38% 38%; height: 43px; width: 34px; }
.dc-cover-cards { display: flex; gap: 5px; margin-top: 6px; }
.dc-cover-cards i { background: #e6e9ef; height: 17px; flex: 1; }
.dc-cover-cards i:nth-child(2) { background: #e7edf8; }
.dc-project-card-info { align-items: center; display: flex; justify-content: space-between; padding: 14px 14px 10px; }
.dc-project-card-info h2 { color: #303b4b; font-size: 12px; margin: 0 0 5px; }
.dc-project-card-info p { color: #8b94a1; font-size: 9px; margin: 0; }
.dc-project-visibility { align-items: center; color: #798391; display: flex; font-size: 9px; gap: 4px; }
.dc-project-visibility.is-public { color: #4265c7; }
.dc-project-card-foot { align-items: center; border-top: 1px solid #f0f2f5; color: #929aa6; display: flex; font-size: 9px; justify-content: space-between; padding: 8px 14px; }
.dc-project-actions { align-items: center; display: flex; gap: 2px; }
.dc-project-actions .dc-icon-action { height: 26px; width: 26px; }
.dc-file-import { cursor: pointer; overflow: hidden; position: relative; }
.dc-file-import input { cursor: pointer; display: none; }
.dc-icon-action { background: transparent; border: 0; color: #929aa6; cursor: pointer; padding: 4px; }
.dc-icon-action:hover { color: #a63e48; }
.dc-template-cover { background: #eef2fa; display: block; height: 175px; object-fit: cover; width: 100%; }
.dc-template-copy { padding: 14px 15px 5px; }
.dc-template-copy h2 { color: #303b4b; font-size: 12px; margin: 0 0 7px; }
.dc-template-copy p { color: #818b99; font-size: 10px; line-height: 1.55; margin: 0; min-height: 32px; }
.dc-template-card .dc-secondary-button { margin: 10px 15px 15px; }
.dc-template-wrap { min-width: 0; }
.dc-template-status { color: #5670bd; font-size: 10px; margin: -7px 15px 13px; }
.dc-template-note { align-items: center; border-top: 1px solid #dfe5f1; color: #5570bf; display: flex; gap: 10px; margin-top: 25px; padding: 14px 0; }
.dc-template-note p { color: #687694; font-size: 10px; line-height: 1.5; margin: 0; }
.dc-form-panel { background: #fff; border: 1px solid #e7eaf0; border-radius: 9px; display: grid; gap: 15px; max-width: 720px; padding: 20px; }
.dc-form-panel label { color: #475264; display: grid; font-size: 11px; font-weight: 650; gap: 7px; }
.dc-form-panel input, .dc-form-panel select, .dc-form-panel textarea { background: #fff; border: 1px solid #dfe4ec; border-radius: 6px; color: #303b4b; font: inherit; font-size: 12px; min-height: 38px; padding: 9px 10px; width: 100%; }
.dc-form-panel textarea { min-height: 135px; resize: vertical; }
.dc-form-panel input:focus-visible, .dc-form-panel select:focus-visible, .dc-form-panel textarea:focus-visible { border-color: #5272ce; outline: 3px solid #2858d822; }
.dc-form-hint { color: #818b99; font-size: 10px; line-height: 1.55; margin: -7px 0 0; }
.dc-data-list { background: #fff; border: 1px solid #e7eaf0; border-radius: 9px; margin-top: 18px; overflow: hidden; }
.dc-data-row { align-items: center; border-bottom: 1px solid #edf0f4; display: flex; gap: 14px; justify-content: space-between; padding: 14px 16px; }
.dc-data-row:last-child { border-bottom: 0; }
.dc-data-row-copy { min-width: 0; }
.dc-data-row-copy strong { color: #3a4555; display: block; font-size: 11px; overflow-wrap: anywhere; }
.dc-data-row-copy p { color: #87909d; font-size: 10px; line-height: 1.5; margin: 4px 0 0; }
.dc-muted-label { color: #8992a0; font-size: 10px; }
.dc-asset-preview { background: #f0f3f8; border: 1px solid #e6eaf0; border-radius: 6px; height: 48px; object-fit: cover; width: 64px; }
.dc-workspace-group { margin: 20px 0 0; }
.dc-workspace-group h2 { color: #424d5e; font-size: 12px; margin: 0 0 8px; }
.dc-workspace-group .dc-data-list { margin-top: 0; }
.dc-workspace-project-heading { align-items: end; border-bottom: 1px solid #dfe4ec; display: flex; justify-content: space-between; margin: 32px 0 0; padding-bottom: 12px; }
.dc-workspace-project-heading h2 { color: #283346; font-size: 18px; letter-spacing: -.025em; margin: 0; }
.dc-workspace-project-heading p { color: #7f8997; font-size: 11px; margin: 5px 0 0; }
.dc-workspace-project-browse { align-items: center; color: #536789; display: inline-flex; font-size: 11px; gap: 6px; padding: 8px 0 3px 12px; text-decoration: none; }
.dc-workspace-project-browse:hover { color: #2858d8; }
.dc-workspace-project-list { background: #fff; border: 1px solid #e2e6ee; border-top: 0; }
.dc-workspace-project-row { align-items: center; border-bottom: 1px solid #edf0f4; display: grid; gap: 14px; grid-template-columns: 42px minmax(0, 1fr) auto; padding: 14px 16px; }
.dc-workspace-project-row:last-child { border-bottom: 0; }
.dc-workspace-project-icon { align-items: center; background: #f0f3f8; color: #64799e; display: flex; height: 38px; justify-content: center; width: 38px; }
.dc-workspace-project-row .dc-data-row-copy strong { color: #303b4b; font-size: 13px; }
.dc-workspace-project-row .dc-data-row-copy p { font-size: 11px; }
.dc-workspace-project-actions { align-items: center; display: flex; flex-wrap: wrap; gap: 9px; }
.dc-workspace-project-actions .dc-member-role { max-width: 185px; }
.dc-workspace-project-empty { align-items: center; background: #fff; border: 1px solid #e2e6ee; border-top: 0; color: #718096; display: flex; gap: 14px; padding: 18px; }
.dc-workspace-project-empty > svg { color: #8293af; flex: 0 0 auto; }
.dc-workspace-project-empty > div { flex: 1; min-width: 0; }
.dc-workspace-project-empty strong { color: #364255; font-size: 12px; }
.dc-workspace-project-empty p { color: #7f8997; font-size: 11px; line-height: 1.5; margin: 4px 0 0; }
.dc-timeline { display: grid; gap: 0; margin-top: 12px; }
.dc-timeline-item { border-left: 1px solid #dbe2ef; margin-left: 5px; padding: 0 0 22px 20px; position: relative; }
.dc-timeline-item::before { background: #5373cf; border: 3px solid #f6f7fa; border-radius: 50%; content: ""; height: 8px; left: -7px; position: absolute; top: 2px; width: 8px; }
.dc-timeline-item h2 { color: #3d4859; font-size: 11px; margin: 0 0 5px; }
.dc-timeline-item p { color: #7d8795; font-size: 10px; line-height: 1.5; margin: 0; }
.dc-timeline-item time { color: #a0a7b2; display: block; font-size: 9px; margin-top: 6px; }
.dc-preference-row { align-items: center; display: grid; gap: 16px; grid-template-columns: minmax(0, 1fr) minmax(180px, 250px); }
.dc-profile-panel { align-items: center; display: flex; gap: 14px; }
.dc-profile-panel .dc-avatar { font-size: 16px; height: 48px; width: 48px; }
.dc-profile-panel strong { color: #303b4b; display: block; font-size: 14px; }
.dc-profile-panel p { color: #7b8492; font-size: 11px; margin: 5px 0 0; }
.dc-inline-error { background: #fff2f1; border: 1px solid #f2d5d2; border-radius: 7px; color: #9d4146; font-size: 11px; margin: 0 0 18px; padding: 11px 13px; }
.dc-empty { align-items: center; background: #fff; border: 1px dashed #dfe4ed; border-radius: 10px; color: #818b99; display: flex; flex-direction: column; font-size: 11px; gap: 10px; justify-content: center; min-height: 210px; padding: 24px; text-align: center; }
.dc-empty strong { color: #46505e; font-size: 13px; }
.dc-empty p { line-height: 1.6; margin: 0; max-width: 340px; }
.dc-loading { align-items: center; color: #7d8794; display: flex; font-size: 11px; gap: 8px; min-height: 180px; }
.dc-search { background: #fff; border: 1px solid #e5e9f0; border-radius: 7px; color: #8a929e; font-size: 11px; height: 36px; margin-bottom: 17px; max-width: 320px; padding: 0 11px; width: 100%; }
.dc-project-filters { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 16px; }
.dc-project-filters .dc-search { flex: 1 1 230px; margin: 0; }
.dc-project-filters label { align-items: center; color: #7d8794; display: flex; font-size: 10px; gap: 6px; }
.dc-project-filters select { background: #fff; border: 1px solid #e5e9f0; border-radius: 6px; color: #536071; font: inherit; font-size: 10px; min-height: 34px; padding: 6px 8px; }
.dc-landing { background: #f7f9fc; color: #202838; font-family: "Segoe UI Variable", "Avenir Next", "Trebuchet MS", sans-serif; min-height: 100vh; }
.dc-landing-header { align-items: center; border-bottom: 1px solid #e4e9f1; display: flex; gap: 24px; justify-content: space-between; margin: 0 auto; max-width: 1440px; padding: 16px clamp(22px, 6vw, 88px); }
.dc-landing-header .dc-brand { color: #202838; font-size: 16px; gap: 9px; padding: 0; }
.dc-landing-header .dc-brand img { height: 32px; width: 32px; }
.dc-landing-header nav { display: flex; gap: 30px; margin-left: auto; }
.dc-landing-header nav a { color: #526176; font-size: 14px; text-decoration: none; }
.dc-landing-header nav a:hover, .dc-landing-text-link:hover { color: #2858d8; }
.dc-landing-header .dc-primary-button { font-size: 13px; min-height: 42px; padding: 0 16px; }
.dc-landing a:focus-visible { outline: 2px solid #2858d8; outline-offset: 4px; }
.dc-landing-hero { align-items: end; display: grid; gap: 32px 8vw; grid-template-columns: minmax(0, 1.2fr) minmax(280px, .8fr); margin: 0 auto; max-width: 1440px; padding: 76px clamp(22px, 6vw, 88px) 30px; }
.dc-landing-intro .dc-kicker { color: #3156b5; font-size: 12px; font-weight: 700; letter-spacing: .08em; }
.dc-landing-hero h1 { color: #202838; font-size: clamp(54px, 7.2vw, 92px); letter-spacing: -.07em; line-height: .98; margin: 18px 0 0; max-width: 820px; }
.dc-landing-summary { padding-bottom: 7px; }
.dc-landing-summary > p { color: #526176; font-size: 16px; line-height: 1.7; margin: 0 0 22px; max-width: 430px; }
.dc-landing-summary .dc-heading-actions { align-items: center; flex-wrap: wrap; gap: 18px; }
.dc-landing-summary .dc-primary-button { font-size: 13px; min-height: 44px; padding: 0 16px; }
.dc-landing-text-link { align-items: center; color: #40506a; display: inline-flex; font-size: 14px; font-weight: 650; gap: 6px; text-decoration: none; }
.dc-landing-preview { display: block; grid-column: 1 / -1; justify-self: center; max-width: 1080px; width: 100%; }
.dc-landing-process { border-top: 1px solid #dce3ed; display: grid; gap: 28px; grid-template-columns: minmax(190px, .8fr) repeat(3, minmax(0, 1fr)); margin: 12px auto 0; max-width: 1440px; padding: 25px clamp(22px, 6vw, 88px) 56px; }
.dc-landing-process-heading h2 { color: #202838; font-size: 20px; letter-spacing: -.035em; line-height: 1.25; margin: 9px 0 0; max-width: 230px; }
.dc-landing-process p { color: #526176; font-size: 14px; line-height: 1.6; margin: 0; max-width: 260px; }
.dc-landing-process strong { color: #202838; display: block; font-size: 14px; margin-bottom: 7px; }
.dc-landing-process strong span { color: #3156b5; font-size: 12px; margin-right: 7px; }
@media (max-width: 760px) {
  .decode-auth-header { height: 62px; padding: 0 18px; }
  .decode-auth-layout { display: block; min-height: calc(100vh - 62px); }
  .decode-auth-main { min-height: calc(100vh - 62px); padding: 34px 22px 48px; }
  .decode-auth-art { display: none; }
  .dc-sidebar { flex-basis: 60px; padding: 18px 8px 10px; }
  .dc-brand { justify-content: center; padding: 0; }
  .dc-brand span, .dc-workspace-label span:not(.dc-workspace-dot), .dc-workspace-label svg, .dc-workspace-label select, .dc-nav-caption, .dc-nav-link span, .dc-sidebar-bottom { display: none; }
  .dc-workspace-label { justify-content: center; margin: 22px 0 16px; padding: 0; }
  .dc-nav-link { justify-content: center; padding: 0; }
  .dc-topbar { padding: 0 14px; }
  .dc-topbar-right .dc-status { display: none; }
  .dc-content { padding: 25px 16px 40px; }
  .dc-preference-row { grid-template-columns: 1fr; }
  .dc-workspace-columns { grid-template-columns: 1fr; }
  .dc-workspace-overview { gap: 12px; margin-bottom: 26px; }
  .dc-workspace-overview .dc-form-panel { padding: 19px; }
  .dc-workspace-project-row { align-items: start; grid-template-columns: 38px minmax(0, 1fr); padding: 13px; }
  .dc-workspace-project-icon { height: 34px; width: 34px; }
  .dc-workspace-project-actions { grid-column: 2; }
  .dc-workspace-project-actions .dc-member-role { flex: 1 1 140px; max-width: none; }
  .dc-workspace-project-empty { align-items: flex-start; flex-wrap: wrap; padding: 14px; }
  .dc-workspace-project-empty .dc-secondary-button { margin-left: 32px; }
  .dc-project-filters { align-items: stretch; }
  .dc-project-filters .dc-search { flex-basis: 100%; }
  .dc-canvas-toolbar { align-items: stretch; flex-direction: column; }
  .dc-canvas-toolbar > label { flex-basis: auto; }
  .dc-canvas-actions { justify-content: flex-start; }
  .dc-board-layout { grid-template-columns: minmax(0, 1fr); }
  .dc-board-viewport { min-height: 480px; }
  .dc-board-discussion { max-height: 420px; }
  .dc-data-row { align-items: flex-start; }
  .dc-page-heading { align-items: flex-start; flex-direction: column; }
  .dc-landing-header { gap: 12px; padding: 14px 18px; }
  .dc-landing-header nav { display: none; }
  .dc-landing-header .dc-primary-button { font-size: 12px; min-height: 38px; padding: 0 11px; }
  .dc-landing-hero { gap: 22px; grid-template-columns: 1fr; padding: 54px 20px 24px; }
  .dc-landing-hero h1 { font-size: clamp(46px, 12vw, 68px); }
  .dc-landing-summary > p { font-size: 15px; }
  .dc-landing-preview { grid-column: 1; }
  .dc-landing-process { gap: 20px; grid-template-columns: 1fr; margin-top: 10px; padding: 22px 20px 40px; }
  .dc-landing-process-heading h2 { margin-bottom: 2px; max-width: 320px; }
  .dc-landing-process p { border-top: 1px solid #e4e9f1; max-width: none; padding-top: 13px; }
}
.decode-app {
  --decode-blue: #2858d8;
  --decode-blue-dark: color-mix(in srgb, var(--decode-blue), #000 20%);
  --decode-ink: #1e2430;
  --decode-muted: #78808d;
  --decode-line: #e7eaf0;
  --decode-panel: #ffffff;
  background: #f6f7fa;
  color: var(--decode-ink);
  display: flex;
  flex-direction: column;
  font-family: "Segoe UI Variable", "Avenir Next", "Trebuchet MS", sans-serif;
  height: 100vh;
  min-height: 620px;
  overflow: hidden;
}

.decode-app[data-theme="dark"] {
  --decode-ink: #e7edf7;
  --decode-muted: #9aa8bd;
  --decode-line: #303b4e;
  --decode-panel: #1b2432;
  background: #101722;
  color: var(--decode-ink);
}
.decode-theme-picker { align-items: center; color: #748196; display: inline-flex; gap: 4px; padding: 0 3px; }
.decode-theme-picker select { appearance: none; background: transparent; border: 0; color: inherit; cursor: pointer; font-size: 10px; max-width: 70px; outline: 0; }
.decode-custom-accent { background: transparent; border: 0; border-radius: 6px; cursor: pointer; height: 23px; padding: 2px; width: 25px; }
.decode-app[data-theme="dark"] .decode-topbar,
.decode-app[data-theme="dark"] .decode-modebar,
.decode-app[data-theme="dark"] .decode-sidebar,
.decode-app[data-theme="dark"] .decode-code-card,
.decode-app[data-theme="dark"] .decode-code-header,
.decode-app[data-theme="dark"] .decode-panel-heading,
.decode-app[data-theme="dark"] .decode-inspector-section,
.decode-app[data-theme="dark"] .decode-inspector-tabs,
.decode-app[data-theme="dark"] .decode-layer-row,
.decode-app[data-theme="dark"] .decode-history-card,
.decode-app[data-theme="dark"] .decode-asset-card,
.decode-app[data-theme="dark"] .decode-comment-card,
.decode-app[data-theme="dark"] .decode-code-tab,
.decode-app[data-theme="dark"] .decode-page-controls,
.decode-app[data-theme="dark"] .decode-canvas-toolbar {
  background-color: #182231;
  border-color: var(--decode-line);
  color: var(--decode-ink);
}
.decode-app[data-theme="dark"] .decode-layer-row.is-selected,
.decode-app[data-theme="dark"] .decode-code-tab.is-active { background: #24334b; }
.decode-app[data-theme="dark"] .decode-viewport-group,
.decode-app[data-theme="dark"] .decode-align-control { background: #202c3d; }
.decode-app[data-theme="dark"] .decode-viewport-button,
.decode-app[data-theme="dark"] .decode-side-tab,
.decode-app[data-theme="dark"] .decode-inspector-tab,
.decode-app[data-theme="dark"] .decode-mode-tab { color: #aab8ca; }
.decode-app[data-theme="dark"] .decode-viewport-button.is-active,
.decode-app[data-theme="dark"] .decode-align-control button.is-active {
  background: #35445a;
  color: #f3f6fb;
}
.decode-app[data-theme="dark"] .decode-side-tab.is-active,
.decode-app[data-theme="dark"] .decode-inspector-tab.is-active,
.decode-app[data-theme="dark"] .decode-mode-tab.is-active { color: #a9c2ff; }
.decode-app[data-theme="dark"] .decode-side-tab:hover,
.decode-app[data-theme="dark"] .decode-inspector-tab:hover,
.decode-app[data-theme="dark"] .decode-mode-tab:hover,
.decode-app[data-theme="dark"] .decode-viewport-button:hover,
.decode-app[data-theme="dark"] .decode-subtle-icon:hover,
.decode-app[data-theme="dark"] .decode-layer-row:hover,
.decode-app[data-theme="dark"] .decode-code-tab:hover,
.decode-app[data-theme="dark"] .decode-outline-button:hover {
  background-color: #263449;
  border-color: #3b4b62;
  color: #f3f6fb;
}
.decode-app[data-theme="dark"] .decode-side-tab.is-active:hover,
.decode-app[data-theme="dark"] .decode-inspector-tab.is-active:hover { color: #d3e0ff; }
.decode-app[data-theme="dark"] .decode-search,
.decode-app[data-theme="dark"] .decode-page-controls { background: #182231; border-color: var(--decode-line); color: #c4cfdd; }
.decode-app[data-theme="dark"] .decode-mode-tab,
.decode-app[data-theme="dark"] .decode-toolbar-icon,
.decode-app[data-theme="dark"] .decode-icon-button,
.decode-app[data-theme="dark"] .decode-text-button,
.decode-app[data-theme="dark"] .decode-panel-heading-content p,
.decode-app[data-theme="dark"] .decode-inspector-label,
.decode-app[data-theme="dark"] .decode-field-label,
.decode-app[data-theme="dark"] .decode-layer-name,
.decode-app[data-theme="dark"] .decode-history-card p,
.decode-app[data-theme="dark"] .decode-code-filename,
.decode-app[data-theme="dark"] .decode-code-tab { color: #aab8ca; }
.decode-app[data-theme="dark"] .decode-mode-tab.is-active,
.decode-app[data-theme="dark"] .decode-mode-tab:hover,
.decode-app[data-theme="dark"] .decode-toolbar-icon:hover,
.decode-app[data-theme="dark"] .decode-icon-button:hover,
.decode-app[data-theme="dark"] .decode-text-button:hover { color: #fff; }
.decode-app[data-theme="dark"] .decode-input,
.decode-app[data-theme="dark"] .decode-textarea,
.decode-app[data-theme="dark"] .decode-select,
.decode-app[data-theme="dark"] .decode-page-select,
.decode-app[data-theme="dark"] .decode-code-block,
.decode-app[data-theme="dark"] .decode-asset-select {
  background: #111a27;
  border-color: #354256;
  color: #e7edf7;
}
.decode-app[data-theme="dark"] .decode-outline-button {
  background: #202c3d;
  border-color: #354256;
  color: #c4cfdd;
}
.decode-app[data-theme="dark"] .decode-outline-button.is-danger { color: #f09a9f; }
.decode-app[data-theme="dark"] .decode-outline-button.is-danger:hover {
  background: #3a2932;
  border-color: #71434d;
  color: #ffd1d5;
}
.decode-app[data-theme="dark"] .decode-inspector-actions,
.decode-app[data-theme="dark"] .decode-page-info,
.decode-app[data-theme="dark"] .decode-color-control {
  background: #182231;
  border-color: var(--decode-line);
  color: #aab8ca;
}
.decode-app[data-theme="dark"] .decode-page-info strong { color: #d7e1ef; }
.decode-app[data-theme="dark"] .decode-inspector-label span,
.decode-app[data-theme="dark"] .decode-inspector-hint,
.decode-app[data-theme="dark"] .decode-responsive-toggle,
.decode-app[data-theme="dark"] .decode-range-value,
.decode-app[data-theme="dark"] .decode-color-control code { color: #9aa8bd; }
.decode-app[data-theme="dark"] .decode-lock-note {
  background: #3a3222;
  color: #e4c985;
}
.decode-app[data-theme="dark"] .decode-canvas-scroll,
.decode-app[data-theme="dark"] .decode-canvas-stage,
.decode-app[data-theme="dark"] .decode-code-block { background-color: #101722; }
.decode-app[data-theme="dark"] input:not([type="checkbox"]):not([type="range"]):not([type="color"]),
.decode-app[data-theme="dark"] textarea,
.decode-app[data-theme="dark"] select {
  background-color: #111a27;
  border-color: #354256;
  color: #e7edf7;
}
.decode-app[data-theme="dark"] select option { background: #111a27; color: #e7edf7; }
.decode-app[data-theme="dark"] .decode-token-keyword { color: #c4a4ff; }
.decode-app[data-theme="dark"] .decode-token-string { color: #b6dc92; }
.decode-app[data-theme="dark"] .decode-token-comment { color: #7f91a8; }
.decode-app[data-theme="dark"] .decode-token-tag { color: #7cc9ff; }
.decode-app[data-theme="dark"] .decode-token-number,
.decode-app[data-theme="dark"] .decode-token-color { color: #ffbe78; }
.decode-app[data-theme="dark"] .decode-theme-picker { color: #c4cfdd; }
.decode-app * { box-sizing: border-box; }
.decode-app button, .decode-app input, .decode-app textarea, .decode-app select { font-family: inherit; }
.decode-app button { color: inherit; }
.decode-readonly-note { background: #fff8e9; border-bottom: 1px solid #f0dfb8; color: #795b1e; font-size: 11px; padding: 9px 16px; text-align: center; }
.decode-editor.is-readonly button, .decode-editor.is-readonly input, .decode-editor.is-readonly textarea, .decode-editor.is-readonly select { opacity: .58; pointer-events: none; }

.decode-topbar {
  align-items: center;
  background: #fff;
  border-bottom: 1px solid var(--decode-line);
  display: flex;
  flex: 0 0 56px;
  gap: 12px;
  padding: 0 18px;
  position: relative;
  z-index: 4;
}

.decode-brand {
  align-items: center;
  display: flex;
  flex: 0 0 124px;
  gap: 8px;
}

.decode-brand-mark {
  display: block;
  border-radius: 8px;
  height: 29px;
  object-fit: cover;
  width: 29px;
}

.decode-brand-name { font-size: 14px; font-weight: 720; letter-spacing: -0.035em; }
.decode-top-divider { background: var(--decode-line); height: 22px; width: 1px; }
.decode-project-name { border: 0; border-radius: 6px; color: #333a47; font-size: 12px; font-weight: 600; outline: 0; padding: 6px; width: 150px; }
.decode-public-title { color: #394353; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.decode-project-name:focus { box-shadow: 0 0 0 2px #dce5ff; }
.decode-project-name-wrap { align-items: center; display: flex; gap: 5px; min-width: 0; }
.decode-workspace-name { color: #929aa6; font-size: 10px; max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.decode-save-state { align-items: center; color: #7d8794; display: flex; flex: 0 0 auto; font-size: 10px; gap: 5px; white-space: nowrap; }
.decode-save-state.is-error { color: #a63e48; }
.decode-save-state svg { color: #538b66; }
.decode-save-state.is-error svg { color: #a63e48; }
.decode-saving-dot { animation: decode-saving 1s ease-in-out infinite; background: var(--decode-blue); border-radius: 50%; height: 7px; width: 7px; }
@keyframes decode-saving { 50% { opacity: .35; } }
.decode-top-spacer { flex: 1; }
.decode-top-actions { align-items: center; display: flex; gap: 4px; }
.decode-text-button, .decode-icon-button {
  align-items: center;
  background: transparent;
  border: 0;
  border-radius: 7px;
  color: #66707e;
  cursor: pointer;
  display: inline-flex;
  font-size: 11px;
  gap: 6px;
  justify-content: center;
  min-height: 31px;
  padding: 0 8px;
  transition: background .15s ease, color .15s ease;
}
.decode-text-button:hover, .decode-icon-button:hover { background: #f0f3f8; color: var(--decode-ink); }
.decode-primary-button {
  align-items: center;
  background: var(--decode-blue);
  border: 1px solid var(--decode-blue);
  border-radius: 7px;
  color: #fff !important;
  cursor: pointer;
  display: inline-flex;
  font-size: 11px;
  font-weight: 650;
  gap: 7px;
  justify-content: center;
  min-height: 32px;
  padding: 0 10px;
  transition: background .15s ease, transform .15s ease;
}
.decode-primary-button:hover { background: var(--decode-blue-dark); transform: translateY(-1px); }
.decode-primary-button:disabled { cursor: not-allowed; opacity: .48; transform: none; }
.decode-user-mark { align-items: center; background: #e8edfb; border: 2px solid #fff; border-radius: 50%; color: #3956a7; display: flex; font-size: 10px; font-weight: 750; height: 30px; justify-content: center; margin-left: 3px; width: 30px; }

.decode-modebar {
  align-items: center;
  background: #fff;
  border-bottom: 1px solid var(--decode-line);
  display: flex;
  flex: 0 0 40px;
  justify-content: space-between;
  padding: 0 18px;
}
.decode-mode-tabs { align-self: stretch; display: flex; gap: 3px; }
.decode-mode-tab {
  align-items: center;
  background: transparent;
  border: 0;
  border-bottom: 2px solid transparent;
  color: #7a8290;
  cursor: pointer;
  display: inline-flex;
  font-size: 11px;
  gap: 7px;
  padding: 0 10px;
}
.decode-mode-tab.is-active { border-bottom-color: var(--decode-blue); color: var(--decode-blue); font-weight: 650; }
.decode-mode-right { align-items: center; display: flex; gap: 8px; }
.decode-toolbar-icon { align-items: center; background: transparent; border: 0; border-radius: 5px; color: #788392; cursor: pointer; display: inline-flex; height: 27px; justify-content: center; width: 27px; }
.decode-toolbar-icon:hover:not(:disabled) { background: #f2f4f8; color: #3e4b5d; }
.decode-toolbar-icon:disabled { cursor: not-allowed; opacity: .4; }
.decode-shortcut { color: #89919d; font-size: 10px; }
.decode-shortcut kbd { background: #f4f5f8; border: 1px solid #e5e8ee; border-radius: 4px; color: #687281; font: inherit; margin: 0 2px; padding: 2px 4px; }
.decode-mobile-tool { display: none !important; }

.decode-editor {
  display: grid;
  flex: 1;
  grid-template-columns: 248px minmax(0, 1fr) 286px;
  min-height: 0;
}
.decode-editor.is-left-collapsed { grid-template-columns: 0 minmax(0, 1fr) 286px; }
.decode-editor.is-right-collapsed { grid-template-columns: 248px minmax(0, 1fr) 0; }
.decode-editor.is-left-collapsed.is-right-collapsed { grid-template-columns: 0 minmax(0, 1fr) 0; }
.decode-editor.is-left-collapsed .decode-left-panel,
.decode-editor.is-right-collapsed .decode-right-panel {
  min-width: 0;
  overflow: hidden;
  pointer-events: none;
  visibility: hidden;
}
.decode-sidebar {
  background: var(--decode-panel);
  display: flex;
  flex-direction: column;
  min-height: 0;
  position: relative;
}
.decode-left-panel { border-right: 1px solid var(--decode-line); }
.decode-right-panel { border-left: 1px solid var(--decode-line); }
.decode-left-panel::after, .decode-right-panel::after {
  background: linear-gradient(90deg, transparent, var(--decode-panel));
  content: "";
  height: 36px;
  pointer-events: none;
  position: absolute;
  right: 0;
  top: 55px;
  width: 28px;
  z-index: 3;
}
.decode-panel-heading { align-items: center; display: flex; justify-content: space-between; min-height: 55px; padding: 0 17px; }
.decode-panel-heading h2 { font-size: 12px; font-weight: 700; letter-spacing: -.01em; margin: 0; }
.decode-panel-heading p { color: #8a929e; font-size: 10px; margin: 4px 0 0; }
.decode-panel-heading-content { min-width: 0; }
.decode-subtle-icon { align-items: center; background: transparent; border: 0; border-radius: 6px; color: #88919e; cursor: pointer; display: flex; height: 29px; justify-content: center; width: 29px; }
.decode-subtle-icon:hover { background: #f2f4f8; color: #343c49; }
.decode-subtle-icon:disabled { cursor: not-allowed; opacity: .4; }
.decode-side-tabs { border-bottom: 1px solid #eef0f4; display: flex; gap: 13px; overflow-x: auto; padding: 0 36px 0 10px; position: relative; scrollbar-width: none; }
.decode-side-tabs::-webkit-scrollbar { display: none; }
.decode-side-tab { background: transparent; border: 0; border-bottom: 2px solid transparent; color: #858d99; cursor: pointer; flex: 0 0 auto; font-size: 10px; padding: 10px 0 9px; white-space: nowrap; }
.decode-side-tab.is-active { border-bottom-color: var(--decode-blue); color: var(--decode-blue); font-weight: 650; }
.decode-side-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 12px; }
.decode-panel-intro, .decode-panel-empty { color: #858d99; font-size: 10px; line-height: 1.55; margin: 0 0 12px; }
.decode-history-card, .decode-comment-card { background: #fff; border: 1px solid #edf0f4; border-radius: 7px; margin-bottom: 9px; padding: 10px; }
.decode-history-card { align-items: center; display: flex; gap: 8px; justify-content: space-between; }
.decode-history-card strong, .decode-comment-meta strong { color: #465161; font-size: 10px; }
.decode-history-card p, .decode-comment-card p { color: #7e8896; font-size: 10px; line-height: 1.5; margin: 4px 0 0; overflow-wrap: anywhere; }
.decode-comment-form { background: #f8f9fb; border: 1px solid #eceff3; border-radius: 7px; display: grid; gap: 8px; margin-bottom: 12px; padding: 10px; }
.decode-comment-form label { color: #536071; font-size: 10px; font-weight: 650; }
.decode-comment-form textarea { border: 1px solid #dfe4ec; border-radius: 5px; color: #3b4655; font-size: 10px; min-height: 68px; padding: 8px; resize: vertical; }
.decode-comment-meta { align-items: center; display: flex; gap: 6px; }
.decode-comment-meta time { color: #939ca8; font-size: 9px; margin-left: auto; }
.decode-search {
  align-items: center;
  background: #f7f8fa;
  border: 1px solid #eef0f3;
  border-radius: 6px;
  color: #9299a4;
  display: flex;
  gap: 8px;
  margin: 13px 13px 9px;
  padding: 0 9px;
}
.decode-search input { background: transparent; border: 0; color: var(--decode-ink); font-size: 11px; height: 31px; min-width: 0; outline: none; width: 100%; }
.decode-search input::placeholder { color: #a2a9b3; }
.decode-layer-list { overflow: auto; padding: 3px 8px 15px; }
.decode-layer-row {
  align-items: center;
  border: 1px solid transparent;
  border-radius: 6px;
  color: #65707e;
  cursor: pointer;
  display: flex;
  gap: 9px;
  min-height: 37px;
  padding: 0 8px;
  width: 100%;
}
.decode-layer-row:hover { background: #f7f8fa; }
.decode-layer-row.is-selected { background: #edf2ff; border-color: #e2eaff; color: #244eb8; }
.decode-layer-row svg { color: #9099a7; flex: 0 0 auto; }
.decode-layer-row.is-selected svg { color: var(--decode-blue); }
.decode-layer-select { align-items: center; background: transparent; border: 0; color: inherit; cursor: pointer; display: flex; flex: 1; gap: 9px; min-width: 0; padding: 0; text-align: left; }
.decode-layer-select:disabled { cursor: default; }
.decode-layer-actions { align-items: center; display: flex; gap: 1px; opacity: 0; }
.decode-layer-row:hover .decode-layer-actions, .decode-layer-row.is-selected .decode-layer-actions, .decode-layer-row:focus-within .decode-layer-actions { opacity: 1; }
.decode-layer-rename { background: #fff; border: 1px solid #9db4f2; border-radius: 4px; color: #46505e; flex: 1; font-size: 10px; min-width: 0; padding: 5px; }
.decode-layer-name { flex: 1; font-size: 11px; text-align: left; }
.decode-layer-index { color: #a3aab4; font-size: 9px; font-variant-numeric: tabular-nums; }
.decode-layer-hidden { opacity: .45; }
.decode-empty-search { color: #9199a5; font-size: 11px; line-height: 1.6; padding: 15px 9px; }
.decode-insert-list { display: grid; gap: 5px; grid-template-columns: repeat(2, minmax(0, 1fr)); padding: 8px 12px 4px; }
.decode-component-category h3 { color: #89929f; font-size: 9px; font-weight: 700; letter-spacing: .08em; margin: 10px 12px 0; text-transform: uppercase; }
.decode-component-category:first-child h3 { margin-top: 5px; }
.decode-component-library { flex: 1; min-height: 0; overflow-y: auto; }
.decode-asset-library { display: grid; gap: 9px; }
.decode-asset-card { align-items: center; background: #fff; border: 1px solid #edf0f4; border-radius: 7px; display: grid; gap: 9px; grid-template-columns: 48px minmax(0, 1fr) auto; padding: 7px; }
.decode-asset-card img { background: #f3f5f8; border-radius: 4px; height: 42px; object-fit: cover; width: 48px; }
.decode-asset-card div { display: grid; gap: 3px; min-width: 0; }
.decode-asset-card strong, .decode-asset-card span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.decode-asset-card strong { color: #536071; font-size: 10px; }
.decode-asset-card span { color: #929aa6; font-size: 9px; }
.decode-insert-button { align-items: center; background: var(--decode-panel); border: 1px solid var(--decode-line); border-radius: 6px; color: var(--decode-ink); cursor: pointer; display: flex; flex-direction: row; font-size: 10px; gap: 6px; justify-content: flex-start; min-height: 32px; min-width: 0; padding: 0 7px; transition: border .15s, background .15s, color .15s; }
.decode-insert-button span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.decode-insert-button svg { color: var(--decode-muted); flex: 0 0 auto; height: 13px; width: 13px; }
.decode-insert-button:hover { background: color-mix(in srgb, var(--decode-blue) 7%, var(--decode-panel)); border-color: color-mix(in srgb, var(--decode-blue) 35%, var(--decode-line)); color: var(--decode-blue); }
.decode-insert-button:hover svg { color: var(--decode-blue); }
.decode-insert-button:disabled { cursor: not-allowed; opacity: .5; }
.decode-element-variant-list { display: grid; gap: 5px; grid-template-columns: repeat(2, minmax(0, 1fr)); padding: 8px 12px 12px; }
.decode-element-variant { align-items: center; background: var(--decode-panel); border: 1px solid var(--decode-line); border-radius: 6px; color: var(--decode-muted); cursor: pointer; display: flex; flex-direction: row; gap: 5px; justify-content: flex-start; min-height: 32px; min-width: 0; padding: 4px 5px; transition: border .15s, background .15s; }
.decode-element-variant:hover { background: color-mix(in srgb, var(--decode-blue) 7%, var(--decode-panel)); border-color: color-mix(in srgb, var(--decode-blue) 35%, var(--decode-line)); }
.decode-element-variant:disabled { cursor: not-allowed; opacity: .5; }
.decode-element-variant-preview { border-radius: 4px; display: inline-flex; flex: 0 0 auto; font-size: 8px; font-weight: 650; justify-content: center; line-height: 1; padding: 3px 5px; }
.decode-element-variant-preview.is-primary { background: var(--decode-blue); color: #fff; }
.decode-element-variant-preview.is-secondary { background: var(--decode-panel); border: 1px solid var(--decode-blue); color: var(--decode-blue); padding: 2px 4px; }
.decode-element-variant-preview.is-success { background: #16835d; color: #fff; }
.decode-element-variant-preview.is-warning { background: #d97706; color: #fff; }
.decode-element-variant-preview.is-danger { background: #c2414b; color: #fff; }
.decode-element-variant-preview.is-ghost { background: transparent; color: var(--decode-blue); }
.decode-element-variant-label { font-size: 9px; line-height: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.decode-sidebar-footnote { border-top: 1px solid #f0f1f4; color: #929aa6; font-size: 10px; line-height: 1.55; margin-top: auto; padding: 12px 16px; }

.decode-workspace { display: flex; flex-direction: column; min-height: 0; min-width: 0; position: relative; }
.decode-canvas-toolbar {
  align-items: center;
  background: #f9fafc;
  border-bottom: 1px solid var(--decode-line);
  display: flex;
  flex: 0 0 43px;
  justify-content: space-between;
  padding: 0 15px;
}
.decode-page-controls { align-items: center; display: flex; gap: 5px; min-width: 0; }
.decode-page-select-label { color: #8a929e; font-size: 10px; }
.decode-page-select, .decode-new-page-name { background: #fff; border: 1px solid #e6e9ef; border-radius: 5px; color: #46505e; font-size: 10px; height: 28px; min-width: 76px; padding: 0 7px; }
.decode-page-select { max-width: 130px; }
.decode-new-page-name { min-width: 90px; width: 110px; }
.decode-new-page-name::placeholder { color: #a2a9b3; }
.decode-loading, .decode-error { align-items: center; background: #f6f7fa; color: #66707e; display: flex; flex-direction: column; font: 15px/1.6 "Segoe UI Variable", "Avenir Next", "Trebuchet MS", sans-serif; gap: 12px; justify-content: center; min-height: 100vh; padding: 24px; text-align: center; }
.decode-loading { flex-direction: row; }
.decode-error h1 { color: #1e2430; font-size: 22px; margin: 0; }
.decode-error p { margin: 0 0 8px; max-width: 480px; }
.decode-error .decode-brand-mark { --decode-blue: #2858d8; }
.decode-breadcrumb { align-items: center; color: #8a929e; display: flex; font-size: 10px; gap: 7px; }
.decode-breadcrumb strong { color: #46505e; font-weight: 600; }
.decode-canvas-controls { align-items: center; display: flex; gap: 7px; }
.decode-viewport-group { background: #eef0f4; border-radius: 6px; display: flex; gap: 2px; padding: 3px; }
.decode-viewport-button { align-items: center; background: transparent; border: 0; border-radius: 4px; color: #8b94a1; cursor: pointer; display: flex; height: 25px; justify-content: center; width: 29px; }
.decode-viewport-button.is-active { background: #fff; box-shadow: 0 1px 3px #1f2b421a; color: #455369; }
.decode-viewport-label { color: #8e97a4; font-size: 10px; min-width: 70px; text-align: right; }
.decode-canvas-scroll { flex: 1; min-height: 0; overflow: auto; padding: 30px 28px 55px; }
.decode-canvas-scroll.is-code { background: #f4f6fa; padding: 28px; }
.decode-frame-wrap { margin: 0 auto; transition: width .2s ease; }
.decode-frame-meta { align-items: center; color: #9299a5; display: flex; font-size: 9px; justify-content: space-between; margin: 0 auto 8px; max-width: 100%; }
.decode-frame-meta span { align-items: center; display: inline-flex; gap: 5px; }
.decode-frame-meta .decode-frame-dimensions { font-variant-numeric: tabular-nums; }
.decode-page-frame {
  background: #fff;
  border: 1px solid #dfe3e9;
  box-shadow: 0 12px 38px #27334a14, 0 2px 6px #27334a0a;
  overflow: hidden;
  transform-origin: top center;
}
.decode-page-frame > * { position: relative; }
.decode-drag-layer { position: relative; }
.decode-page-frame .decode-canvas-section { border-bottom: 1px solid #f0efeb; position: relative; }
.decode-page-frame .decode-canvas-section.is-selected { outline: 2px solid #4d79ef; outline-offset: -2px; }
.decode-select-target { background: transparent; border: 0; cursor: pointer; inset: 0; position: absolute; width: 100%; z-index: 2; }
.decode-select-target:focus-visible { outline: 2px solid #2858d8; outline-offset: -3px; }
.decode-select-target { z-index: 1; }
.preview-nav { align-items: center; color: #33352f; display: flex; height: 67px; justify-content: space-between; padding: 0 6.5%; }
.preview-nav > strong { color: #27354f; font-size: var(--heading-size, 20px); letter-spacing: var(--section-heading-letter-spacing, -.07em); }
.preview-nav nav { color: #777a75; display: flex; font-size: 10px; gap: 22px; }
.preview-nav-action { align-items: center; color: #3d4d70; display: flex; font-size: 10px; gap: 6px; }
.decode-canvas-section--hero { min-height: 340px; }
.preview-content { line-height: var(--section-heading-line-height, 1.45); padding: var(--section-padding, 60px) 8%; position: relative; text-align: var(--text-align, left); }
.decode-node-children { display: grid; gap: var(--section-gap, 16px); margin-top: 20px; position: relative; z-index: 2; }
.decode-node-children--row { grid-auto-columns: minmax(0, 1fr); grid-auto-flow: column; }
.decode-node-children--grid { grid-template-columns: repeat(var(--section-columns, 2), minmax(0, 1fr)); }
.decode-nested-layer { min-width: 0; }
.decode-node-empty { border: 1px dashed #c9d2e0; border-radius: 6px; color: #8a94a3; font-size: 10px; margin-top: 18px; padding: 18px; text-align: center; }
.preview-content--element { padding: var(--section-padding, 0) 8%; }
.preview-element-heading { color: #2b2d28; font-family: var(--section-heading-font, Georgia, "Times New Roman", serif); font-size: var(--heading-size, 36px); font-weight: var(--section-heading-weight, 600); letter-spacing: var(--section-heading-letter-spacing, -.055em); line-height: var(--section-heading-line-height, 1.04); margin: 0; }
.preview-element-text { color: #75766f; font-size: var(--heading-size, 16px); line-height: 1.65; margin: 0; max-width: 720px; }
.decode-variant-centered .preview-content--hero { padding-right: 8%; text-align: center; }
.decode-canvas-section--nav.decode-variant-centered .preview-nav { justify-content: center; gap: 30px; }
.decode-canvas-section--button.decode-variant-secondary .preview-action { background: transparent; border: 1px solid var(--section-accent); color: var(--section-accent); }
.decode-canvas-section--button.decode-variant-success .preview-action { background: #16835d; }
.decode-canvas-section--button.decode-variant-warning .preview-action { background: #d97706; }
.decode-canvas-section--button.decode-variant-danger .preview-action { background: #c2414b; }
.decode-canvas-section--button.decode-variant-ghost .preview-action { background: transparent; color: var(--section-accent); }
.decode-canvas-section--card.decode-variant-outlined { border: 1px solid #dfe4ec; }
.decode-canvas-section--card.decode-variant-elevated { box-shadow: 0 16px 42px #1f2b421a; }
.preview-content--hero { min-height: 340px; padding-right: 42%; }
.preview-eyebrow { color: var(--section-accent, #2858d8); font-size: 9px; font-weight: 700; letter-spacing: .13em; margin: 0 0 14px; text-transform: uppercase; }
.preview-content h2 { color: #2b2d28; font-family: var(--section-heading-font, Georgia, "Times New Roman", serif); font-size: var(--heading-size, 40px); font-weight: var(--section-heading-weight, 400); letter-spacing: var(--section-heading-letter-spacing, -.055em); line-height: var(--section-heading-line-height, 1.04); margin: 0; max-width: 510px; }
.preview-copy { color: #75766f; font-size: 11px; line-height: var(--section-heading-line-height, 1.75); margin: 14px 0 0; max-width: 340px; }
.preview-content--list ul { display: grid; gap: var(--section-gap, 16px); grid-template-columns: repeat(var(--section-columns, 1), minmax(0, 1fr)); }
.decode-canvas-section--button .preview-content--component { padding: var(--section-padding, 0) 8%; }
.decode-canvas-section--button .preview-copy { margin-left: auto; margin-right: auto; }
.preview-action { align-items: center; background: var(--section-accent, #2858d8); border-radius: 4px; color: #fff; display: inline-flex; font-size: inherit; gap: 14px; margin-top: 20px; padding: 13px 20px; }
.hero-art { align-items: center; background: #dfe6f3; bottom: 23px; display: flex; justify-content: center; overflow: hidden; position: absolute; right: 7%; top: 23px; width: 32%; }
.hero-image { height: 100%; inset: 0; object-fit: cover; position: absolute; width: 100%; }
.hero-art::before { border: 1px solid #fff9; border-radius: 50%; content: ""; height: 170px; position: absolute; right: -32px; top: -54px; width: 170px; }
.hero-art-sun { background: #f0c99b; border-radius: 50%; height: 90px; position: absolute; right: 22%; top: 18%; width: 90px; }
.hero-vase { background: linear-gradient(110deg, #8b9db9, #b8c2d2 55%, #798aa6); border-radius: 38% 38% 24% 24% / 25% 25% 10% 10%; bottom: 20%; height: 47%; position: absolute; width: 38%; }
.hero-vase::before { background: #8293ac; border-radius: 35% 35% 0 0; content: ""; height: 14%; left: 33%; position: absolute; top: -10%; width: 34%; }
.hero-vase::after { background: #6f809a; border-radius: 50%; content: ""; height: 9px; left: 0; position: absolute; right: 0; top: -2px; }
.hero-vase span { background: #ffffff24; border-radius: 50%; height: 57%; left: 18%; position: absolute; top: 22%; width: 8%; }
.hero-art-caption { bottom: 12px; color: #5d6b82; display: flex; font-size: 7px; justify-content: space-between; left: 12px; letter-spacing: .1em; position: absolute; right: 12px; }
.hero-art-caption span { color: #78869d; }
.decode-canvas-section--gallery .preview-content { padding-bottom: var(--section-padding, 35px); }
.preview-products { display: grid; gap: var(--section-gap, 11px); grid-template-columns: repeat(var(--section-columns, 3), minmax(0, 1fr)); margin-top: 26px; }
.preview-product { color: #5c605b; display: flex; flex-direction: column; font-size: 9px; gap: 8px; }
.product-shape { align-items: center; background: #e9e5db; display: flex; height: 92px; justify-content: center; overflow: hidden; position: relative; }
.product-shape::before { background: linear-gradient(115deg, #b9a995, #d6c9b8 60%, #ad9c87); content: ""; height: 46px; position: absolute; width: 42px; }
.product-shape--1::before { border-radius: 25% 25% 35% 35%; }
.product-shape--1 span { background: #b7a792; border-radius: 50%; height: 7px; position: absolute; top: 23px; width: 19px; }
.product-shape--2 { background: #e8ebee; }
.product-shape--2::before { background: linear-gradient(105deg, #778ba9, #a5b2c3 58%, #687b99); border-radius: 30% 30% 16% 16% / 16% 16% 8% 8%; height: 55px; width: 38px; }
.product-shape--3 { background: #edf0e9; }
.product-shape--3::before { background: linear-gradient(115deg, #9aab96, #bdc5b4 60%, #879483); border-radius: 50% 50% 42% 42%; height: 33px; width: 58px; }
.decode-canvas-section--cta .preview-content { padding-bottom: var(--section-padding, 55px); padding-top: var(--section-padding, 55px); text-align: center; }
.preview-content--cta { align-items: center; display: flex; flex-direction: column; }
.preview-content--cta .preview-copy { max-width: 370px; }
.decode-canvas-section--story .preview-content { padding-bottom: var(--section-padding, 62px); padding-top: var(--section-padding, 62px); }
.decode-canvas-section--divider { padding: var(--section-padding, 20px) 8%; }
.decode-divider-line { border: 0; border-top: 1px solid #dfe4ec; margin: 0 auto; width: 100%; }
.decode-animate-fade { animation: decode-editor-fade .45s ease both; }
.decode-animate-rise { animation: decode-editor-rise .45s ease both; }
.decode-animate-scale { animation: decode-editor-scale .45s ease both; }
@keyframes decode-editor-fade { from { opacity: 0; } to { opacity: var(--section-opacity, 1); } }
@keyframes decode-editor-rise { from { opacity: 0; transform: translateY(12px); } to { opacity: var(--section-opacity, 1); transform: translateY(0); } }
@keyframes decode-editor-scale { from { opacity: 0; transform: scale(.97); } to { opacity: var(--section-opacity, 1); transform: scale(1); } }

.decode-inspector-scroll { flex: 1; min-height: 0; overflow: auto; padding-bottom: 24px; }
.decode-inspector-tabs { border-bottom: 1px solid #edf0f3; display: flex; flex: 0 0 auto; gap: 12px; overflow-x: auto; padding: 0 36px 0 12px; position: relative; scrollbar-width: none; }
.decode-inspector-tabs::-webkit-scrollbar { display: none; }
.decode-inspector-tab { background: transparent; border: 0; border-bottom: 2px solid transparent; color: #858d99; cursor: pointer; flex: 0 0 auto; font-size: 9px; padding: 10px 0 8px; white-space: nowrap; }
.decode-inspector-tab.is-active { border-bottom-color: var(--decode-blue); color: var(--decode-blue); font-weight: 650; }
.decode-lock-note { align-items: center; background: #fff8e9; color: #8d6a25; display: flex; font-size: 9px; gap: 7px; line-height: 1.5; padding: 9px 13px; }
.decode-responsive-toggle { align-items: center; color: #667180; display: flex; font-size: 10px; gap: 8px; margin-top: 13px; }
.decode-responsive-toggle input { accent-color: var(--decode-blue); }
.decode-inspector-section { border-bottom: 1px solid #edf0f3; padding: 16px 16px 17px; }
.decode-inspector-section:last-child { border-bottom: 0; }
.decode-inspector-label { align-items: center; color: #4b5563; display: flex; font-size: 10px; font-weight: 700; justify-content: space-between; letter-spacing: .015em; margin-bottom: 11px; }
.decode-inspector-label span { align-items: center; color: #929aa6; display: inline-flex; font-size: 9px; font-weight: 500; gap: 6px; }
.decode-field-label { color: #858e9a; display: block; font-size: 10px; margin: 10px 0 6px; }
.decode-input, .decode-textarea, .decode-select {
  background: #fff;
  border: 1px solid #e4e8ee;
  border-radius: 6px;
  color: #404957;
  font-size: 11px !important;
  outline: 0;
  transition: border .15s, box-shadow .15s;
  width: 100%;
}
.decode-input, .decode-select { height: 34px; padding: 0 9px; }
.decode-textarea { line-height: 1.55; min-height: 66px; padding: 8px 9px; resize: vertical; }
.decode-input:focus, .decode-textarea:focus, .decode-select:focus { border-color: #8aa8f5; box-shadow: 0 0 0 2px #2858d81a; }
.decode-asset-select { background: #fff; border: 1px solid #e4e8ee; border-radius: 6px; color: #536071; font-size: 10px; min-height: 34px; padding: 7px 8px; width: 100%; }
.decode-asset-select:focus-visible { border-color: #5272ce; outline: 3px solid #2858d822; }
.decode-color-control { align-items: center; border: 1px solid #e4e8ee; border-radius: 6px; display: flex; height: 35px; padding: 4px 8px; }
.decode-color-control input[type="color"] { background: transparent; border: 0; cursor: pointer; height: 23px; padding: 0; width: 27px; }
.decode-custom-accent { border: 1px solid #e1e6ef; border-radius: 5px; height: 25px; padding: 2px; width: 25px; }
.decode-color-control code { color: #75808e; font-size: 10px; margin-left: 8px; }
.decode-range-row { align-items: center; display: flex; gap: 9px; }
.decode-range-row input { accent-color: var(--decode-blue); flex: 1; height: 3px; }
.decode-range-value { color: #7d8794; font-size: 10px; min-width: 30px; text-align: right; }
.decode-align-control { background: #f3f5f8; border-radius: 6px; display: flex; gap: 3px; padding: 3px; }
.decode-align-control button { align-items: center; background: transparent; border: 0; border-radius: 4px; color: #858e9a; cursor: pointer; display: flex; flex: 1; height: 28px; justify-content: center; }
.decode-align-control button.is-active { background: #fff; box-shadow: 0 1px 3px #1f2b421a; color: var(--decode-blue); }
.decode-inspector-actions { display: flex; flex-wrap: wrap; gap: 7px; padding: 13px 16px; }
.decode-outline-button { align-items: center; background: #fff; border: 1px solid #e5e8ee; border-radius: 6px; color: #687382; cursor: pointer; display: inline-flex; font-size: 10px; gap: 6px; justify-content: center; min-height: 31px; padding: 0 9px; }
.decode-outline-button:hover { background: #f7f8fa; border-color: #d5dae2; color: #364253; }
.decode-outline-button:disabled { cursor: not-allowed; opacity: .4; }
.decode-outline-button.is-danger { color: #bd5b62; }
.decode-outline-button.is-danger:hover { background: #fff6f6; border-color: #f1d7d9; }
.decode-inspector-hint { color: #8a939f; font-size: 10px; line-height: 1.55; margin: 0; padding: 0 16px 15px; }
.decode-page-info { align-items: center; border-top: 1px solid #edf0f3; color: #929aa6; display: flex; font-size: 9px; justify-content: space-between; margin-top: auto; padding: 11px 16px; }
.decode-page-info strong { color: #697483; font-weight: 550; }

.decode-code-card { background: #fff; border: 1px solid #e4e8ef; border-radius: 8px; box-shadow: 0 4px 18px #2937500a; margin: 0 auto; max-width: 960px; overflow: hidden; }
.decode-code-header { align-items: center; background: #fff; border-bottom: 1px solid #edf0f4; display: flex; justify-content: space-between; padding: 0 15px; }
.decode-code-tabs { align-self: stretch; display: flex; gap: 15px; }
.decode-code-tab { align-items: center; background: transparent; border: 0; border-bottom: 2px solid transparent; color: #838d9a; cursor: pointer; display: inline-flex; font-size: 10px; gap: 6px; padding: 0 4px; }
.decode-code-tab.is-active { border-bottom-color: var(--decode-blue); color: var(--decode-blue); }
.decode-code-filename { align-items: center; color: #8a929e; display: flex; font-size: 10px; gap: 6px; }
.decode-code-block { background: #fff; color: #45505f; font-family: "SFMono-Regular", Consolas, "Liberation Mono", monospace; font-size: 11px; line-height: 1.8; margin: 0; max-height: calc(100vh - 230px); min-height: 480px; overflow: auto; padding: 22px 24px; tab-size: 2; white-space: pre; }
.decode-token-keyword { color: #7440bd; }
.decode-token-string { color: #32724e; }
.decode-token-comment { color: #78889a; font-style: italic; }
.decode-token-tag { color: #176bc0; }
.decode-token-number, .decode-token-color { color: #b76516; }
.decode-code-empty { color: #87919e; font-size: 11px; padding: 32px; text-align: center; }
.decode-live-tag { align-items: center; color: #89929f; display: inline-flex; font-size: 9px; gap: 5px; }
.decode-live-dot { background: #68a77d; border-radius: 50%; height: 6px; width: 6px; }
.decode-toast { align-items: center; background: #263248; border-radius: 7px; bottom: 21px; box-shadow: 0 8px 24px #17243b30; color: #fff; display: flex; font-size: 11px; gap: 8px; left: 50%; max-width: calc(100% - 32px); padding: 10px 14px; position: fixed; transform: translateX(-50%); z-index: 10; }
.decode-toast.is-error { background: #8b3740; }
.decode-empty-state { align-items: center; color: #8e97a4; display: flex; flex-direction: column; font-size: 11px; gap: 8px; justify-content: center; min-height: 180px; text-align: center; }

@media (max-width: 1120px) {
  .decode-editor { grid-template-columns: 220px minmax(0, 1fr); }
  .decode-editor.is-left-collapsed { grid-template-columns: 0 minmax(0, 1fr); }
  .decode-editor.is-right-collapsed { grid-template-columns: 220px minmax(0, 1fr); }
  .decode-editor.is-left-collapsed.is-right-collapsed { grid-template-columns: 0 minmax(0, 1fr); }
  .decode-topbar { gap: 8px; padding: 0 12px; }
  .decode-brand { flex-basis: 105px; }
  .decode-project-name { width: 130px; }
  .decode-workspace-name { max-width: 95px; }
  .decode-right-panel { background: #fff; bottom: 0; box-shadow: -10px 0 35px #1e2b4518; max-width: min(320px, 90vw); position: fixed; right: 0; top: 96px; transform: translateX(105%); transition: transform .2s ease; width: 286px; z-index: 5; }
  .decode-right-panel.is-mobile-open { transform: translateX(0); }
  .decode-mobile-tool { display: inline-flex !important; }
}
@media (max-width: 700px) {
  .decode-app { min-height: 560px; }
  .decode-topbar { flex-basis: 52px; gap: 8px; padding: 0 12px; }
  .decode-brand { flex-basis: auto; }
  .decode-brand-name, .decode-top-divider, .decode-project-name-wrap, .decode-save-state, .decode-shortcut { display: none; }
  .decode-top-actions { gap: 3px; }
  .decode-top-actions .decode-text-button { display: none; }
  .decode-top-actions .decode-primary-button { font-size: 0; gap: 0; height: 32px; min-height: 32px; padding: 0; width: 32px; }
  .decode-modebar { flex-basis: 40px; padding: 0 8px; }
  .decode-mode-tab { padding: 0 8px; }
  .decode-mode-right { display: none; }
  .decode-editor { display: block; position: relative; }
  .decode-left-panel { background: #fff; bottom: 0; box-shadow: 10px 0 35px #1e2b4518; left: 0; max-width: min(280px, 88vw); position: fixed; top: 92px; transform: translateX(-105%); transition: transform .2s ease; width: 248px; z-index: 5; }
  .decode-left-panel.is-mobile-open { transform: translateX(0); }
  .decode-workspace { height: 100%; }
  .decode-canvas-toolbar { padding: 0 9px; }
  .decode-page-controls { gap: 3px; }
  .decode-page-select-label, .decode-new-page-name { display: none; }
  .decode-page-select { max-width: 100px; min-width: 70px; }
  .decode-canvas-scroll { padding: 20px 14px 45px; }
  .decode-canvas-scroll.is-code { padding: 14px; }
  .decode-viewport-label { display: none; }
  .decode-frame-wrap { margin-left: 0; margin-right: 0; }
  .decode-code-block { font-size: 10px; min-height: 400px; padding: 16px; }
  .decode-code-header { padding: 0 10px; }
  .decode-code-tabs { gap: 8px; }
}

@media (prefers-reduced-motion: reduce) {
  .decode-app *, .decode-app *::before, .decode-app *::after { animation-duration: .01ms !important; scroll-behavior: auto !important; transition-duration: .01ms !important; }
}
/* @arkzen:web:style:end */

/* @arkzen:web:page:editor */
/* @arkzen:web:page:layout:+auth */
const DecodePage = () => {
  const { user } = useAuthStore()
  const [projectId, setProjectId] = useState<number | null>(null)
  const [projectName, setProjectName] = useState('')
  const [description, setDescription] = useState('')
  const [workspace, setWorkspace] = useState('')
  const [workspaceId, setWorkspaceId] = useState<number | null>(null)
  const [pages, setPages] = useState<SitePage[]>([])
  const [activePageId, setActivePageId] = useState('')
  const [assets, setAssets] = useState<ProjectAsset[]>([])
  const [revisions, setRevisions] = useState<ProjectRevision[]>([])
  const [comments, setComments] = useState<ProjectComment[]>([])
  const [outputFormat, setOutputFormat] = useState<'html' | 'react'>('react')
  const [selectedId, setSelectedId] = useState('hero')
  const [leftTab, setLeftTab] = useState<'layers' | 'elements' | 'components' | 'assets' | 'history' | 'comments'>('layers')
  const [inspectorTab, setInspectorTab] = useState<'content' | 'layout' | 'style' | 'responsive' | 'effects' | 'interactions'>('content')
  const [codeTab, setCodeTab] = useState<CodeTab>('jsx')
  const [mode, setMode] = useState<'design' | 'code'>(() => getEditorPreferences().mode)
  const [viewport, setViewport] = useState<Viewport>(() => getEditorPreferences().viewport)
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>(() => getEditorPreferences().themeMode)
  const [accentColor, setAccentColor] = useState(() => getEditorPreferences().accentColor)
  const [search, setSearch] = useState('')
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [historyRevision, setHistoryRevision] = useState(0)
  const [mobilePanel, setMobilePanel] = useState<'layers' | 'inspector' | null>(null)
  const [leftPanelCollapsed, setLeftPanelCollapsed] = useState(false)
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false)
  const [toast, setToast] = useState<{ message: string; error: boolean } | null>(null)
  const [loadComplete, setLoadComplete] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState<string | null>(null)
  const [isPublic, setIsPublic] = useState(false)
  const [canEdit, setCanEdit] = useState(true)
  const [newPageName, setNewPageName] = useState('')
  const [newComment, setNewComment] = useState('')
  const saveQueue = useRef<Promise<void>>(Promise.resolve())
  const documentRevisionRef = useRef(0)
  const historyRef = useRef<{ entries: string[]; index: number; last: string; skipSnapshot?: string }>({
    entries: [],
    index: -1,
    last: '',
  })

  useEffect(() => {
    try {
      saveEditorPreferences({ viewport, mode, themeMode, accentColor })
    } catch (error) {
      setToast({ message: error instanceof Error ? error.message : 'Editor preferences could not be saved.', error: true })
    }
  }, [viewport, mode, themeMode, accentColor])

  const activePage = pages.find(page => page.id === activePageId) ?? pages[0]
  const sections = activePage?.sections ?? []
  const setSections: React.Dispatch<React.SetStateAction<CanvasSection[]>> = action => {
    setPages(current => current.map(page => {
      if (page.id !== activePageId) return page
      return { ...page, sections: typeof action === 'function' ? action(page.sections) : action }
    }))
  }

  useEffect(() => {
    let cancelled = false
    const rawProjectId = new URLSearchParams(window.location.search).get('project')
    const requestedPageId = new URLSearchParams(window.location.search).get('page')
    const id = Number(rawProjectId)
    if (!rawProjectId || !Number.isSafeInteger(id) || id < 1) {
      setLoadError('Open a project from your workspace before using the editor.')
      setLoadComplete(true)
      return () => { cancelled = true }
    }
    decodeApi(`/projects/${id}`)
      .then(payload => {
        const project = getProjectFromPayload(payload)
        const document = parseProjectDocument(project.data)
        if (cancelled) return
        const selectedPage = document.pages.find(page => page.id === requestedPageId) ?? document.pages[0]
        setProjectId(project.id)
        setProjectName(project.name)
        setDescription(project.description ?? '')
        setWorkspace(project.workspace ?? '')
        setWorkspaceId(project.workspace_id)
        setPages(document.pages)
        setAssets(document.assets)
        setRevisions(document.revisions)
        setComments(document.comments)
        setOutputFormat(document.outputFormat)
        documentRevisionRef.current = document.revision
        setActivePageId(selectedPage.id)
        setSelectedId(selectedPage.sections.find(section => section.kind === 'hero')?.id ?? selectedPage.sections[0].id)
        setIsPublic(project.is_public)
        setCanEdit(project.can_edit ?? true)
        setLastSaved(project.updated_at)
      })
      .catch(error => {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : 'The project could not be loaded.')
      })
      .finally(() => {
        if (!cancelled) setLoadComplete(true)
      })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!loadComplete || pages.length === 0) return
    const snapshot = JSON.stringify(pages)
    const history = historyRef.current
    if (snapshot === history.last) return
    if (snapshot === history.skipSnapshot) {
      history.last = snapshot
      history.skipSnapshot = undefined
      return
    }
    const entries = history.entries.slice(0, history.index + 1)
    entries.push(snapshot)
    if (entries.length > 50) entries.shift()
    history.entries = entries
    history.index = entries.length - 1
    history.last = snapshot
    setHistoryRevision(value => value + 1)
  }, [loadComplete, pages])

  useEffect(() => {
    if (!loadComplete || !projectId || loadError || !canEdit || pages.length === 0) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      saveQueue.current = saveQueue.current.then(async () => {
        if (cancelled) return
        setSaving(true)
        setSaveError(null)
        try {
          const payload = await decodeApi(`/projects/${projectId}`, {
            method: 'PUT',
            body: JSON.stringify({
              name: projectName,
              description,
              workspace: workspace || null,
              workspace_id: workspaceId,
              expected_revision: documentRevisionRef.current,
              data: JSON.stringify({
                version: 1,
                revision: documentRevisionRef.current,
                pages,
                assets,
                revisions,
                comments,
                outputFormat,
              }),
            }),
          })
          const saved = getProjectFromPayload(payload)
          if (!cancelled) {
            documentRevisionRef.current = parseProjectDocument(saved.data).revision
            setLastSaved(saved.updated_at)
            setIsPublic(saved.is_public)
          }
        } catch (error) {
          if (!cancelled) setSaveError(error instanceof Error ? error.message : 'The latest changes could not be saved.')
        } finally {
          if (!cancelled) setSaving(false)
        }
      })
    }, 650)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [loadComplete, projectId, loadError, canEdit, projectName, description, workspace, workspaceId, pages, assets, revisions, comments, outputFormat])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const sectionNodes = useMemo(() => flattenSectionTree(sections), [sections])
  const selectedSection = findSectionInTree(sections, selectedId) ?? sectionNodes[0]?.section
  const visibleLayers = useMemo(() => {
    const term = search.trim().toLowerCase()
    return sectionNodes.filter(({ section }) =>
      section.label.toLowerCase().includes(term) ||
      section.title.toLowerCase().includes(term) ||
      section.kind.includes(term))
  }, [search, sectionNodes])

  const frameWidth = viewport === 'desktop' ? 920 : viewport === 'tablet' ? 680 : 390
  const generatedCode = codeTab === 'html' ? makeHtml(sections) : codeTab === 'jsx' ? makeJsx(sections) : makeCss()
  const selectedIndex = sections.findIndex(section => section.id === selectedId)
  const selectedNodeIndex = sectionNodes.findIndex(item => item.section.id === selectedId)
  const canUndo = historyRevision >= 0 && historyRef.current.index > 0
  const canRedo = historyRevision >= 0 && historyRef.current.index < historyRef.current.entries.length - 1

  const updateSelected = (changes: Partial<CanvasSection>) => {
    if (!canEdit || selectedSection?.locked) return
    setSections(current => updateSectionInTree(current, selectedId, section => ({ ...section, ...changes })))
  }

  const updateResponsiveSettings = (changes: ResponsiveSectionSettings) => {
    if (!selectedSection) return
    if (viewport === 'desktop') {
      updateSelected(changes)
      return
    }
    updateSelected({
      responsive: {
        ...selectedSection.responsive,
        [viewport]: {
          ...selectedSection.responsive?.[viewport],
          ...changes,
        },
      },
    })
  }

  const addSection = (kind: SectionKind, requestedIndex?: number, overrides: Partial<CanvasSection> = {}, parentId?: string) => {
    if (!canEdit) return
    const section = { ...makeSection(kind), ...overrides }
    const targetParentId = parentId ?? (
      requestedIndex === undefined && selectedSection && canContainChildren(selectedSection.kind)
        ? selectedSection.id
        : null
    )
    if (targetParentId) {
      const parent = findSectionInTree(sections, targetParentId)
      const parentNode = sectionNodes.find(item => item.section.id === targetParentId)
      if (!parent || !canContainChildren(parent.kind) || (parent.children?.length ?? 0) >= 100 || (parentNode?.depth ?? 0) >= 12) {
        setToast({ message: 'This component cannot contain more nested elements.', error: true })
        return
      }
      setSections(current => updateSectionInTree(current, targetParentId, item => ({
        ...item,
        children: [...(item.children ?? []), section],
      })))
    } else if (requestedIndex !== undefined) {
      const insertAt = Math.max(0, Math.min(sections.length, requestedIndex))
      setSections(current => [...current.slice(0, insertAt), section, ...current.slice(insertAt)])
    } else if (selectedSection) {
      const next = insertAfterSection(sections, selectedSection.id, section)
      setSections(next === sections ? [...sections, section] : next)
    } else {
      setSections(current => [...current, section])
    }
    setSelectedId(section.id)
    setLeftTab('layers')
    setToast({ message: `${section.label} added${targetParentId ? ' inside the selected component' : ' to the page'}.`, error: false })
  }

  const addComponent = (templateId: ComponentTemplateId) => {
    const component = makeComponent(templateId)
    addSection(component.kind, undefined, component)
  }

  const moveSelected = (offset: number) => {
    const currentNode = sectionNodes[selectedNodeIndex]
    const targetNode = sectionNodes[selectedNodeIndex + offset]
    if (!canEdit || selectedSection?.locked || !currentNode || !targetNode || currentNode.parentId !== targetNode.parentId) return
    setSections(current => reorderSiblingsInTree(current, currentNode.section.id, targetNode.section.id))
  }

  const handleSectionDragOver = (event: React.DragEvent<HTMLElement>) => {
    if (canEdit) event.preventDefault()
  }

  const handleSectionDrop = (event: React.DragEvent<HTMLElement>, targetId: string) => {
    if (!canEdit) return
    event.preventDefault()
    const componentTemplate = event.dataTransfer.getData('application/x-decode-component')
    if (isComponentTemplateId(componentTemplate)) {
      const component = makeComponent(componentTemplate)
      const target = findSectionInTree(sections, targetId)
      if (target && canContainChildren(target.kind)) {
        addSection(component.kind, undefined, component, targetId)
      } else {
        setSections(current => insertBeforeSection(current, targetId, component))
        setSelectedId(component.id)
        setLeftTab('layers')
        setToast({ message: `${component.label} added to the page.`, error: false })
      }
      return
    }
    const componentKind = event.dataTransfer.getData('application/x-decode-kind')
    if (isSectionKind(componentKind)) {
      const variantValue = event.dataTransfer.getData('application/x-decode-variant')
      const variantOverrides = SECTION_VARIANTS[componentKind]?.some(variant => variant.value === variantValue)
        ? { variant: variantValue }
        : {}
      const target = findSectionInTree(sections, targetId)
      if (target && canContainChildren(target.kind)) {
        addSection(componentKind, undefined, variantOverrides, targetId)
      } else {
        const section = { ...makeSection(componentKind), ...variantOverrides }
        setSections(current => insertBeforeSection(current, targetId, section))
        setSelectedId(section.id)
        setLeftTab('layers')
        setToast({ message: `${section.label} added to the page.`, error: false })
      }
      return
    }
    const sourceId = event.dataTransfer.getData('application/x-decode-section')
    if (sourceId) reorderSection(sourceId, targetId)
  }

  const handleLayerDragStart = (event: React.DragEvent<HTMLElement>, section: CanvasSection) => {
    if (!canEdit || section.locked) {
      event.preventDefault()
      return
    }
    event.dataTransfer.setData('application/x-decode-section', section.id)
    event.dataTransfer.effectAllowed = 'move'
  }

  const handlePaletteDragStart = (event: React.DragEvent<HTMLElement>, kind: SectionKind, variant?: string) => {
    if (!canEdit) {
      event.preventDefault()
      return
    }
    event.dataTransfer.setData('application/x-decode-kind', kind)
    if (variant) event.dataTransfer.setData('application/x-decode-variant', variant)
    event.dataTransfer.effectAllowed = 'copy'
  }

  const handleComponentPaletteDragStart = (event: React.DragEvent<HTMLElement>, templateId: ComponentTemplateId) => {
    if (!canEdit) {
      event.preventDefault()
      return
    }
    event.dataTransfer.setData('application/x-decode-component', templateId)
    event.dataTransfer.effectAllowed = 'copy'
  }

  const deleteSelected = () => {
    const removingRoot = sections.some(section => section.id === selectedId)
    if (!canEdit || !selectedSection || selectedSection.locked || sectionNodes.length <= 1 || (removingRoot && sections.length <= 1)) return
    const next = removeSectionFromTree(sections, selectedId)
    setSections(next)
    setSelectedId(flattenSectionTree(next)[Math.max(0, selectedNodeIndex - 1)]?.section.id ?? next[0].id)
    setToast({ message: 'Section removed.', error: false })
  }

  const duplicateSelected = () => {
    if (!canEdit || !selectedSection || selectedSection.locked) return
    const copy = cloneSectionTree(selectedSection)
    setSections(current => insertAfterSection(current, selectedSection.id, copy))
    setSelectedId(copy.id)
    setToast({ message: `${copy.label} duplicated.`, error: false })
  }

  const renameSection = (sectionId: string, label: string) => {
    const nextLabel = label.trim()
    if (!canEdit || !nextLabel) return
    setSections(current => updateSectionInTree(current, sectionId, section => ({ ...section, label: nextLabel })))
    setRenamingId(null)
  }

  const toggleLock = (section: CanvasSection) => {
    if (!canEdit) return
    setSections(current => updateSectionInTree(current, section.id, item => ({ ...item, locked: !item.locked })))
  }

  const reorderSection = (sourceId: string, targetId: string) => {
    if (!canEdit || sourceId === targetId) return
    const sourceNode = sectionNodes.find(item => item.section.id === sourceId)
    const targetNode = sectionNodes.find(item => item.section.id === targetId)
    if (!sourceNode || !targetNode || sourceNode.section.locked) return
    if (canContainChildren(targetNode.section.kind) && !sectionContainsId(sourceNode.section, targetId)) {
      setSections(current => updateSectionInTree(
        removeSectionFromTree(current, sourceId),
        targetId,
        target => ({ ...target, children: [...(target.children ?? []), sourceNode.section] }),
      ))
    } else if (sourceNode.parentId === targetNode.parentId) {
      setSections(current => reorderSiblingsInTree(current, sourceId, targetId))
    } else {
      setSections(current => insertAfterSection(removeSectionFromTree(current, sourceId), targetId, sourceNode.section))
    }
  }

  const moveHistory = (offset: -1 | 1) => {
    if (!canEdit) return
    const history = historyRef.current
    const targetIndex = history.index + offset
    if (targetIndex < 0 || targetIndex >= history.entries.length) return
    const snapshot = history.entries[targetIndex]
    const restoredPages = JSON.parse(snapshot) as SitePage[]
    const restoredActivePage = restoredPages.find(page => page.id === activePageId) ?? restoredPages[0]
    history.index = targetIndex
    history.skipSnapshot = snapshot
    setPages(restoredPages)
    setActivePageId(restoredActivePage.id)
    setSelectedId(restoredActivePage.sections[0]?.id ?? '')
    setHistoryRevision(value => value + 1)
  }

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      const target = event.target
      const isTyping = target instanceof HTMLElement &&
        (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      if (isTyping || !(event.ctrlKey || event.metaKey)) return
      if (event.key === 'Enter') {
        event.preventDefault()
        setMode(current => current === 'design' ? 'code' : 'design')
      } else if (event.key.toLowerCase() === 'z') {
        event.preventDefault()
        moveHistory(event.shiftKey ? 1 : -1)
      } else if (event.key.toLowerCase() === 'y') {
        event.preventDefault()
        moveHistory(1)
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [activePageId, canEdit, historyRevision])

  const addPage = () => {
    const name = newPageName.trim() || `Page ${pages.length + 1}`
    const page: SitePage = {
      id: `page-${Date.now()}`,
      name,
      sections: [makeSection('hero'), makeSection('story')],
    }
    setPages(current => [...current, page])
    setActivePageId(page.id)
    setSelectedId(page.sections[0].id)
    const query = new URLSearchParams(window.location.search)
    query.set('page', page.id)
    window.history.replaceState(null, '', `${window.location.pathname}?${query.toString()}`)
    setNewPageName('')
    setToast({ message: `${name} page added.`, error: false })
  }

  const deletePage = () => {
    if (pages.length <= 1 || !activePage) return
    const index = pages.findIndex(page => page.id === activePage.id)
    const nextPages = pages.filter(page => page.id !== activePage.id)
    const nextPage = nextPages[Math.max(0, index - 1)]
    setPages(nextPages)
    setActivePageId(nextPage.id)
    setSelectedId(nextPage.sections[0].id)
    const query = new URLSearchParams(window.location.search)
    query.set('page', nextPage.id)
    window.history.replaceState(null, '', `${window.location.pathname}?${query.toString()}`)
    setToast({ message: `${activePage.name} page removed.`, error: false })
  }

  const selectPage = (pageId: string) => {
    const page = pages.find(item => item.id === pageId)
    if (!page) return
    setActivePageId(page.id)
    setSelectedId(page.sections[0]?.id ?? '')
    const query = new URLSearchParams(window.location.search)
    query.set('page', page.id)
    window.history.replaceState(null, '', `${window.location.pathname}?${query.toString()}`)
  }

  const saveRevision = () => {
    if (!canEdit || pages.length === 0) return
    const revision: ProjectRevision = {
      id: `revision-${Date.now()}`,
      title: `Version ${revisions.length + 1}`,
      createdAt: new Date().toISOString(),
      pages: pages.map(page => ({ ...page, sections: page.sections.map(section => cloneSectionTree(section, false, false)) })),
    }
    setRevisions(current => [revision, ...current].slice(0, 30))
    setToast({ message: 'A version was saved to project history.', error: false })
  }

  const restoreRevision = (revision: ProjectRevision) => {
    if (!canEdit) return
    const backup: ProjectRevision = {
      id: `revision-${Date.now()}`,
      title: 'Before restore',
      createdAt: new Date().toISOString(),
      pages: pages.map(page => ({ ...page, sections: page.sections.map(section => cloneSectionTree(section, false, false)) })),
    }
    const restoredPages = revision.pages.map(page => ({ ...page, sections: page.sections.map(section => cloneSectionTree(section, false, false)) }))
    const restoredActivePage = restoredPages.find(page => page.id === activePageId) ?? restoredPages[0]
    setRevisions(current => [backup, ...current].slice(0, 30))
    setPages(restoredPages)
    setActivePageId(restoredActivePage.id)
    setSelectedId(restoredActivePage.sections[0]?.id ?? '')
    setToast({ message: `${revision.title} restored. Your previous version was saved to history.`, error: false })
  }

  const addComment = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const body = newComment.trim()
    if (!canEdit || !body) return
    const comment: ProjectComment = {
      id: crypto.randomUUID(),
      author: user?.name ?? user?.email ?? 'Workspace member',
      authorId: user?.id,
      body,
      createdAt: new Date().toISOString(),
    }
    setComments(current => [comment, ...current].slice(0, 100))
    setNewComment('')
    setToast({ message: 'Comment added to the project.', error: false })
  }

  const removeComment = (comment: ProjectComment) => {
    if (!canEdit || comment.authorId !== user?.id) return
    setComments(current => current.filter(item => item.id !== comment.id))
  }

  const togglePublicLink = async () => {
    if (!projectId) return
    const next = !isPublic
    try {
      const payload = await decodeApi(`/projects/${projectId}`, {
        method: 'PUT',
        body: JSON.stringify({ is_public: next }),
      })
      const saved = getProjectFromPayload(payload)
      setIsPublic(saved.is_public)
      setToast({ message: saved.is_public ? 'Public preview is now on.' : 'Public preview is now off.', error: false })
    } catch (error) {
      setToast({ message: error instanceof Error ? error.message : 'Sharing settings could not be updated.', error: true })
    }
  }

  const copyShareLink = async () => {
    if (!projectId || !isPublic) return
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/decode/share?project=${projectId}`)
      setToast({ message: 'Public preview link copied.', error: false })
    } catch {
      setToast({ message: 'Could not copy the link. Check clipboard permission in this browser.', error: true })
    }
  }

  const downloadHtml = () => {
    const filename = `${projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'decode-site'}.html`
    try {
      downloadText(filename, makeHtml(sections), 'text/html;charset=utf-8')
      setToast({ message: 'HTML file downloaded.', error: false })
    } catch (error) {
      setToast({ message: error instanceof Error ? error.message : 'The HTML file could not be downloaded.', error: true })
    }
  }

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(generatedCode)
      setToast({ message: `${codeTab.toUpperCase()} copied to the clipboard.`, error: false })
    } catch {
      setToast({ message: 'Could not copy code. Check clipboard permission in this browser.', error: true })
    }
  }

  const toggleVisibility = (section: CanvasSection) => {
    if (!canEdit) return
    setSections(current => updateSectionInTree(current, section.id, item => ({ ...item, visible: !item.visible })))
  }

  const iconForKind = (kind: SectionKind) => {
    const option = SECTION_OPTIONS.find(item => item.kind === kind)
    if (option) {
      const Icon = option.icon
      return <Icon size={14} />
    }
    return <Type size={14} />
  }
  const selectedResponsive = selectedSection ? getSectionResponsiveSettings(selectedSection, viewport) : {}
  const selectedReadOnly = !canEdit || Boolean(selectedSection?.locked)
  const paletteOptions = leftTab === 'elements' ? ELEMENT_OPTIONS : COMPONENT_OPTIONS
  const paletteQuery = search.trim().toLowerCase()
  const filteredPaletteOptions = paletteOptions.filter(option =>
    `${option.label} ${option.kind ?? option.componentId ?? ''}`.toLowerCase().includes(paletteQuery)
  )
  const filteredButtonVariants = leftTab === 'elements'
    ? (SECTION_VARIANTS.button ?? []).filter(variant => `button ${variant.label} ${variant.value}`.toLowerCase().includes(paletteQuery))
    : []
  const paletteCategories = Array.from(new Set(filteredPaletteOptions.map(option => option.category)))
  const downloadCurrentCode = () => {
    const extension = codeTab === 'jsx' ? 'tsx' : codeTab === 'css' ? 'css' : 'html'
    const mimeType = codeTab === 'css' ? 'text/css;charset=utf-8' : codeTab === 'html' ? 'text/html;charset=utf-8' : 'text/plain;charset=utf-8'
    downloadText(`decode-${activePage?.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'page'}.${extension}`, generatedCode, mimeType)
  }

  if (!loadComplete) {
    return <main className="decode-loading"><span className="decode-live-dot" />Loading project from your workspace…</main>
  }
  if (loadError || !projectId) {
    return (
      <main className="decode-error">
        <img className="decode-brand-mark" src="/tatemonos/decode/assets/images/decode-mark.svg" alt="" />
        <h1>Project could not be opened</h1>
        <p>{loadError ?? 'Open a project from your workspace before using the editor.'}</p>
        <Link className="decode-primary-button" href="/decode/projects"><ArrowLeft size={14} /> Back to projects</Link>
      </main>
    )
  }

  return (
    <main className="decode-app" data-theme={themeMode} style={{ '--decode-blue': accentColor } as React.CSSProperties}>
      <header className="decode-topbar">
        <Link className="decode-brand" href="/decode/projects">
          <img className="decode-brand-mark" src="/tatemonos/decode/assets/images/decode-mark.svg" alt="" />
          <span className="decode-brand-name">DeCode</span>
        </Link>
        <div className="decode-top-divider" />
        <div className="decode-project-name-wrap">
          <input
            aria-label="Project name"
            className="decode-project-name"
            disabled={!canEdit}
            maxLength={60}
            onChange={event => setProjectName(event.target.value)}
            value={projectName}
          />
          <span className="decode-workspace-name">{workspace || 'Personal workspace'}</span>
        </div>
        <div
          className={`decode-save-state${saveError ? ' is-error' : ''}`}
          role={saveError ? 'alert' : 'status'}
          title={lastSaved ? `Last saved ${formatDate(lastSaved)}` : undefined}
        >
          {saveError ? <X size={13} /> : saving ? <span className="decode-saving-dot" /> : <Check size={13} />}
          {saveError ? 'Save failed' : saving ? 'Saving' : 'Saved'}
        </div>
        <div className="decode-top-spacer" />
        <div className="decode-top-actions">
          <button
            className="decode-icon-button decode-theme-toggle"
            type="button"
            aria-label={`Switch to ${themeMode === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${themeMode === 'dark' ? 'light' : 'dark'} theme`}
            onClick={() => setThemeMode(current => current === 'dark' ? 'light' : 'dark')}
          >
            {themeMode === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
          <label className="decode-theme-picker" title="Accent theme">
            <Palette size={13} />
            <select aria-label="Accent theme" value={accentColor} onChange={event => setAccentColor(event.target.value)}>
              {EDITOR_THEMES.map(theme => <option key={theme.name} value={theme.color}>{theme.name}</option>)}
              {!EDITOR_THEMES.some(theme => theme.color === accentColor) && <option value={accentColor}>Custom</option>}
            </select>
          </label>
          <input
            className="decode-custom-accent"
            type="color"
            aria-label="Choose custom accent color"
            value={accentColor}
            onChange={event => setAccentColor(event.target.value)}
          />
          {canEdit && <button className="decode-text-button" type="button" onClick={saveRevision}><Star size={13} /> Save version</button>}
          {canEdit && <button className="decode-text-button" type="button" onClick={togglePublicLink}>
            <Globe2 size={13} /> {isPublic ? 'Shared' : 'Share'}
          </button>}
          {canEdit && isPublic && <button className="decode-icon-button" type="button" aria-label="Copy public preview link" onClick={copyShareLink}><Copy size={14} /></button>}
          <button aria-label="Export HTML" className="decode-primary-button" title="Export HTML" type="button" onClick={downloadHtml}><Download size={14} /> Export HTML</button>
          <button
            aria-label={leftPanelCollapsed ? 'Show layers panel' : 'Hide layers panel'}
            aria-pressed={!leftPanelCollapsed}
            className="decode-icon-button"
            title={leftPanelCollapsed ? 'Show layers panel' : 'Hide layers panel'}
            type="button"
            onClick={() => {
              if (window.matchMedia('(max-width: 700px)').matches) {
                setLeftPanelCollapsed(false)
                setMobilePanel(current => current === 'layers' ? null : 'layers')
              } else {
                setLeftPanelCollapsed(current => !current)
              }
            }}
          >
            <Layers3 size={16} />
          </button>
          <button
            aria-label={rightPanelCollapsed ? 'Show inspector panel' : 'Hide inspector panel'}
            aria-pressed={!rightPanelCollapsed}
            className="decode-icon-button"
            title={rightPanelCollapsed ? 'Show inspector panel' : 'Hide inspector panel'}
            type="button"
            onClick={() => {
              if (window.matchMedia('(max-width: 700px)').matches) {
                setRightPanelCollapsed(false)
                setMobilePanel(current => current === 'inspector' ? null : 'inspector')
              } else {
                setRightPanelCollapsed(current => !current)
              }
            }}
          >
            <Columns3 size={16} />
          </button>
        </div>
      </header>

      <div className="decode-modebar">
        <div className="decode-mode-tabs" role="tablist" aria-label="Editor mode">
          <button className={`decode-mode-tab${mode === 'design' ? ' is-active' : ''}`} role="tab" aria-selected={mode === 'design'} type="button" onClick={() => setMode('design')}>
            <MousePointer2 size={14} /> Design
          </button>
          <button className={`decode-mode-tab${mode === 'code' ? ' is-active' : ''}`} role="tab" aria-selected={mode === 'code'} type="button" onClick={() => setMode('code')}>
            <FileCode2 size={14} /> Code
          </button>
        </div>
        <div className="decode-mode-right">
          <button className="decode-toolbar-icon" type="button" aria-label="Undo" title="Undo (Ctrl/⌘ Z)" disabled={!canUndo || !canEdit} onClick={() => moveHistory(-1)}><Undo2 size={14} /></button>
          <button className="decode-toolbar-icon" type="button" aria-label="Redo" title="Redo (Ctrl/⌘ Shift Z)" disabled={!canRedo || !canEdit} onClick={() => moveHistory(1)}><Redo2 size={14} /></button>
          <span className="decode-live-tag"><span className="decode-live-dot" /> Live preview</span>
        </div>
      </div>

      {!canEdit && <div className="decode-readonly-note" role="status">View-only access. You can inspect the design and export its HTML.</div>}
      <div className={`decode-editor${canEdit ? '' : ' is-readonly'}${leftPanelCollapsed ? ' is-left-collapsed' : ''}${rightPanelCollapsed ? ' is-right-collapsed' : ''}`}>
        <aside className={`decode-sidebar decode-left-panel${mobilePanel === 'layers' ? ' is-mobile-open' : ''}`} aria-label="Page structure">
          <div className="decode-panel-heading">
            <div className="decode-panel-heading-content"><h2>Design workspace</h2><p>{sectionNodes.length} layers · {viewport}</p></div>
            <button className="decode-subtle-icon" type="button" aria-label="Open elements" onClick={() => setLeftTab('elements')}><Plus size={16} /></button>
          </div>
          <div className="decode-side-tabs" role="tablist" aria-label="Page panel">
            <button className={`decode-side-tab${leftTab === 'layers' ? ' is-active' : ''}`} role="tab" aria-selected={leftTab === 'layers'} type="button" onClick={() => setLeftTab('layers')}>Layers</button>
            <button className={`decode-side-tab${leftTab === 'elements' ? ' is-active' : ''}`} role="tab" aria-selected={leftTab === 'elements'} type="button" onClick={() => setLeftTab('elements')}>Elements</button>
            <button className={`decode-side-tab${leftTab === 'components' ? ' is-active' : ''}`} role="tab" aria-selected={leftTab === 'components'} type="button" onClick={() => setLeftTab('components')}>Components</button>
            <button className={`decode-side-tab${leftTab === 'assets' ? ' is-active' : ''}`} role="tab" aria-selected={leftTab === 'assets'} type="button" onClick={() => setLeftTab('assets')}>Assets</button>
            <button className={`decode-side-tab${leftTab === 'history' ? ' is-active' : ''}`} role="tab" aria-selected={leftTab === 'history'} type="button" onClick={() => setLeftTab('history')}>History</button>
            <button className={`decode-side-tab${leftTab === 'comments' ? ' is-active' : ''}`} role="tab" aria-selected={leftTab === 'comments'} type="button" onClick={() => setLeftTab('comments')}>Comments</button>
          </div>
          {leftTab === 'layers' ? (
            <>
              <label className="decode-search">
                <Type size={13} />
                <input aria-label="Search page layers" placeholder="Find a layer..." value={search} onChange={event => setSearch(event.target.value)} />
                {search && <button className="decode-subtle-icon" type="button" aria-label="Clear search" onClick={() => setSearch('')}><X size={13} /></button>}
              </label>
              <div className="decode-layer-list">
                {visibleLayers.length === 0 ? (
                  <p className="decode-empty-search">No layers match “{search}”.</p>
                ) : visibleLayers.map(({ section, depth }) => (
                  <div
                    className={`decode-layer-row${section.id === selectedId ? ' is-selected' : ''}${!section.visible ? ' decode-layer-hidden' : ''}`}
                    key={section.id}
                    style={{ paddingLeft: 8 + depth * 14 }}
                    draggable={canEdit && !section.locked}
                    onDragStart={event => handleLayerDragStart(event, section)}
                    onDragOver={handleSectionDragOver}
                    onDrop={event => handleSectionDrop(event, section.id)}
                  >
                    {renamingId === section.id ? (
                      <input
                        autoFocus
                        aria-label={`Rename ${section.label}`}
                        className="decode-layer-rename"
                        defaultValue={section.label}
                        maxLength={60}
                        onBlur={event => event.currentTarget.value.trim() ? renameSection(section.id, event.currentTarget.value) : setRenamingId(null)}
                        onKeyDown={event => {
                          if (event.key === 'Enter') event.currentTarget.blur()
                          if (event.key === 'Escape') setRenamingId(null)
                        }}
                      />
                    ) : (
                      <button
                        className="decode-layer-select"
                        type="button"
                        onClick={() => { setSelectedId(section.id); setMobilePanel(null) }}
                        onDoubleClick={() => canEdit && !section.locked && setRenamingId(section.id)}
                        title="Double-click to rename"
                      >
                        {iconForKind(section.kind)}
                        <span className="decode-layer-name">{section.label}</span>
                      </button>
                    )}
                    <span className="decode-layer-index">{String(sectionNodes.findIndex(item => item.section.id === section.id) + 1).padStart(2, '0')}</span>
                    <div className="decode-layer-actions">
                      <button className="decode-subtle-icon" type="button" aria-label={section.visible ? `Hide ${section.label}` : `Show ${section.label}`} title={section.visible ? 'Hide layer' : 'Show layer'} disabled={!canEdit} onClick={() => toggleVisibility(section)}>
                        {section.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                      </button>
                      <button className="decode-subtle-icon" type="button" aria-label={section.locked ? `Unlock ${section.label}` : `Lock ${section.label}`} title={section.locked ? 'Unlock layer' : 'Lock layer'} disabled={!canEdit} onClick={() => toggleLock(section)}>
                        {section.locked ? <LockKeyhole size={13} /> : <UnlockKeyhole size={13} />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="decode-sidebar-footnote">Drag to reorder · double-click a name to rename · use the eye and lock controls to manage a layer.</div>
            </>
          ) : leftTab === 'elements' || leftTab === 'components' ? (
            <>
              <label className="decode-search">
                <Search size={13} />
                <input
                  aria-label={leftTab === 'elements' ? 'Search elements' : 'Search components'}
                  placeholder={leftTab === 'elements' ? 'Search elements...' : 'Search components...'}
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                />
                {search && <button className="decode-subtle-icon" type="button" aria-label="Clear search" onClick={() => setSearch('')}><X size={13} /></button>}
              </label>
              <div className="decode-component-library">
                {paletteCategories.map(category => {
                  const options = filteredPaletteOptions.filter(option => option.category === category)
                  return (
                    <section className="decode-component-category" key={category}>
                      <h3>{category}</h3>
                      <div className="decode-insert-list">
                        {options.map(option => {
                          const Icon = option.icon
                          return (
                            <button
                              className="decode-insert-button"
                              key={option.id}
                              type="button"
                              draggable={canEdit}
                              onDragStart={event => {
                                if (option.kind) handlePaletteDragStart(event, option.kind)
                                else if (option.componentId) handleComponentPaletteDragStart(event, option.componentId)
                              }}
                              onClick={() => {
                                if (option.kind) addSection(option.kind)
                                else if (option.componentId) addComponent(option.componentId)
                              }}
                              disabled={!canEdit}
                            >
                              <Icon size={14} strokeWidth={1.7} /><span>{option.label}</span>
                            </button>
                          )
                        })}
                      </div>
                    </section>
                  )
                })}
                {filteredButtonVariants.length > 0 && (
                  <section className="decode-component-category">
                    <h3>Button variants</h3>
                    <div className="decode-element-variant-list">
                      {filteredButtonVariants.map(variant => (
                        <button
                          aria-label={`Add ${variant.label.toLowerCase()} button`}
                          className="decode-element-variant"
                          key={variant.value}
                          type="button"
                          draggable={canEdit}
                          onDragStart={event => handlePaletteDragStart(event, 'button', variant.value)}
                          onClick={() => addSection('button', undefined, { variant: variant.value })}
                          disabled={!canEdit}
                        >
                          <span className={`decode-element-variant-preview is-${variant.value}`}>Button</span>
                          <span className="decode-element-variant-label">{variant.label}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
                {filteredPaletteOptions.length === 0 && filteredButtonVariants.length === 0 && (
                  <p className="decode-panel-empty">No {leftTab} match “{search}”.</p>
                )}
              </div>
              <div className="decode-sidebar-footnote">
                {leftTab === 'elements'
                  ? 'Each element is a single editable node. Button variants are independent elements.'
                  : 'Components are grouped layouts. Select and edit each child in Layers or on the canvas.'}
              </div>
            </>
          ) : leftTab === 'assets' ? (
            <div className="decode-side-scroll">
              <p className="decode-panel-intro">Reuse project images in your design. Insert adds a fully editable image layer.</p>
              {assets.length ? (
                <div className="decode-asset-library">
                  {assets.map(asset => (
                    <article className="decode-asset-card" key={asset.id}>
                      <img src={asset.dataUrl} alt={asset.name} />
                      <div><strong>{asset.name}</strong><span>{asset.mimeType}</span></div>
                      <button className="decode-outline-button" type="button" disabled={!canEdit} onClick={() => addSection('image', undefined, { title: asset.name, imageUrl: asset.dataUrl, imageAlt: asset.name })}>Insert</button>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="decode-panel-empty"><Image size={20} /><p>No project images yet.</p><Link className="decode-outline-button" href="/decode/assets">Open asset manager <ArrowRight size={12} /></Link></div>
              )}
            </div>
          ) : leftTab === 'history' ? (
            <div className="decode-side-scroll">
              <p className="decode-panel-intro">Saved versions preserve your page structure and section content.</p>
              {revisions.length ? revisions.map(revision => (
                <article className="decode-history-card" key={revision.id}>
                  <div><strong>{revision.title}</strong><p>{formatDate(revision.createdAt)} · {revision.pages.length} {revision.pages.length === 1 ? 'page' : 'pages'}</p></div>
                  <button className="decode-outline-button" type="button" disabled={!canEdit} onClick={() => restoreRevision(revision)}>Restore</button>
                </article>
              )) : <p className="decode-panel-empty">No saved versions yet. Use “Save version” before making a major change.</p>}
            </div>
          ) : (
            <div className="decode-side-scroll">
              <form className="decode-comment-form" onSubmit={addComment}>
                <label htmlFor="decode-new-comment">Add a project comment</label>
                <textarea id="decode-new-comment" maxLength={1000} placeholder="Share a note with your workspace…" value={newComment} onChange={event => setNewComment(event.target.value)} />
                <button className="decode-outline-button" type="submit" disabled={!canEdit || !newComment.trim()}>Add comment</button>
              </form>
              {comments.length ? comments.map(comment => (
                <article className="decode-comment-card" key={comment.id}>
                  <div className="decode-comment-meta"><strong>{comment.author}</strong><time dateTime={comment.createdAt}>{formatDate(comment.createdAt)}</time>
                    {comment.authorId === user?.id && <button className="decode-subtle-icon" type="button" aria-label="Remove your comment" onClick={() => removeComment(comment)}><Trash2 size={12} /></button>}
                  </div>
                  <p>{comment.body}</p>
                </article>
              )) : <p className="decode-panel-empty">No comments yet. Add the first note for your team.</p>}
            </div>
          )}
        </aside>

        <section className="decode-workspace" aria-label={mode === 'design' ? 'Design canvas' : 'Generated code'}>
          <div className="decode-canvas-toolbar">
            <div className="decode-page-controls">
              <label className="decode-page-select-label" htmlFor="decode-page-select">Page</label>
                <select id="decode-page-select" className="decode-page-select" value={activePage?.id ?? ''} onChange={event => selectPage(event.target.value)}>
                {pages.map(page => <option key={page.id} value={page.id}>{page.name}</option>)}
              </select>
              <input
                aria-label="New page name"
                className="decode-new-page-name"
                disabled={!canEdit}
                maxLength={40}
                placeholder="New page name"
                value={newPageName}
                onChange={event => setNewPageName(event.target.value)}
                onKeyDown={event => { if (event.key === 'Enter') addPage() }}
              />
              <button className="decode-subtle-icon" type="button" aria-label="Add page" title="Add page" disabled={!canEdit} onClick={addPage}><Plus size={15} /></button>
              <button className="decode-subtle-icon" type="button" aria-label={`Delete ${activePage?.name ?? 'page'}`} title="Delete page" disabled={!canEdit || pages.length <= 1} onClick={deletePage}><Trash2 size={14} /></button>
            </div>
            <div className="decode-canvas-controls">
              <div className="decode-viewport-group" role="group" aria-label="Preview width">
                <button className={`decode-viewport-button${viewport === 'desktop' ? ' is-active' : ''}`} type="button" aria-label="Desktop preview" aria-pressed={viewport === 'desktop'} onClick={() => setViewport('desktop')}><Monitor size={14} /></button>
                <button className={`decode-viewport-button${viewport === 'tablet' ? ' is-active' : ''}`} type="button" aria-label="Tablet preview" aria-pressed={viewport === 'tablet'} onClick={() => setViewport('tablet')}><Tablet size={14} /></button>
                <button className={`decode-viewport-button${viewport === 'mobile' ? ' is-active' : ''}`} type="button" aria-label="Mobile preview" aria-pressed={viewport === 'mobile'} onClick={() => setViewport('mobile')}><Smartphone size={14} /></button>
              </div>
              <span className="decode-viewport-label">{frameWidth} px</span>
            </div>
          </div>
          <div className={`decode-canvas-scroll${mode === 'code' ? ' is-code' : ''}`}>
            {mode === 'design' ? (
              <div className="decode-frame-wrap" style={{ width: frameWidth, maxWidth: '100%' }}>
                <div className="decode-frame-meta">
                  <span><span className="decode-live-dot" /> {viewport} preview</span>
                  <span className="decode-frame-dimensions">{frameWidth} × auto</span>
                </div>
                <div className="decode-page-frame">
                  {sections.filter(section => section.visible && !getSectionResponsiveSettings(section, viewport).hidden).map(section => (
                    <div
                      className="decode-drag-layer"
                      key={section.id}
                      draggable={canEdit && !section.locked}
                      onDragStart={event => handleLayerDragStart(event, section)}
                      onDragOver={handleSectionDragOver}
                      onDrop={event => handleSectionDrop(event, section.id)}
                    >
                      <CanvasSectionView
                        section={section}
                        selected={section.id === selectedId}
                        onSelect={() => setSelectedId(section.id)}
                        viewport={viewport}
                        selectedId={selectedId}
                        onSelectSection={setSelectedId}
                        onSectionDragStart={handleLayerDragStart}
                        onSectionDragOver={handleSectionDragOver}
                        onSectionDrop={handleSectionDrop}
                        canEdit={canEdit}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="decode-code-card">
                <div className="decode-code-header">
                  <div className="decode-code-tabs" role="tablist" aria-label="Generated file">
                    <button className={`decode-code-tab${codeTab === 'jsx' ? ' is-active' : ''}`} role="tab" aria-selected={codeTab === 'jsx'} type="button" onClick={() => setCodeTab('jsx')}><FileCode2 size={13} /> JSX</button>
                    <button className={`decode-code-tab${codeTab === 'css' ? ' is-active' : ''}`} role="tab" aria-selected={codeTab === 'css'} type="button" onClick={() => setCodeTab('css')}><Columns3 size={13} /> CSS</button>
                    <button className={`decode-code-tab${codeTab === 'html' ? ' is-active' : ''}`} role="tab" aria-selected={codeTab === 'html'} type="button" onClick={() => setCodeTab('html')}><Globe2 size={13} /> HTML</button>
                  </div>
                  <div className="decode-code-filename">{codeTab === 'jsx' ? 'page.tsx' : codeTab === 'css' ? 'page.css' : 'index.html'} <button className="decode-outline-button" type="button" onClick={copyCode}><Copy size={12} /> Copy</button><button className="decode-outline-button" type="button" onClick={downloadCurrentCode}><Download size={12} /> Download</button></div>
                </div>
                <pre className="decode-code-block"><code>{highlightGeneratedCode(generatedCode)}</code></pre>
              </div>
            )}
          </div>
        </section>

        <aside className={`decode-sidebar decode-right-panel${mobilePanel === 'inspector' ? ' is-mobile-open' : ''}`} aria-label="Section inspector">
          <div className="decode-panel-heading">
            <div className="decode-panel-heading-content"><h2>Inspector</h2><p>{selectedSection?.label ?? 'Select a layer'}</p></div>
            <button className="decode-subtle-icon" type="button" aria-label={selectedSection?.visible ? 'Hide section' : 'Show section'} onClick={() => selectedSection && toggleVisibility(selectedSection)}>
              {selectedSection?.visible ? <Eye size={15} /> : <EyeOff size={15} />}
            </button>
          </div>
          {selectedSection ? (
            <>
              <div className="decode-inspector-tabs" role="tablist" aria-label="Inspector properties">
                {([
                  ['content', 'Content'],
                  ['layout', 'Layout'],
                  ['style', 'Style'],
                  ['responsive', 'Responsive'],
                  ['effects', 'Effects'],
                  ['interactions', 'Links'],
                ] as const).map(([tab, label]) => (
                  <button
                    className={`decode-inspector-tab${inspectorTab === tab ? ' is-active' : ''}`}
                    key={tab}
                    role="tab"
                    aria-selected={inspectorTab === tab}
                    type="button"
                    onClick={() => setInspectorTab(tab)}
                  >{label}</button>
                ))}
              </div>
              {selectedSection.locked && <div className="decode-lock-note"><LockKeyhole size={13} /> This layer is locked. Unlock it in Layers to edit.</div>}
              <div className="decode-inspector-scroll">
                {inspectorTab === 'content' && (
                  <>
                    <div className="decode-inspector-section">
                      <div className="decode-inspector-label">Content <span><Layers3 size={12} /> {selectedSection.kind}</span></div>
                      <label className="decode-field-label" htmlFor="decode-layer-name">Layer name</label>
                      <input id="decode-layer-name" className="decode-input" maxLength={60} disabled={selectedReadOnly} value={selectedSection.label} onChange={event => updateSelected({ label: event.target.value })} />
                      {SECTION_VARIANTS[selectedSection.kind] && (
                        <>
                          <label className="decode-field-label" htmlFor="decode-variant">{selectedSection.kind === 'button' ? 'Button variant' : 'Component variant'}</label>
                          <select id="decode-variant" className="decode-select" disabled={selectedReadOnly} value={selectedSection.variant ?? SECTION_VARIANTS[selectedSection.kind]?.[0].value ?? ''} onChange={event => updateSelected({ variant: event.target.value })}>
                            {SECTION_VARIANTS[selectedSection.kind]?.map(variant => <option key={variant.value} value={variant.value}>{variant.label}</option>)}
                          </select>
                        </>
                      )}
                      {!(canContainChildren(selectedSection.kind) && Boolean(selectedSection.children?.length)) && (
                        <>
                          <label className="decode-field-label" htmlFor="decode-title">
                            {selectedSection.kind === 'heading' ? 'Heading text' : selectedSection.kind === 'text' ? 'Text content' : 'Title / text'}
                          </label>
                          <textarea id="decode-title" className="decode-textarea" maxLength={140} disabled={selectedReadOnly} value={selectedSection.title} onChange={event => updateSelected({ title: event.target.value })} />
                          {selectedSection.kind !== 'nav' &&
                            selectedSection.kind !== 'divider' &&
                            selectedSection.kind !== 'heading' &&
                            selectedSection.kind !== 'text' &&
                            (!['button', 'image'].includes(selectedSection.kind) || Boolean(selectedSection.body)) &&
                            (!canContainChildren(selectedSection.kind) || !selectedSection.children?.length) && (
                              <>
                                <label className="decode-field-label" htmlFor="decode-body">Supporting text</label>
                                <textarea id="decode-body" className="decode-textarea" maxLength={1000} rows={selectedSection.kind === 'list' ? 5 : 3} disabled={selectedReadOnly} value={selectedSection.body} onChange={event => updateSelected({ body: event.target.value })} />
                              </>
                            )}
                        </>
                      )}
                    </div>
                    {(selectedSection.kind === 'hero' || selectedSection.kind === 'image') && (
                  <div className="decode-inspector-section">
                    <div className="decode-inspector-label">Media <span>{assets.length} project images</span></div>
                    <label className="decode-field-label" htmlFor="decode-image-asset">Choose image</label>
                    <select
                      id="decode-image-asset"
                      className="decode-asset-select"
                      disabled={selectedReadOnly}
                      value={selectedSection.imageUrl ?? ''}
                      onChange={event => {
                        const asset = assets.find(item => item.dataUrl === event.target.value)
                        updateSelected({
                          imageUrl: event.target.value || undefined,
                          imageAlt: asset?.name ?? (event.target.value ? selectedSection.imageAlt : undefined),
                        })
                      }}
                    >
                      <option value="">Use the illustration</option>
                      {selectedSection.imageUrl && !assets.some(asset => asset.dataUrl === selectedSection.imageUrl) && <option value={selectedSection.imageUrl}>Current image</option>}
                      {assets.map(asset => <option key={asset.id} value={asset.dataUrl}>{asset.name}</option>)}
                    </select>
                    {selectedSection.imageUrl && (
                      <>
                        <label className="decode-field-label" htmlFor="decode-image-alt">Image description</label>
                        <input id="decode-image-alt" className="decode-asset-select" maxLength={160} value={selectedSection.imageAlt ?? ''} onChange={event => updateSelected({ imageAlt: event.target.value })} />
                      </>
                    )}
                    {!assets.length && <Link className="decode-outline-button" href="/decode/assets">Add project images <ArrowRight size={12} /></Link>}
                  </div>
                )}
                  </>
                )}
                {inspectorTab === 'layout' && (
                  <div className="decode-inspector-section">
                    <div className="decode-inspector-label">Layout <span>{viewport}</span></div>
                    <label className="decode-field-label" htmlFor="decode-padding">Section padding</label>
                    <div className="decode-range-row">
                      <input id="decode-padding" type="range" min="0" max="160" step="4" disabled={selectedReadOnly} value={selectedResponsive.padding ?? selectedSection.padding ?? 56} onChange={event => updateResponsiveSettings({ padding: Number(event.target.value) })} />
                      <span className="decode-range-value">{selectedResponsive.padding ?? selectedSection.padding ?? 56}px</span>
                    </div>
                    <label className="decode-field-label" htmlFor="decode-max-width">Content max width</label>
                    <div className="decode-range-row">
                      <input id="decode-max-width" type="range" min="320" max="1600" step="40" disabled={selectedReadOnly} value={selectedSection.maxWidth ?? 1120} onChange={event => updateSelected({ maxWidth: Number(event.target.value) })} />
                      <span className="decode-range-value">{selectedSection.maxWidth ?? 1120}px</span>
                    </div>
                    {(selectedSection.kind === 'gallery' || selectedSection.kind === 'list') && (
                      <>
                        <label className="decode-field-label" htmlFor="decode-columns">Columns</label>
                        <select id="decode-columns" className="decode-select" disabled={selectedReadOnly} value={selectedResponsive.columns ?? selectedSection.columns ?? 3} onChange={event => updateResponsiveSettings({ columns: Number(event.target.value) })}>
                          {[1, 2, 3, 4].map(count => <option key={count} value={count}>{count} columns</option>)}
                        </select>
                      </>
                    )}
                    <label className="decode-field-label" htmlFor="decode-gap">Grid gap</label>
                    <div className="decode-range-row">
                      <input id="decode-gap" type="range" min="0" max="64" step="2" disabled={selectedReadOnly} value={selectedSection.gap ?? 16} onChange={event => updateSelected({ gap: Number(event.target.value) })} />
                      <span className="decode-range-value">{selectedSection.gap ?? 16}px</span>
                    </div>
                  </div>
                )}
                {inspectorTab === 'style' && (
                  <>
                    <div className="decode-inspector-section">
                      <div className="decode-inspector-label">Appearance</div>
                      <label className="decode-field-label" htmlFor="decode-background">Background color</label>
                      <div className="decode-color-control">
                        <input id="decode-background" type="color" disabled={selectedReadOnly} value={selectedSection.background} onChange={event => updateSelected({ background: event.target.value })} />
                        <code>{selectedSection.background.toUpperCase()}</code>
                      </div>
                      <label className="decode-field-label" htmlFor="decode-accent">Accent color</label>
                      <div className="decode-color-control">
                        <input id="decode-accent" type="color" disabled={selectedReadOnly} value={selectedSection.accent} onChange={event => updateSelected({ accent: event.target.value })} />
                        <code>{selectedSection.accent.toUpperCase()}</code>
                      </div>
                      <label className="decode-field-label" htmlFor="decode-radius">Corner radius</label>
                      <div className="decode-range-row">
                        <input id="decode-radius" type="range" min="0" max="64" step="2" disabled={selectedReadOnly} value={selectedSection.radius ?? 0} onChange={event => updateSelected({ radius: Number(event.target.value) })} />
                        <span className="decode-range-value">{selectedSection.radius ?? 0}px</span>
                      </div>
                    </div>
                    <div className="decode-inspector-section">
                      <div className="decode-inspector-label">Typography <span>{selectedResponsive.fontSize ?? selectedSection.fontSize}px</span></div>
                      <label className="decode-field-label" htmlFor="decode-size">Heading size</label>
                      <div className="decode-range-row">
                        <input id="decode-size" type="range" min="12" max="100" step="1" disabled={selectedReadOnly} value={selectedResponsive.fontSize ?? selectedSection.fontSize} onChange={event => updateResponsiveSettings({ fontSize: Number(event.target.value) })} />
                        <span className="decode-range-value">{selectedResponsive.fontSize ?? selectedSection.fontSize}px</span>
                      </div>
                      <label className="decode-field-label" htmlFor="decode-font">Font family</label>
                      <select id="decode-font" className="decode-select" disabled={selectedReadOnly} value={selectedSection.fontFamily ?? 'sans'} onChange={event => {
                        const value = event.target.value
                        if (value === 'sans' || value === 'serif' || value === 'mono') updateSelected({ fontFamily: value })
                      }}>
                        <option value="sans">Sans serif</option><option value="serif">Serif</option><option value="mono">Monospace</option>
                      </select>
                      <label className="decode-field-label" htmlFor="decode-weight">Font weight</label>
                      <div className="decode-range-row">
                        <input id="decode-weight" type="range" min="300" max="900" step="100" disabled={selectedReadOnly} value={selectedSection.fontWeight ?? 600} onChange={event => updateSelected({ fontWeight: Number(event.target.value) })} />
                        <span className="decode-range-value">{selectedSection.fontWeight ?? 600}</span>
                      </div>
                      <label className="decode-field-label">Text alignment</label>
                      <div className="decode-align-control" role="group" aria-label="Text alignment">
                        {(['left', 'center', 'right', 'justify'] as const).map(align => (
                          <button key={align} className={selectedSection.align === align ? 'is-active' : ''} type="button" disabled={selectedReadOnly} aria-label={`Align ${align}`} aria-pressed={selectedSection.align === align} onClick={() => updateSelected({ align })}>{align.slice(0, 1).toUpperCase()}</button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
                {inspectorTab === 'responsive' && (
                  <div className="decode-inspector-section">
                    <div className="decode-inspector-label">Breakpoint overrides <span>{viewport}</span></div>
                    <p className="decode-panel-intro">Choose a device above, then adjust this layer without changing its desktop layout.</p>
                    <label className="decode-field-label" htmlFor="decode-responsive-size">Font size</label>
                    <div className="decode-range-row">
                      <input id="decode-responsive-size" type="range" min="12" max="100" step="1" disabled={selectedReadOnly} value={selectedResponsive.fontSize ?? selectedSection.fontSize} onChange={event => updateResponsiveSettings({ fontSize: Number(event.target.value) })} />
                      <span className="decode-range-value">{selectedResponsive.fontSize ?? selectedSection.fontSize}px</span>
                    </div>
                    <label className="decode-field-label" htmlFor="decode-responsive-padding">Padding</label>
                    <div className="decode-range-row">
                      <input id="decode-responsive-padding" type="range" min="0" max="160" step="4" disabled={selectedReadOnly} value={selectedResponsive.padding ?? selectedSection.padding ?? 56} onChange={event => updateResponsiveSettings({ padding: Number(event.target.value) })} />
                      <span className="decode-range-value">{selectedResponsive.padding ?? selectedSection.padding ?? 56}px</span>
                    </div>
                    {(selectedSection.kind === 'gallery' || selectedSection.kind === 'list') && (
                      <>
                        <label className="decode-field-label" htmlFor="decode-responsive-columns">Columns</label>
                        <select id="decode-responsive-columns" className="decode-select" disabled={selectedReadOnly} value={selectedResponsive.columns ?? selectedSection.columns ?? 3} onChange={event => updateResponsiveSettings({ columns: Number(event.target.value) })}>
                          {[1, 2, 3, 4].map(count => <option key={count} value={count}>{count}</option>)}
                        </select>
                      </>
                    )}
                    <label className="decode-responsive-toggle">
                      <input
                        type="checkbox"
                        disabled={selectedReadOnly}
                        checked={viewport === 'desktop' ? !selectedSection.visible : Boolean(selectedResponsive.hidden)}
                        onChange={event => viewport === 'desktop'
                          ? updateSelected({ visible: !event.target.checked })
                          : updateResponsiveSettings({ hidden: event.target.checked })}
                      />
                      Hide layer on {viewport}
                    </label>
                    {viewport === 'desktop' && <p className="decode-panel-intro">Desktop visibility is controlled by the eye button in Layers.</p>}
                  </div>
                )}
                {inspectorTab === 'effects' && (
                  <div className="decode-inspector-section">
                    <div className="decode-inspector-label">Motion and effects</div>
                    <label className="decode-field-label" htmlFor="decode-animation">Entrance animation</label>
                    <select id="decode-animation" className="decode-select" disabled={selectedReadOnly} value={selectedSection.animation ?? 'none'} onChange={event => {
                      const value = event.target.value
                      if (value === 'none' || value === 'fade' || value === 'rise' || value === 'scale') updateSelected({ animation: value })
                    }}>
                      <option value="none">None</option><option value="fade">Fade in</option><option value="rise">Rise in</option><option value="scale">Scale in</option>
                    </select>
                    <label className="decode-field-label" htmlFor="decode-opacity">Opacity</label>
                    <div className="decode-range-row">
                      <input id="decode-opacity" type="range" min="0.1" max="1" step="0.05" disabled={selectedReadOnly} value={selectedSection.opacity ?? 1} onChange={event => updateSelected({ opacity: Number(event.target.value) })} />
                      <span className="decode-range-value">{Math.round((selectedSection.opacity ?? 1) * 100)}%</span>
                    </div>
                    <label className="decode-responsive-toggle"><input type="checkbox" disabled={selectedReadOnly} checked={selectedSection.shadow ?? false} onChange={event => updateSelected({ shadow: event.target.checked })} /> Drop shadow</label>
                  </div>
                )}
                {inspectorTab === 'interactions' && (
                  <div className="decode-inspector-section">
                    <div className="decode-inspector-label">Links and actions</div>
                    {(selectedSection.kind === 'button' || selectedSection.kind === 'cta') && (
                      <>
                        <label className="decode-field-label" htmlFor="decode-link">Link destination</label>
                        <input id="decode-link" className="decode-input" disabled={selectedReadOnly} maxLength={2048} placeholder="/contact or https://…" value={selectedSection.href ?? ''} onChange={event => {
                          const value = event.target.value
                          if (isSafeLinkUrl(value)) updateSelected({ href: value })
                          else setToast({ message: 'Use a safe http(s), mailto, tel, fragment, or relative link.', error: true })
                        }} />
                      </>
                    )}
                    {selectedSection.kind === 'video' && (
                      <>
                        <label className="decode-field-label" htmlFor="decode-video-url">Video link</label>
                        <input id="decode-video-url" className="decode-input" disabled={selectedReadOnly} maxLength={2048} placeholder="https://…" value={selectedSection.videoUrl ?? ''} onChange={event => {
                          const value = event.target.value
                          if (isSafeLinkUrl(value)) updateSelected({ videoUrl: value })
                          else setToast({ message: 'Video links must use http(s).', error: true })
                        }} />
                      </>
                    )}
                    <p className="decode-panel-intro">Links are checked before saving and generated code escapes user content.</p>
                  </div>
                )}
              </div>
              <div className="decode-inspector-actions">
                <button className="decode-outline-button" type="button" aria-label="Move layer up" title="Move layer up" disabled={selectedReadOnly || selectedNodeIndex <= 0 || sectionNodes[selectedNodeIndex - 1]?.parentId !== sectionNodes[selectedNodeIndex]?.parentId} onClick={() => moveSelected(-1)}><ArrowUp size={12} /></button>
                <button className="decode-outline-button" type="button" aria-label="Move layer down" title="Move layer down" disabled={selectedReadOnly || selectedNodeIndex >= sectionNodes.length - 1 || sectionNodes[selectedNodeIndex + 1]?.parentId !== sectionNodes[selectedNodeIndex]?.parentId} onClick={() => moveSelected(1)}><ArrowDown size={12} /></button>
                <button className="decode-outline-button" type="button" disabled={selectedReadOnly} onClick={duplicateSelected}><Copy size={12} /> Duplicate</button>
                <button className="decode-outline-button is-danger" type="button" disabled={sectionNodes.length <= 1 || selectedReadOnly} onClick={deleteSelected}><Trash2 size={12} /> Remove</button>
                <button className="decode-outline-button" type="button" onClick={() => setMobilePanel(null)}><Check size={12} /> Done</button>
              </div>
              <div className="decode-page-info"><span>Page</span><strong>{activePage?.name ?? 'Page'} / {selectedSection.label}</strong></div>
            </>
          ) : (
            <div className="decode-empty-state"><Layers3 size={22} />Select a layer to edit its properties.</div>
          )}
        </aside>
      </div>

      {toast && <div className={`decode-toast${toast.error ? ' is-error' : ''}`} role="status">{toast.error ? <X size={14} /> : <Check size={14} />}{toast.message}</div>}
    </main>
  )
}
/* @arkzen:web:page:editor:end */

/* @arkzen:web:page:index */
/* @arkzen:web:page:layout:guest */
const DecodeLandingPage = () => (
  <main className="dc-landing">
    <header className="dc-landing-header">
      <Link className="dc-brand" href="/decode"><img src="/tatemonos/decode/assets/images/decode-mark.svg" alt="" /><span>DeCode</span></Link>
      <nav aria-label="Main navigation"><Link href="/decode/templates">Templates</Link><Link href="/decode/login">Sign in</Link></nav>
      <Link className="dc-primary-button" href="/decode/register">Create account <ArrowRight size={14} /></Link>
    </header>
    <section className="dc-landing-hero" aria-label="Design and code in one workspace">
      <div className="dc-landing-intro">
        <p className="dc-kicker">DESIGN TO CODE, WITHOUT THE HANDOFF</p>
        <h1>Design the page.<br />Own the code.</h1>
      </div>
      <div className="dc-landing-summary">
        <p>Build your page in a visual editor, then take the real React, CSS, or HTML with you.</p>
        <div className="dc-heading-actions">
          <Link className="dc-primary-button" href="/decode/register">Start designing <ArrowRight size={14} /></Link>
          <Link className="dc-landing-text-link" href="/decode/templates">Explore templates <ArrowRight size={14} /></Link>
        </div>
      </div>
      <img className="dc-landing-preview" src="/tatemonos/decode/assets/images/landing-canvas.svg" alt="DeCode's editor showing a page canvas with section controls" />
    </section>
    <section className="dc-landing-process" aria-label="How a page takes shape">
      <div className="dc-landing-process-heading">
        <p className="dc-kicker">A SIMPLE WORKFLOW</p>
        <h2>From first draft to files you can use.</h2>
      </div>
      <p><strong><span>01</span>Arrange</strong>Put sections in the order your page needs.</p>
      <p><strong><span>02</span>Refine</strong>Tune copy, color, alignment, and type scale.</p>
      <p><strong><span>03</span>Export</strong>Copy the source or download your finished HTML.</p>
    </section>
  </main>
)
/* @arkzen:web:page:index:end */

/* @arkzen:web:page:projects */
/* @arkzen:web:page:layout:+auth */
const DecodeProjectsPage = () => {
  const [projects, setProjects] = useState<DecodeProject[]>([])
  const [search, setSearch] = useState('')
  const [workspaceFilter, setWorkspaceFilter] = useState('all')
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | 'private' | 'public'>('all')
  const [sortMode, setSortMode] = useState<'updated' | 'created' | 'name'>('updated')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const queryWorkspace = new URLSearchParams(window.location.search).get('workspace')
    Promise.all([decodeApi('/projects'), loadDecodeWorkspaces()])
      .then(([payload, workspaces]) => {
        if (!active) return
        const preferred = queryWorkspace ?? window.localStorage.getItem('decode:workspace') ?? 'all'
        const valid = preferred === 'all' || preferred === 'personal'
          || workspaces.some(workspace => String(workspace.id) === preferred)
        const selected = valid ? preferred : 'all'
        setWorkspaceFilter(selected)
        window.localStorage.setItem('decode:workspace', selected)
        setProjects(getProjectsFromPayload(payload))
      })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Projects could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const createProject = async () => {
    setBusy(true)
    setError(null)
    try {
      const workspaceId = workspaceFilter === 'personal' || workspaceFilter === 'all'
        ? null
        : Number(workspaceFilter)
      const project = await createDecodeProject(TEMPLATES[0], 'Untitled project', workspaceId)
      window.location.assign(`/decode/editor?project=${project.id}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'A new project could not be created.')
      setBusy(false)
    }
  }

  const deleteProject = async (project: DecodeProject) => {
    if (!window.confirm(`Delete “${project.name}”? This cannot be undone.`)) return
    setError(null)
    try {
      await decodeApi(`/projects/${project.id}`, { method: 'DELETE' })
      setProjects(current => current.filter(item => item.id !== project.id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The project could not be deleted.')
    }
  }

  const duplicateProject = async (project: DecodeProject) => {
    setBusy(true)
    setError(null)
    try {
      const document = parseProjectDocument(project.data)
      const copy = await decodeApi('/projects', {
        method: 'POST',
        body: JSON.stringify({
          name: `${project.name} copy`.slice(0, 80),
          description: project.description,
          workspace: null,
          workspace_id: project.workspace_id,
          data: JSON.stringify({ ...document, revisions: [], comments: [] }),
          is_public: false,
        }),
      })
      const created = getProjectFromPayload(copy)
      setProjects(current => [created, ...current])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The project could not be duplicated.')
    } finally {
      setBusy(false)
    }
  }

  const toggleProjectShare = async (project: DecodeProject) => {
    if (project.can_edit === false) return
    setError(null)
    try {
      const payload = await decodeApi(`/projects/${project.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_public: !project.is_public }),
      })
      const updated = getProjectFromPayload(payload)
      setProjects(current => current.map(item => item.id === updated.id ? updated : item))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The sharing setting could not be changed.')
    }
  }

  const exportProject = (project: DecodeProject) => {
    try {
      const document = parseProjectDocument(project.data)
      const contents = JSON.stringify({
        format: 'decode-project',
        version: 1,
        name: project.name,
        description: project.description,
        document,
      }, null, 2)
      downloadText(`${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'decode-project'}.decode.json`, contents, 'application/json;charset=utf-8')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The project could not be exported.')
    }
  }

  const importProject = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    if (file.size > 6_000_000) {
      setError('Project files must be 6 MB or smaller.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const raw: unknown = JSON.parse(await file.text())
      if (!isRecord(raw) || raw.format !== 'decode-project' || raw.version !== 1 || typeof raw.name !== 'string' || !isRecord(raw.document)) {
        throw new Error('Choose a valid DeCode project export.')
      }
      const name = raw.name.trim().slice(0, 80)
      if (!name) throw new Error('The imported project needs a name.')
      const document = parseProjectDocument(JSON.stringify(raw.document))
      const workspaceId = workspaceFilter === 'all' || workspaceFilter === 'personal' ? null : Number(workspaceFilter)
      if (workspaceId !== null && !Number.isSafeInteger(workspaceId)) throw new Error('Choose a valid target workspace.')
      const payload = await decodeApi('/projects', {
        method: 'POST',
        body: JSON.stringify({
          name,
          description: typeof raw.description === 'string' ? raw.description.slice(0, 500) : null,
          workspace: null,
          workspace_id: workspaceId,
          data: JSON.stringify(document),
          is_public: false,
        }),
      })
      const created = getProjectFromPayload(payload)
      setProjects(current => [created, ...current])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The project export could not be imported.')
    } finally {
      setBusy(false)
    }
  }

  const visibleProjects = projects.filter(project => {
    const matchesWorkspace = workspaceFilter === 'all'
      || (workspaceFilter === 'personal' ? project.workspace_id === null : String(project.workspace_id) === workspaceFilter)
    const matchesVisibility = visibilityFilter === 'all'
      || (visibilityFilter === 'public' ? project.is_public : !project.is_public)
    return matchesWorkspace
      && matchesVisibility
      && project.name.toLowerCase().includes(search.trim().toLowerCase())
  }).sort((a, b) => sortMode === 'name'
    ? a.name.localeCompare(b.name)
    : sortMode === 'created'
      ? b.created_at.localeCompare(a.created_at)
      : b.updated_at.localeCompare(a.updated_at))

  return (
    <AppShell
      active="projects"
      title="Projects"
      description="Your working space for pages, assets, and code."
      actions={<><label className="dc-secondary-button dc-file-import"><Upload size={14} /> Import project<input type="file" accept=".json,.decode.json,application/json" disabled={busy} onChange={importProject} /></label><button className="dc-primary-button" type="button" disabled={busy} onClick={createProject}><Plus size={14} /> {busy ? 'Working…' : 'New project'}</button></>}
    >
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      <div className="dc-section-heading"><div><h2>{workspaceFilter === 'personal' ? 'Personal projects' : workspaceFilter === 'all' ? 'All projects' : 'Workspace projects'}</h2><p>{visibleProjects.length} {visibleProjects.length === 1 ? 'project' : 'projects'} shown</p></div></div>
      <div className="dc-project-filters">
        <input className="dc-search" aria-label="Search projects" placeholder="Search projects…" value={search} onChange={event => setSearch(event.target.value)} />
        <label>Visibility<select value={visibilityFilter} onChange={event => setVisibilityFilter(event.target.value === 'public' ? 'public' : event.target.value === 'private' ? 'private' : 'all')}><option value="all">All</option><option value="private">Private</option><option value="public">Public</option></select></label>
        <label>Sort by<select value={sortMode} onChange={event => setSortMode(event.target.value === 'name' ? 'name' : event.target.value === 'created' ? 'created' : 'updated')}><option value="updated">Recently edited</option><option value="created">Recently created</option><option value="name">Name</option></select></label>
      </div>
      {loading ? <div className="dc-loading"><span className="decode-live-dot" />Loading your projects…</div> : visibleProjects.length ? (
        <div className="dc-project-grid">
          {visibleProjects.map(project => (
            <ProjectCard
              key={project.id}
              project={project}
              onOpen={item => window.location.assign(`/decode/editor?project=${item.id}`)}
              onDelete={item => { void deleteProject(item) }}
              onDuplicate={item => { void duplicateProject(item) }}
              onToggleShare={item => { void toggleProjectShare(item) }}
              onExport={exportProject}
            />
          ))}
        </div>
      ) : (
        <div className="dc-empty"><FolderOpen size={24} /><strong>{search ? 'No matching projects' : 'Your next idea starts here'}</strong><p>{search ? 'Try another search.' : 'Create a project to start shaping a page and its code.'}</p>{!search && <button className="dc-primary-button" type="button" disabled={busy} onClick={createProject}><Plus size={14} /> Create a project</button>}</div>
      )}
    </AppShell>
  )
}
/* @arkzen:web:page:projects:end */

/* @arkzen:web:page:dashboard */
/* @arkzen:web:page:layout:+auth */
import { useRouter } from 'next/navigation'

const DecodeDashboardPage = () => {
  const router = useRouter()

  useEffect(() => {
    router.replace('/decode/projects')
  }, [router])

  return <main className="dc-loading" role="status">Opening your projects</main>
}
/* @arkzen:web:page:dashboard:end */

/* @arkzen:web:page:templates */
/* @arkzen:web:page:layout:+auth */
const DecodeTemplatesPage = () => {
  const [busyTemplate, setBusyTemplate] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const useTemplate = async (template: TemplateDefinition) => {
    setBusyTemplate(template.id)
    setError(null)
    try {
      const project = await createDecodeProject(template)
      window.location.assign(`/decode/editor?project=${project.id}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The project could not be created from this template.')
      setBusyTemplate(null)
    }
  }

  return (
    <AppShell active="templates" title="Templates" description="A thoughtful starting point, ready for your own content.">
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      <div className="dc-template-grid">
        {TEMPLATES.map(template => (
          <div className="dc-template-wrap" key={template.id}>
            <TemplateCard template={template} onUse={useTemplate} />
            {busyTemplate === template.id && <p className="dc-template-status" role="status">Creating your project</p>}
          </div>
        ))}
      </div>
      <div className="dc-template-note"><p>Each template creates an editable first page. You can change its sections, colors, and copy in the editor.</p></div>
    </AppShell>
  )
}
/* @arkzen:web:page:templates:end */

/* @arkzen:web:page:assets */
/* @arkzen:web:page:layout:+auth */
const DecodeAssetsPage = () => {
  const [projects, setProjects] = useState<DecodeProject[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [document, setDocument] = useState<ProjectDocument | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const selectedProject = projects.find(project => String(project.id) === selectedId)

  useEffect(() => {
    let active = true
    loadDecodeProjects()
      .then(rows => {
        if (!active) return
        setProjects(rows)
        if (rows.length) setSelectedId(String(rows[0].id))
      })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Projects could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!selectedProject) {
      setDocument(null)
      return
    }
    try {
      setDocument(parseProjectDocument(selectedProject.data))
      setError(null)
    } catch (cause) {
      setDocument(null)
      setError(cause instanceof Error ? cause.message : 'Project assets could not be read.')
    }
  }, [selectedProject])

  const saveAssets = async (assets: ProjectAsset[]) => {
    if (!selectedProject || !document) return
    setBusy(true)
    setError(null)
    try {
      const next = { ...document, assets }
      const saved = await updateDecodeProject(selectedProject.id, { data: JSON.stringify(next) })
      setProjects(current => current.map(project => project.id === saved.id ? saved : project))
      setDocument(next)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Assets could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  const uploadAsset = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (!file || !document) return
    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif']
    if (!allowedTypes.includes(file.type)) {
      setError('Choose a PNG, JPEG, WebP, GIF, or AVIF image.')
      return
    }
    if (file.size > 1024 * 1024) {
      setError('Each image must be 1 MB or smaller.')
      return
    }
    if (document.assets.reduce((total, asset) => total + asset.dataUrl.length, 0) + file.size * 1.4 > 5_600_000) {
      setError('This project has reached its 5 MB image storage limit. Remove an image before adding another.')
      return
    }
    const reader = new FileReader()
    reader.onerror = () => setError('The selected image could not be read.')
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setError('The selected image could not be read.')
        return
      }
      const asset: ProjectAsset = {
        id: crypto.randomUUID(),
        name: file.name.slice(0, 180),
        mimeType: file.type,
        dataUrl: reader.result,
        createdAt: new Date().toISOString(),
      }
      void saveAssets([...document.assets, asset])
    }
    reader.readAsDataURL(file)
  }

  return (
    <AppShell active="assets" title="Assets" description="Keep project images together with the designs that use them.">
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      {loading ? <div className="dc-loading"><span className="decode-live-dot" />Loading your projects…</div> : projects.length ? (
        <>
          <div className="dc-form-panel">
            <label htmlFor="decode-assets-project">Project
              <select id="decode-assets-project" value={selectedId} onChange={event => setSelectedId(event.target.value)}>
                {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
              </select>
            </label>
            <p className="dc-form-hint">Images are saved inside the selected project. PNG, JPEG, WebP, GIF, and AVIF files up to 1 MB are supported.</p>
            <label htmlFor="decode-asset-upload">Add an image
              <input id="decode-asset-upload" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" disabled={busy || !document} onChange={uploadAsset} />
            </label>
          </div>
          <div className="dc-section-heading"><div><h2>Project images</h2><p>{document?.assets.length ?? 0} saved {document?.assets.length === 1 ? 'image' : 'images'}</p></div>
            {selectedProject && <Link className="dc-secondary-button" href={`/decode/editor?project=${selectedProject.id}`}>Open project <ArrowRight size={13} /></Link>}
          </div>
          {document?.assets.length ? (
            <div className="dc-data-list">
              {document.assets.map(asset => (
                <div className="dc-data-row" key={asset.id}>
                  <img className="dc-asset-preview" src={asset.dataUrl} alt="" />
                  <div className="dc-data-row-copy"><strong>{asset.name}</strong><p>{asset.mimeType} · Added {new Date(asset.createdAt).toLocaleDateString()}</p></div>
                  <button className="dc-icon-action" type="button" aria-label={`Remove ${asset.name}`} disabled={busy} onClick={() => void saveAssets(document.assets.filter(item => item.id !== asset.id))}><Trash2 size={16} /></button>
                </div>
              ))}
            </div>
          ) : <div className="dc-empty"><Image size={24} /><strong>No images in this project</strong><p>Add an image above to keep it with this project's design.</p></div>}
        </>
      ) : <div className="dc-empty"><FolderOpen size={24} /><strong>Create a project first</strong><p>Project images are stored with their design.</p><Link className="dc-primary-button" href="/decode/projects">Go to projects <ArrowRight size={13} /></Link></div>}
    </AppShell>
  )
}
/* @arkzen:web:page:assets:end */

/* @arkzen:web:page:workspaces */
/* @arkzen:web:page:layout:+auth */
const DecodeWorkspacesPage = () => {
  const { user } = useAuthStore()
  const [workspaces, setWorkspaces] = useState<DecodeWorkspace[]>([])
  const [projects, setProjects] = useState<DecodeProject[]>([])
  const [selection, setSelection] = useState('personal')
  const [members, setMembers] = useState<DecodeWorkspaceMember[]>([])
  const [invites, setInvites] = useState<DecodeWorkspaceInvite[]>([])
  const [createName, setCreateName] = useState('')
  const [createDescription, setCreateDescription] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState('#2858d8')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<'editor' | 'viewer'>('editor')
  const [inviteUrl, setInviteUrl] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const selectedWorkspace = workspaces.find(workspace => String(workspace.id) === selection)
  const isOwner = !!selectedWorkspace && selectedWorkspace.owner_id === user?.id
  const visibleProjects = projects.filter(project => selection === 'personal'
    ? project.workspace_id === null
    : project.workspace_id === selectedWorkspace?.id)

  useEffect(() => {
    let active = true
    Promise.all([loadDecodeProjects(), loadDecodeWorkspaces()])
      .then(([projectRows, workspaceRows]) => {
        if (!active) return
        setProjects(projectRows)
        setWorkspaces(workspaceRows)
        const preferred = window.localStorage.getItem('decode:workspace')
        const nextSelection = preferred && workspaceRows.some(workspace => String(workspace.id) === preferred)
          ? preferred
          : 'personal'
        setSelection(nextSelection)
        window.localStorage.setItem('decode:workspace', nextSelection)
      })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Workspaces could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!selectedWorkspace) {
      setName('')
      setDescription('')
      setColor('#2858d8')
      setMembers([])
      setInvites([])
      return
    }
    setName(selectedWorkspace.name)
    setDescription(selectedWorkspace.description ?? '')
    setColor(selectedWorkspace.color)
    let active = true
    Promise.all([
      loadDecodeWorkspaceMembers(selectedWorkspace.id),
      isOwner ? loadDecodeWorkspaceInvites(selectedWorkspace.id) : Promise.resolve([]),
    ])
      .then(([memberRows, inviteRows]) => {
        if (!active) return
        setMembers(memberRows)
        setInvites(inviteRows)
      })
      .catch(cause => {
        if (active) setError(cause instanceof Error ? cause.message : 'Workspace details could not be loaded.')
      })
    return () => { active = false }
  }, [selectedWorkspace, isOwner])

  const chooseWorkspace = (value: string) => {
    setSelection(value)
    window.localStorage.setItem('decode:workspace', value)
    setError(null)
    setStatus(null)
  }

  const createWorkspace = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const workspace = await createDecodeWorkspace({
        name: createName.trim(),
        description: createDescription.trim(),
        color: '#2858d8',
      })
      setWorkspaces(current => [...current, workspace])
      setCreateName('')
      setCreateDescription('')
      chooseWorkspace(String(workspace.id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The workspace could not be created.')
    } finally {
      setBusy(false)
    }
  }

  const saveWorkspace = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedWorkspace || !isOwner) return
    setBusy(true)
    setError(null)
    try {
      const saved = await updateDecodeWorkspace(selectedWorkspace.id, {
        name: name.trim(),
        description: description.trim() || null,
        color,
      })
      setWorkspaces(current => current.map(item => item.id === saved.id ? saved : item))
      setStatus('Workspace settings saved.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Workspace settings could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  const deleteWorkspace = async () => {
    if (!selectedWorkspace || !isOwner) return
    if (!window.confirm(`Delete “${selectedWorkspace.name}”? Its projects will move to your personal workspace.`)) return
    setBusy(true)
    setError(null)
    try {
      await decodeApi(`/workspaces/${selectedWorkspace.id}`, { method: 'DELETE' })
      setWorkspaces(current => current.filter(item => item.id !== selectedWorkspace.id))
      setProjects(current => current.map(project => project.workspace_id === selectedWorkspace.id
        ? { ...project, workspace: null, workspace_id: null }
        : project))
      chooseWorkspace('personal')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The workspace could not be deleted.')
    } finally {
      setBusy(false)
    }
  }

  const inviteMember = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedWorkspace || !isOwner) return
    setBusy(true)
    setError(null)
    setStatus(null)
    try {
      const result = await createDecodeWorkspaceInvite(selectedWorkspace.id, inviteEmail.trim(), inviteRole)
      setInviteUrl(result.url)
      setInviteEmail('')
      setInvites(current => [result.invite, ...current])
      try {
        await navigator.clipboard.writeText(result.url)
        setStatus('Invitation created and link copied.')
      } catch {
        setStatus('Invitation created. Copy the link below to share it.')
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The invitation could not be created.')
    } finally {
      setBusy(false)
    }
  }

  const changeMemberRole = async (member: DecodeWorkspaceMember, role: 'editor' | 'viewer') => {
    if (!selectedWorkspace || !isOwner) return
    setError(null)
    try {
      await decodeApi(`/workspaces/${selectedWorkspace.id}/members/${member.user_id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      })
      setMembers(current => current.map(item => item.user_id === member.user_id ? { ...item, role } : item))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The member role could not be changed.')
    }
  }

  const removeMember = async (member: DecodeWorkspaceMember) => {
    if (!selectedWorkspace || !isOwner) return
    setError(null)
    try {
      await decodeApi(`/workspaces/${selectedWorkspace.id}/members/${member.user_id}`, { method: 'DELETE' })
      setMembers(current => current.filter(item => item.user_id !== member.user_id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The member could not be removed.')
    }
  }

  const revokeInvite = async (invite: DecodeWorkspaceInvite) => {
    if (!selectedWorkspace || !isOwner) return
    setError(null)
    try {
      await decodeApi(`/workspaces/${selectedWorkspace.id}/invites/${invite.id}`, { method: 'DELETE' })
      setInvites(current => current.filter(item => item.id !== invite.id))
      if (invite.token && inviteUrl.includes(invite.token)) setInviteUrl('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The invitation could not be revoked.')
    }
  }

  const moveProject = async (project: DecodeProject, value: string) => {
    const workspaceId = value === 'personal' ? null : Number(value)
    if (workspaceId !== null && !Number.isSafeInteger(workspaceId)) {
      setError('Choose a valid workspace.')
      return
    }
    setError(null)
    try {
      const saved = await moveDecodeProject(project.id, workspaceId)
      setProjects(current => current.map(item => item.id === saved.id ? saved : item))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The project could not be moved.')
    }
  }

  const copyInviteLink = async () => {
    if (!inviteUrl) return
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setStatus('Invitation link copied.')
    } catch {
      setStatus('Copy is unavailable here. Select and copy the invitation link.')
    }
  }

  return (
    <AppShell active="workspaces" title="Workspaces" description="Organize projects and invite collaborators into shared spaces." workspaceSelection={selection}>
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      {status && <p className="dc-success-message" role="status">{status}</p>}
      {loading ? <div className="dc-loading"><span className="decode-live-dot" />Loading your workspaces…</div> : (
        <>
          <div className="dc-workspace-columns dc-workspace-overview">
            <form className="dc-form-panel dc-workspace-create-card" onSubmit={createWorkspace}>
              <div className="dc-workspace-card-heading">
                <span className="dc-workspace-card-icon"><Plus size={18} /></span>
                <div><h2>Create a workspace</h2><p>Group projects and invite people to work together.</p></div>
              </div>
              <label htmlFor="decode-workspace-create-name">Workspace name
                <input id="decode-workspace-create-name" maxLength={80} required value={createName} onChange={event => setCreateName(event.target.value)} />
              </label>
              <label htmlFor="decode-workspace-create-description">Description
                <textarea id="decode-workspace-create-description" maxLength={500} value={createDescription} onChange={event => setCreateDescription(event.target.value)} />
              </label>
              <div><button className="dc-primary-button" type="submit" disabled={busy || !createName.trim()}><Plus size={14} /> {busy ? 'Working…' : 'Create workspace'}</button></div>
            </form>
            <section className="dc-form-panel dc-workspace-scope-card" aria-label="Workspace overview">
              <div className="dc-workspace-card-heading">
                <span className="dc-workspace-card-icon"><Grid2X2 size={18} /></span>
                <div><h2>Project view</h2><p>Switch the list below between your spaces.</p></div>
              </div>
              <label htmlFor="decode-workspace-select">Workspace
                <select id="decode-workspace-select" value={selection} onChange={event => chooseWorkspace(event.target.value)}>
                  <option value="personal">Personal workspace</option>
                  {workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
                </select>
              </label>
              <div className="dc-workspace-scope-stats">
                <div><strong>{workspaces.length}</strong><span>shared {workspaces.length === 1 ? 'workspace' : 'workspaces'}</span></div>
                <div><strong>{visibleProjects.length}</strong><span>{visibleProjects.length === 1 ? 'project here' : 'projects here'}</span></div>
              </div>
              <p className="dc-workspace-scope-note">{workspaces.length
                ? 'Workspace members and settings appear when you select a shared space.'
                : 'No shared workspaces yet. Create one to bring collaborators and projects together.'}</p>
            </section>
          </div>

          {selectedWorkspace && (
            <>
              <div className="dc-section-heading"><div><h2>Workspace settings</h2><p>{isOwner ? 'Only the owner can change these details.' : 'Workspace details are managed by its owner.'}</p></div></div>
              <form className="dc-form-panel" onSubmit={saveWorkspace}>
                <label htmlFor="decode-workspace-name">Name
                  <input id="decode-workspace-name" maxLength={80} required disabled={!isOwner || busy} value={name} onChange={event => setName(event.target.value)} />
                </label>
                <label htmlFor="decode-workspace-description">Description
                  <textarea id="decode-workspace-description" maxLength={500} disabled={!isOwner || busy} value={description} onChange={event => setDescription(event.target.value)} />
                </label>
                <label htmlFor="decode-workspace-color">Workspace color
                  <input id="decode-workspace-color" type="color" disabled={!isOwner || busy} value={color} onChange={event => setColor(event.target.value)} />
                </label>
                {isOwner && <div className="dc-workspace-actions"><button className="dc-primary-button" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button><button className="dc-danger-button" type="button" disabled={busy} onClick={() => void deleteWorkspace()}>Delete workspace</button></div>}
              </form>

              <div className="dc-workspace-columns">
                <section>
                  <div className="dc-section-heading"><div><h2>People</h2><p>{members.length} {members.length === 1 ? 'member' : 'members'}</p></div></div>
                  <div className="dc-data-list">
                    {members.map(member => (
                      <div className="dc-data-row" key={member.user_id}>
                        <div className="dc-data-row-copy"><strong>{member.name}</strong><p>{member.email ?? `Member ${member.user_id}`} · Joined {formatDate(member.joined_at)}</p></div>
                        {member.role === 'owner' ? <span className="dc-muted-label">Owner</span> : isOwner ? (
                          <div className="dc-member-actions">
                            <select className="dc-member-role" aria-label={`Role for ${member.name}`} value={member.role} onChange={event => void changeMemberRole(member, event.target.value === 'viewer' ? 'viewer' : 'editor')}>
                              <option value="editor">Editor</option><option value="viewer">Viewer</option>
                            </select>
                            <button className="dc-icon-action" type="button" aria-label={`Remove ${member.name}`} onClick={() => void removeMember(member)}><Trash2 size={15} /></button>
                          </div>
                        ) : <span className="dc-muted-label">{member.role}</span>}
                      </div>
                    ))}
                    {!members.length && <p className="dc-form-hint">No workspace members are available.</p>}
                  </div>
                </section>
                {isOwner && (
                  <section>
                    <div className="dc-section-heading"><div><h2>Invite someone</h2><p>Links expire after seven days.</p></div></div>
                    <form className="dc-form-panel" onSubmit={inviteMember}>
                      <label htmlFor="decode-invite-email">Email address
                        <input id="decode-invite-email" type="email" required value={inviteEmail} onChange={event => setInviteEmail(event.target.value)} />
                      </label>
                      <label htmlFor="decode-invite-role">Access
                        <select id="decode-invite-role" value={inviteRole} onChange={event => setInviteRole(event.target.value === 'viewer' ? 'viewer' : 'editor')}>
                          <option value="editor">Can edit</option><option value="viewer">Can view</option>
                        </select>
                      </label>
                      <div><button className="dc-primary-button" type="submit" disabled={busy || !inviteEmail.trim()}><Users size={14} /> Create invite link</button></div>
                      {inviteUrl && <label htmlFor="decode-invite-url">Invitation link
                        <input id="decode-invite-url" readOnly value={inviteUrl} onFocus={event => event.currentTarget.select()} />
                      </label>}
                      {inviteUrl && <div><button className="dc-secondary-button" type="button" onClick={() => void copyInviteLink()}>Copy link <Copy size={13} /></button></div>}
                    </form>
                    {invites.length > 0 && <div className="dc-data-list dc-invite-list">
                      {invites.map(invite => (
                        <div className="dc-data-row" key={invite.id}>
                          <div className="dc-data-row-copy"><strong>{invite.email}</strong><p>{invite.role} · Expires {formatDate(invite.expires_at)}</p></div>
                          <button className="dc-icon-action" type="button" aria-label={`Revoke invitation for ${invite.email}`} onClick={() => void revokeInvite(invite)}><Trash2 size={15} /></button>
                        </div>
                      ))}
                    </div>}
                  </section>
                )}
              </div>
            </>
          )}

          <div className="dc-workspace-project-heading">
            <div><h2>{selectedWorkspace ? selectedWorkspace.name : 'Personal workspace'} projects</h2><p>{visibleProjects.length} {visibleProjects.length === 1 ? 'project' : 'projects'}</p></div>
            <Link href="/decode/projects" className="dc-workspace-project-browse">Projects <ArrowRight size={14} /></Link>
          </div>
          {visibleProjects.length ? <div className="dc-workspace-project-list">
            {visibleProjects.map(project => {
              const canMove = project.user_id === user?.id || selectedWorkspace?.owner_id === user?.id
              return <article className="dc-workspace-project-row" key={project.id}>
                <span className="dc-workspace-project-icon"><FileCode2 size={18} /></span>
                <div className="dc-data-row-copy"><strong>{project.name}</strong><p>Edited {formatDate(project.updated_at)} · {project.workspace_id === null ? 'Personal workspace' : project.workspace || 'Shared workspace'}</p></div>
                <div className="dc-workspace-project-actions">
                  {canMove && <select className="dc-member-role" aria-label={`Move ${project.name} to a workspace`} value={project.workspace_id === null ? 'personal' : String(project.workspace_id)} onChange={event => void moveProject(project, event.target.value)}>
                    <option value="personal">Personal</option>
                    {workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
                  </select>}
                  <Link className="dc-secondary-button" href={`/decode/editor?project=${project.id}`}>Open editor <ArrowRight size={13} /></Link>
                </div>
              </article>
            })}
          </div> : <div className="dc-workspace-project-empty"><FolderOpen size={19} /><div><strong>No projects in this workspace</strong><p>Create a project or move one here from another workspace.</p></div><Link className="dc-secondary-button" href="/decode/projects">Browse projects <ArrowRight size={13} /></Link></div>}
        </>
      )}
    </AppShell>
  )
}
/* @arkzen:web:page:workspaces:end */

/* @arkzen:web:page:canvas */
/* @arkzen:web:page:layout:+auth */
const DecodeCanvasPage = () => {
  const { user } = useAuthStore()
  const [workspaces, setWorkspaces] = useState<DecodeWorkspace[]>([])
  const [projects, setProjects] = useState<DecodeProject[]>([])
  const [workspaceId, setWorkspaceId] = useState<number | null>(null)
  const [members, setMembers] = useState<DecodeWorkspaceMember[]>([])
  const [canvas, setCanvas] = useState<WorkspaceCanvas>({ items: [], comments: [] })
  const [canvasLoaded, setCanvasLoaded] = useState(false)
  const [canvasLoading, setCanvasLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [conflicted, setConflicted] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [projectToAdd, setProjectToAdd] = useState('')
  const [newComment, setNewComment] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const versions = useRef(new Map<number, number>())
  const savedSnapshots = useRef(new Map<number, string>())
  const saveQueue = useRef<Promise<void>>(Promise.resolve())
  const selectedWorkspace = workspaces.find(workspace => workspace.id === workspaceId)
  const canEdit = !!selectedWorkspace && (
    selectedWorkspace.owner_id === user?.id
    || members.some(member => member.user_id === user?.id && (member.role === 'owner' || member.role === 'editor'))
  )
  const workspaceProjects = projects.filter(project => project.workspace_id === workspaceId)

  useEffect(() => {
    let active = true
    Promise.all([loadDecodeWorkspaces(), loadDecodeProjects()])
      .then(([workspaceRows, projectRows]) => {
        if (!active) return
        setWorkspaces(workspaceRows)
        setProjects(projectRows)
        const preferred = window.localStorage.getItem('decode:workspace')
        const chosen = workspaceRows.find(workspace => String(workspace.id) === preferred) ?? workspaceRows[0]
        setWorkspaceId(chosen?.id ?? null)
        if (chosen) window.localStorage.setItem('decode:workspace', String(chosen.id))
      })
      .catch(cause => {
        if (active) setError(cause instanceof Error ? cause.message : 'The canvas could not be loaded.')
      })
      .finally(() => { if (active) setCanvasLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!workspaceId) {
      setCanvas({ items: [], comments: [] })
      setMembers([])
      setCanvasLoaded(false)
      setCanvasLoading(false)
      return
    }
    let active = true
    setCanvasLoading(true)
    setCanvasLoaded(false)
    setConflicted(false)
    setError(null)
    Promise.all([loadDecodeWorkspaceCanvas(workspaceId), loadDecodeWorkspaceMembers(workspaceId)])
      .then(([saved, memberRows]) => {
        if (!active) return
        const snapshot = JSON.stringify(saved.canvas)
        versions.current.set(workspaceId, saved.version)
        savedSnapshots.current.set(workspaceId, snapshot)
        setCanvas(saved.canvas)
        setMembers(memberRows)
        setCanvasLoaded(true)
        setStatus('All changes saved')
      })
      .catch(cause => {
        if (active) setError(cause instanceof Error ? cause.message : 'Workspace canvas data could not be loaded.')
      })
      .finally(() => { if (active) setCanvasLoading(false) })
    return () => { active = false }
  }, [workspaceId, reloadKey])

  useEffect(() => {
    if (!workspaceId || !canvasLoaded || conflicted || !canEdit) return
    const snapshot = JSON.stringify(canvas)
    if (savedSnapshots.current.get(workspaceId) === snapshot) return
    setStatus('Unsaved changes')
    const targetWorkspaceId = workspaceId
    const timer = window.setTimeout(() => {
      saveQueue.current = saveQueue.current.then(async () => {
        if (savedSnapshots.current.get(targetWorkspaceId) === snapshot) return
        const version = versions.current.get(targetWorkspaceId)
        if (version === undefined) return
        setSaving(true)
        try {
          const nextVersion = await saveDecodeWorkspaceCanvas(targetWorkspaceId, canvas, version)
          versions.current.set(targetWorkspaceId, nextVersion)
          savedSnapshots.current.set(targetWorkspaceId, snapshot)
          if (workspaceId === targetWorkspaceId) setStatus('All changes saved')
        } catch (cause) {
          const message = cause instanceof Error ? cause.message : 'Canvas changes could not be saved.'
          if (workspaceId === targetWorkspaceId) {
            setError(message)
            if (message.includes('changed elsewhere')) setConflicted(true)
          }
        } finally {
          if (workspaceId === targetWorkspaceId) setSaving(false)
        }
      })
    }, 650)
    return () => window.clearTimeout(timer)
  }, [workspaceId, canvasLoaded, conflicted, canEdit, canvas])

  const selectWorkspace = (value: string) => {
    const nextId = Number(value)
    if (!Number.isSafeInteger(nextId) || nextId < 1) return
    setWorkspaceId(nextId)
    window.localStorage.setItem('decode:workspace', String(nextId))
  }

  const addCanvasItem = (kind: WorkspaceCanvasItem['kind']) => {
    if (!canEdit) return
    let project: DecodeProject | undefined
    if (kind === 'project') {
      project = workspaceProjects.find(item => String(item.id) === projectToAdd)
      if (!project) {
        setError('Choose a project from this workspace first.')
        return
      }
      if (canvas.items.some(item => item.kind === 'project' && item.projectId === project?.id)) {
        setError('That project is already on this canvas.')
        return
      }
    }
    if (canvas.items.length >= 150) {
      setError('This canvas has reached its 150-item limit.')
      return
    }
    const item: WorkspaceCanvasItem = {
      id: crypto.randomUUID(),
      kind,
      title: project?.name ?? (kind === 'frame' ? 'Untitled frame' : 'New note'),
      body: kind === 'project' ? 'Project preview' : '',
      x: 70 + (canvas.items.length % 5) * 55,
      y: 70 + (canvas.items.length % 6) * 45,
      color: kind === 'frame' ? '#e5ecff' : kind === 'note' ? '#fff1c8' : '#ffffff',
      ...(project ? { projectId: project.id } : {}),
      assigneeId: null,
    }
    setError(null)
    setCanvas(current => ({ ...current, items: [...current.items, item] }))
    if (kind === 'project') setProjectToAdd('')
  }

  const updateCanvasItem = (id: string, changes: Partial<WorkspaceCanvasItem>) => {
    setCanvas(current => ({
      ...current,
      items: current.items.map(item => item.id === id ? { ...item, ...changes } : item),
    }))
  }

  const moveCanvasItem = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    const id = event.dataTransfer.getData('text/decode-canvas-item')
    const rect = event.currentTarget.getBoundingClientRect()
    if (!id) return
    const x = Math.max(0, Math.min(5000, event.clientX - rect.left - 100))
    const y = Math.max(0, Math.min(5000, event.clientY - rect.top - 20))
    updateCanvasItem(id, { x, y })
  }

  const addCanvasComment = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const body = newComment.trim()
    if (!canEdit || !body || canvas.comments.length >= 500) return
    const comment: WorkspaceCanvasComment = {
      id: crypto.randomUUID(),
      author: user?.name ?? user?.email ?? 'Workspace member',
      authorId: user?.id,
      body,
      createdAt: new Date().toISOString(),
    }
    setCanvas(current => ({ ...current, comments: [comment, ...current.comments] }))
    setNewComment('')
    setError(null)
  }

  const reloadCanvas = () => {
    setError(null)
    setReloadKey(current => current + 1)
  }

  return (
    <AppShell active="canvas" title="Team canvas" description="Arrange project frames, notes, and conversations in a shared workspace canvas.">
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      {status && <p className="dc-success-message" role="status">{saving ? 'Saving canvas changes…' : status}</p>}
      {!workspaces.length && !canvasLoading ? (
        <div className="dc-empty"><Grid2X2 size={24} /><strong>Create a shared workspace first</strong><p>The team canvas is attached to a workspace so its members can collaborate.</p><Link className="dc-primary-button" href="/decode/workspaces">Set up a workspace <ArrowRight size={13} /></Link></div>
      ) : (
        <>
          <div className="dc-canvas-toolbar">
            <label htmlFor="decode-canvas-workspace">Workspace
              <select id="decode-canvas-workspace" value={workspaceId ?? ''} onChange={event => selectWorkspace(event.target.value)}>
                {workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
              </select>
            </label>
            <div className="dc-canvas-actions">
              <span className="dc-muted-label">{saving ? 'Saving…' : status ?? 'Canvas ready'}</span>
              <button className="dc-secondary-button" type="button" disabled={!workspaceId || canvasLoading} onClick={reloadCanvas}>{conflicted ? 'Reload latest' : 'Refresh'}</button>
              <button className="dc-secondary-button" type="button" disabled={!canEdit} onClick={() => addCanvasItem('frame')}>Add frame</button>
              <button className="dc-secondary-button" type="button" disabled={!canEdit} onClick={() => addCanvasItem('note')}>Add note</button>
              <select className="dc-member-role" aria-label="Choose a project to add" value={projectToAdd} onChange={event => setProjectToAdd(event.target.value)} disabled={!canEdit || !workspaceProjects.length}>
                <option value="">Choose project</option>
                {workspaceProjects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
              </select>
              <button className="dc-primary-button" type="button" disabled={!canEdit || !projectToAdd} onClick={() => addCanvasItem('project')}>Add project</button>
            </div>
          </div>
          {!canEdit && selectedWorkspace && <p className="dc-form-hint">You have view-only access to this canvas.</p>}
          {conflicted && <div className="dc-inline-error" role="alert">This canvas changed in another session. Reload the latest version before continuing.</div>}
          <div className="dc-board-layout">
            <div className="dc-board-viewport">
              {canvasLoading ? <div className="dc-loading"><span className="decode-live-dot" />Loading the shared canvas…</div> : (
                <div className="dc-board-surface" onDragOver={event => event.preventDefault()} onDrop={moveCanvasItem}>
                  {canvas.items.map(item => (
                    <article
                      className={`dc-board-item dc-board-item--${item.kind}`}
                      key={item.id}
                      style={{ left: item.x, top: item.y, '--board-item-color': item.color } as React.CSSProperties}
                    >
                      <header
                        className="dc-board-item-header"
                        draggable={canEdit}
                        onDragStart={event => event.dataTransfer.setData('text/decode-canvas-item', item.id)}
                      >
                        <input aria-label={`${item.kind} title`} maxLength={100} value={item.title} disabled={!canEdit} onChange={event => updateCanvasItem(item.id, { title: event.target.value })} />
                        {canEdit && <button className="dc-icon-action" type="button" aria-label={`Remove ${item.title}`} onClick={() => setCanvas(current => ({ ...current, items: current.items.filter(row => row.id !== item.id) }))}><Trash2 size={14} /></button>}
                      </header>
                      <textarea aria-label={`${item.kind} details`} maxLength={1000} value={item.body} disabled={!canEdit} onChange={event => updateCanvasItem(item.id, { body: event.target.value })} placeholder={item.kind === 'frame' ? 'Frame description' : 'Add a note…'} />
                      {item.kind === 'project' && item.projectId && <Link className="dc-board-open-link" href={`/decode/editor?project=${item.projectId}`}>Open project <ArrowRight size={12} /></Link>}
                      {canEdit && <label className="dc-board-assignee">Assigned to
                        <select value={item.assigneeId ?? ''} onChange={event => updateCanvasItem(item.id, { assigneeId: event.target.value ? Number(event.target.value) : null })}>
                          <option value="">Unassigned</option>
                          {members.map(member => <option key={member.user_id} value={member.user_id}>{member.name}</option>)}
                        </select>
                      </label>}
                    </article>
                  ))}
                  {!canvas.items.length && <div className="dc-board-empty"><Grid2X2 size={22} /><strong>Start with a frame or note</strong><span>Drag items to arrange the space for your team.</span></div>}
                </div>
              )}
            </div>
            <aside className="dc-board-discussion" aria-label="Canvas comments">
              <div><h2>Discussion</h2><p>{canvas.comments.length} comments</p></div>
              <form className="dc-comment-form" onSubmit={addCanvasComment}>
                <textarea aria-label="Add a canvas comment" maxLength={1000} value={newComment} onChange={event => setNewComment(event.target.value)} placeholder="Leave a note for the team…" disabled={!canEdit || conflicted} />
                <button className="dc-primary-button" type="submit" disabled={!canEdit || conflicted || !newComment.trim()}>Comment</button>
              </form>
              <div className="dc-board-comments">
                {canvas.comments.map(comment => (
                  <article className="dc-board-comment" key={comment.id}>
                    <strong>{comment.author}</strong><time dateTime={comment.createdAt}>{formatDate(comment.createdAt)}</time>
                    <p>{comment.body}</p>
                  </article>
                ))}
                {!canvas.comments.length && <p className="dc-form-hint">No comments yet.</p>}
              </div>
            </aside>
          </div>
        </>
      )}
    </AppShell>
  )
}
/* @arkzen:web:page:canvas:end */

/* @arkzen:web:page:activity */
/* @arkzen:web:page:layout:+auth */
const DecodeActivityPage = () => {
  const [activity, setActivity] = useState<{ id: string; title: string; detail: string; createdAt: string; projectId: number }[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    loadDecodeProjects()
      .then(rows => {
        const events: { id: string; title: string; detail: string; createdAt: string; projectId: number }[] = []
        rows.forEach(project => {
          events.push({
            id: `created-${project.id}`,
            title: project.name,
            detail: 'Project created',
            createdAt: project.created_at,
            projectId: project.id,
          })
          if (project.updated_at !== project.created_at) {
            events.push({
              id: `updated-${project.id}`,
              title: project.name,
              detail: 'Project updated',
              createdAt: project.updated_at,
              projectId: project.id,
            })
          }
          const saved = parseProjectDocument(project.data)
          saved.revisions.forEach(revision => events.push({
            id: `revision-${project.id}-${revision.id}`,
            title: project.name,
            detail: `Saved version: ${revision.title}`,
            createdAt: revision.createdAt,
            projectId: project.id,
          }))
        })
        if (!active) return
        setActivity(events.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)))
      })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Activity could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  return (
    <AppShell active="activity" title="Activity" description="A record of project creation, edits, and saved versions.">
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      {loading ? <div className="dc-loading"><span className="decode-live-dot" />Loading recent activity…</div> : activity.length ? (
        <div className="dc-timeline">
          {activity.map(item => (
            <article className="dc-timeline-item" key={item.id}>
              <h2><Link href={`/decode/editor?project=${item.projectId}`}>{item.title}</Link></h2>
              <p>{item.detail}</p>
              <time dateTime={item.createdAt}>{Number.isNaN(Date.parse(item.createdAt)) ? 'Date unavailable' : new Date(item.createdAt).toLocaleString()}</time>
            </article>
          ))}
        </div>
      ) : <div className="dc-empty"><Bell size={24} /><strong>No activity yet</strong><p>Create a project or save a version to see it here.</p><Link className="dc-primary-button" href="/decode/projects">Go to projects <ArrowRight size={13} /></Link></div>}
    </AppShell>
  )
}
/* @arkzen:web:page:activity:end */

/* @arkzen:web:page:feedback */
/* @arkzen:web:page:layout:+auth */
const DecodeFeedbackPage = () => {
  const [category, setCategory] = useState('idea')
  const [message, setMessage] = useState('')
  const [feedback, setFeedback] = useState<DecodeFeedback[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const refreshFeedback = async () => {
    const payload = await decodeApi('/feedback')
    return getFeedbackFromPayload(payload)
  }

  useEffect(() => {
    let active = true
    refreshFeedback()
      .then(rows => { if (active) setFeedback(rows) })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Feedback could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const submitFeedback = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await decodeApi('/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, message: message.trim() }),
      })
      setMessage('')
      setFeedback(await refreshFeedback())
      setNotice('Your feedback was received.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your feedback could not be submitted.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AppShell active="feedback" title="Feedback" description="Share a problem, an idea, or a note about using DeCode.">
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      {notice && <p className="dc-form-hint" role="status">{notice}</p>}
      <form className="dc-form-panel" onSubmit={submitFeedback}>
        <label htmlFor="decode-feedback-category">What is this about?
          <select id="decode-feedback-category" value={category} onChange={event => setCategory(event.target.value)}>
            <option value="idea">An idea</option>
            <option value="issue">A problem</option>
            <option value="question">A question</option>
            <option value="other">Something else</option>
          </select>
        </label>
        <label htmlFor="decode-feedback-message">Your message
          <textarea id="decode-feedback-message" maxLength={4000} required value={message} onChange={event => setMessage(event.target.value)} placeholder="Tell us what happened or what you would like to see." />
        </label>
        <p className="dc-form-hint">{message.length} of 4000 characters</p>
        <div><button className="dc-primary-button" type="submit" disabled={busy || !message.trim()}>{busy ? 'Sending…' : 'Send feedback'}</button></div>
      </form>
      <div className="dc-section-heading"><div><h2>Your feedback</h2><p>Only you can see your submissions.</p></div></div>
      {loading ? <div className="dc-loading"><span className="decode-live-dot" />Loading your feedback…</div> : feedback.length ? (
        <div className="dc-data-list">
          {feedback.map(item => <article className="dc-data-row" key={item.id}>
            <div className="dc-data-row-copy"><strong>{item.category.charAt(0).toUpperCase() + item.category.slice(1)}</strong><p>{item.message}</p></div>
            <span className="dc-muted-label">{new Date(item.created_at).toLocaleDateString()}</span>
          </article>)}
        </div>
      ) : <p className="dc-muted-label">You have not sent feedback yet.</p>}
    </AppShell>
  )
}
/* @arkzen:web:page:feedback:end */

/* @arkzen:web:page:settings */
/* @arkzen:web:page:layout:+auth */
const DecodeSettingsPage = () => {
  const [preferences, setPreferences] = useState<EditorPreferences>(() => getEditorPreferences())
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const savePreferences = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setNotice(null)
    try {
      saveEditorPreferences(preferences)
      setNotice('Your editor preferences have been saved on this browser.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Preferences could not be saved.')
    }
  }

  return (
    <AppShell active="settings" title="Settings" description="Choose how the editor opens on this browser.">
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      {notice && <p className="dc-form-hint" role="status">{notice}</p>}
      <form className="dc-form-panel" onSubmit={savePreferences}>
        <div className="dc-preference-row">
          <label htmlFor="decode-default-viewport">Default preview size
            <select id="decode-default-viewport" value={preferences.viewport} onChange={event => {
              const value = event.target.value
              if (value === 'desktop' || value === 'tablet' || value === 'mobile') setPreferences(current => ({ ...current, viewport: value }))
            }}>
              <option value="desktop">Desktop</option><option value="tablet">Tablet</option><option value="mobile">Mobile</option>
            </select>
          </label>
          <p className="dc-form-hint">This size is selected when you open a project.</p>
        </div>
        <div className="dc-preference-row">
          <label htmlFor="decode-default-mode">Start editor in
            <select id="decode-default-mode" value={preferences.mode} onChange={event => {
              const value = event.target.value
              if (value === 'design' || value === 'code') setPreferences(current => ({ ...current, mode: value }))
            }}>
              <option value="design">Design view</option><option value="code">Code view</option>
            </select>
          </label>
          <p className="dc-form-hint">Switch between design and source code from the editor toolbar.</p>
        </div>
        <div className="dc-preference-row">
          <label htmlFor="decode-theme-mode">Editor appearance
            <select id="decode-theme-mode" value={preferences.themeMode} onChange={event => {
              const value = event.target.value
              if (value === 'light' || value === 'dark') setPreferences(current => ({ ...current, themeMode: value }))
            }}>
              <option value="light">Light</option><option value="dark">Dark</option>
            </select>
          </label>
          <label htmlFor="decode-accent-theme">Accent theme
            <select id="decode-accent-theme" value={preferences.accentColor} onChange={event => {
              if (isHexColor(event.target.value)) setPreferences(current => ({ ...current, accentColor: event.target.value }))
            }}>
              {EDITOR_THEMES.map(theme => <option key={theme.name} value={theme.color}>{theme.name}</option>)}
              {!EDITOR_THEMES.some(theme => theme.color === preferences.accentColor) && <option value={preferences.accentColor}>Custom</option>}
            </select>
          </label>
          <label htmlFor="decode-accent-color">Custom accent
            <input id="decode-accent-color" type="color" value={preferences.accentColor} onChange={event => {
              if (isHexColor(event.target.value)) setPreferences(current => ({ ...current, accentColor: event.target.value }))
            }} />
          </label>
        </div>
        <div><button className="dc-primary-button" type="submit">Save preferences</button></div>
      </form>
      <div className="dc-section-heading"><div><h2>Account</h2><p>Manage your sign-in details and active session.</p></div></div>
      <div className="dc-data-list">
        <div className="dc-data-row"><div className="dc-data-row-copy"><strong>Profile</strong><p>View your account details and sign out.</p></div><Link className="dc-secondary-button" href="/decode/profile">Open profile</Link></div>
      </div>
    </AppShell>
  )
}
/* @arkzen:web:page:settings:end */

/* @arkzen:web:page:profile */
/* @arkzen:web:page:layout:+auth */
import { useRouter } from 'next/navigation'

const DecodeProfilePage = () => {
  const router = useRouter()
  const { user, logout } = useAuthStore()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const signOut = async () => {
    setBusy(true)
    setError(null)
    try {
      await logout()
      router.replace('/decode/login')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'You could not be signed out.')
      setBusy(false)
    }
  }

  return (
    <AppShell active="settings" title="Profile" description="Your DeCode account and sign-in session.">
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      <div className="dc-form-panel">
        <div className="dc-profile-panel">
          <span className="dc-avatar">{(user?.name ?? 'D').slice(0, 1).toUpperCase()}</span>
          <div><strong>{user?.name ?? 'DeCode member'}</strong><p>{user?.email ?? 'Account details are not available.'}</p></div>
        </div>
        <p className="dc-form-hint">Your projects and feedback are attached to this account.</p>
        <div className="dc-heading-actions">
          <Link className="dc-secondary-button" href="/decode/settings">Settings</Link>
          <button className="dc-primary-button" type="button" disabled={busy} onClick={signOut}>{busy ? 'Signing out…' : 'Sign out'} <LogOut size={14} /></button>
        </div>
      </div>
    </AppShell>
  )
}
/* @arkzen:web:page:profile:end */

/* @arkzen:web:page:login */
/* @arkzen:web:page:layout:+guest */
import { useRouter } from 'next/navigation'

const DecodeLoginPage = () => {
  const router = useRouter()
  const { login, isLoading } = useAuthStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const requestedNext = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('next')
  const registerHref = requestedNext ? `/decode/register?next=${encodeURIComponent(requestedNext)}` : '/decode/register'

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    try {
      await login(email.trim(), password)
      const requestedPath = new URLSearchParams(window.location.search).get('next')
      const returnPath = requestedPath?.startsWith('/decode/') && !requestedPath.startsWith('//')
        ? requestedPath
        : '/decode/projects'
      router.replace(returnPath)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign in failed. Check your details and try again.')
    }
  }

  return (
    <DecodeAuthFrame eyebrow="Your workspace" title="Welcome back." description="Sign in to return to your pages and their source.">
      <form onSubmit={submit}>
        <div className="decode-auth-fields">
          <label className="decode-auth-field" htmlFor="decode-login-email">
            Email address
            <input id="decode-login-email" autoComplete="email" autoFocus required type="email" value={email} onChange={event => setEmail(event.target.value)} />
          </label>
          <label className="decode-auth-field" htmlFor="decode-login-password">
            Password
            <input id="decode-login-password" autoComplete="current-password" required type="password" value={password} onChange={event => setPassword(event.target.value)} />
          </label>
        </div>
        {error && <p className="decode-auth-error" role="alert">{error}</p>}
        <button className="decode-auth-submit" type="submit" disabled={isLoading}>{isLoading ? 'Signing in' : 'Sign in'}</button>
      </form>
      <p className="decode-auth-switch">New to DeCode? <Link href={registerHref}>Create an account</Link></p>
    </DecodeAuthFrame>
  )
}
/* @arkzen:web:page:login:end */

/* @arkzen:web:page:register */
/* @arkzen:web:page:layout:+guest */
import { useRouter } from 'next/navigation'

const DecodeRegisterPage = () => {
  const router = useRouter()
  const { register, isLoading } = useAuthStore()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const requestedNext = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('next')
  const loginHref = requestedNext ? `/decode/login?next=${encodeURIComponent(requestedNext)}` : '/decode/login'

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    if (password !== confirmation) {
      setError('The passwords do not match.')
      return
    }
    try {
      await register(name.trim(), email.trim(), password, confirmation)
      const requestedPath = new URLSearchParams(window.location.search).get('next')
      const returnPath = requestedPath?.startsWith('/decode/') && !requestedPath.startsWith('//')
        ? requestedPath
        : '/decode/projects'
      router.replace(returnPath)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your account could not be created. Check your details and try again.')
    }
  }

  return (
    <DecodeAuthFrame eyebrow="Start designing" title="Make a place for your ideas." description="Create an account to save your pages and continue working on them later.">
      <form onSubmit={submit}>
        <div className="decode-auth-fields">
          <label className="decode-auth-field" htmlFor="decode-register-name">
            Name
            <input id="decode-register-name" autoComplete="name" autoFocus maxLength={80} required value={name} onChange={event => setName(event.target.value)} />
          </label>
          <label className="decode-auth-field" htmlFor="decode-register-email">
            Email address
            <input id="decode-register-email" autoComplete="email" required type="email" value={email} onChange={event => setEmail(event.target.value)} />
          </label>
          <label className="decode-auth-field" htmlFor="decode-register-password">
            Password
            <input id="decode-register-password" autoComplete="new-password" minLength={8} required type="password" value={password} onChange={event => setPassword(event.target.value)} />
          </label>
          <label className="decode-auth-field" htmlFor="decode-register-confirm">
            Confirm password
            <input id="decode-register-confirm" autoComplete="new-password" minLength={8} required type="password" value={confirmation} onChange={event => setConfirmation(event.target.value)} />
          </label>
        </div>
        {error && <p className="decode-auth-error" role="alert">{error}</p>}
        <button className="decode-auth-submit" type="submit" disabled={isLoading}>{isLoading ? 'Creating account' : 'Create account'}</button>
      </form>
      <p className="decode-auth-switch">Already have an account? <Link href={loginHref}>Sign in</Link></p>
    </DecodeAuthFrame>
  )
}
/* @arkzen:web:page:register:end */

/* @arkzen:web:page:invite */
/* @arkzen:web:page:layout:+guest */
const DecodeInvitePage = () => {
  const { user } = useAuthStore()
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [joinedWorkspace, setJoinedWorkspace] = useState<DecodeWorkspace | null>(null)

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get('token') ?? '')
  }, [])

  const acceptInvite = async () => {
    if (!token) {
      setError('This invitation link is missing its token.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const payload = await decodeApi(`/invites/${encodeURIComponent(token)}/accept`, { method: 'POST' })
      const workspace = isRecord(payload) ? payload.workspace : null
      if (!isDecodeWorkspace(workspace)) throw new Error('The server returned an invalid workspace.')
      setJoinedWorkspace(workspace)
      window.localStorage.setItem('decode:workspace', String(workspace.id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The invitation could not be accepted.')
    } finally {
      setBusy(false)
    }
  }

  const nextPath = `/decode/invite?token=${encodeURIComponent(token)}`
  return (
    <DecodeAuthFrame eyebrow="Workspace invitation" title={joinedWorkspace ? 'You are in.' : 'Join a workspace.'} description={joinedWorkspace ? `You now have access to ${joinedWorkspace.name}.` : 'Accept this invitation to collaborate on projects in a shared workspace.'}>
      {error && <p className="decode-auth-error" role="alert">{error}</p>}
      {joinedWorkspace ? (
        <Link className="dc-primary-button" href={`/decode/projects?workspace=${joinedWorkspace.id}`}>Open workspace <ArrowRight size={14} /></Link>
      ) : user ? (
        <button className="decode-auth-submit" type="button" disabled={busy || !token} onClick={() => void acceptInvite()}>{busy ? 'Accepting invitation…' : 'Accept invitation'}</button>
      ) : (
        <div className="decode-auth-switch">
          <p>Sign in with the email address that received this invitation.</p>
          <Link href={`/decode/login?next=${encodeURIComponent(nextPath)}`}>Sign in to continue</Link>
          <br />
          <Link href={`/decode/register?next=${encodeURIComponent(nextPath)}`}>Create an account</Link>
        </div>
      )}
    </DecodeAuthFrame>
  )
}
/* @arkzen:web:page:invite:end */

/* @arkzen:web:page:share */
/* @arkzen:web:page:layout:guest */
const DecodeSharePage = () => {
  const [projectName, setProjectName] = useState('')
  const [pages, setPages] = useState<SitePage[]>([])
  const [activePageId, setActivePageId] = useState('')
  const [viewport, setViewport] = useState<Viewport>('desktop')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const activePage = pages.find(page => page.id === activePageId) ?? pages[0]
  const frameWidth = viewport === 'desktop' ? 920 : viewport === 'tablet' ? 680 : 390
  const exportHtml = () => {
    try {
      downloadText(`${projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'decode-site'}.html`, makeHtml(activePage?.sections ?? []), 'text/html;charset=utf-8')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The HTML file could not be downloaded.')
    }
  }

  useEffect(() => {
    let active = true
    const rawId = new URLSearchParams(window.location.search).get('project')
    const projectId = Number(rawId)
    if (!rawId || !Number.isSafeInteger(projectId) || projectId < 1) {
      setError('This preview link is incomplete.')
      setLoading(false)
      return () => { active = false }
    }
    decodeApi(`/public/${projectId}`)
      .then(payload => {
        if (!isRecord(payload) || typeof payload.name !== 'string' || typeof payload.data !== 'string') {
          throw new Error('The server returned an invalid public project.')
        }
        const document = parseProjectDocument(payload.data)
        if (!active) return
        setProjectName(payload.name)
        setPages(document.pages)
        setActivePageId(document.pages[0].id)
      })
      .catch(cause => {
        if (active) setError(cause instanceof Error ? cause.message : 'This public preview could not be loaded.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  if (loading) return <main className="decode-loading"><span className="decode-live-dot" />Loading public preview…</main>
  if (error || !activePage) return <main className="decode-error"><img className="decode-brand-mark" src="/tatemonos/decode/assets/images/decode-mark.svg" alt="" /><h1>Preview unavailable</h1><p>{error ?? 'This project has no pages to preview.'}</p><Link className="decode-primary-button" href="/decode">Visit DeCode <ArrowRight size={14} /></Link></main>

  return (
    <main className="decode-app">
      <header className="decode-topbar">
        <Link className="decode-brand" href="/decode"><img className="decode-brand-mark" src="/tatemonos/decode/assets/images/decode-mark.svg" alt="" /><span className="decode-brand-name">DeCode</span></Link>
        <div className="decode-top-divider" />
        <strong className="decode-public-title">{projectName}</strong>
        <div className="decode-top-spacer" />
        <span className="decode-live-tag"><Globe2 size={13} /> Public preview</span>
        <button className="decode-primary-button" type="button" onClick={exportHtml}><Download size={14} /> Export HTML</button>
      </header>
      <div className="decode-modebar">
        <div className="decode-page-controls">
          <label className="decode-page-select-label" htmlFor="decode-public-page">Page</label>
          <select id="decode-public-page" className="decode-page-select" value={activePage.id} onChange={event => setActivePageId(event.target.value)}>
            {pages.map(page => <option key={page.id} value={page.id}>{page.name}</option>)}
          </select>
        </div>
        <div className="decode-canvas-controls">
          <div className="decode-viewport-group" role="group" aria-label="Preview width">
            <button className={`decode-viewport-button${viewport === 'desktop' ? ' is-active' : ''}`} type="button" aria-label="Desktop preview" aria-pressed={viewport === 'desktop'} onClick={() => setViewport('desktop')}><Monitor size={14} /></button>
            <button className={`decode-viewport-button${viewport === 'tablet' ? ' is-active' : ''}`} type="button" aria-label="Tablet preview" aria-pressed={viewport === 'tablet'} onClick={() => setViewport('tablet')}><Tablet size={14} /></button>
            <button className={`decode-viewport-button${viewport === 'mobile' ? ' is-active' : ''}`} type="button" aria-label="Mobile preview" aria-pressed={viewport === 'mobile'} onClick={() => setViewport('mobile')}><Smartphone size={14} /></button>
          </div>
          <span className="decode-viewport-label">{frameWidth} px</span>
        </div>
      </div>
      <div className="decode-canvas-scroll">
        <div className="decode-frame-wrap" style={{ width: frameWidth, maxWidth: '100%' }}>
          <div className="decode-frame-meta"><span><span className="decode-live-dot" /> Shared page</span><span className="decode-frame-dimensions">{frameWidth} × auto</span></div>
          <div className="decode-page-frame">
            {activePage.sections.filter(section => section.visible).map(section => (
              <CanvasSectionView key={section.id} section={section} selected={false} onSelect={() => {}} interactive={false} />
            ))}
          </div>
        </div>
      </div>
    </main>
  )
}
/* @arkzen:web:page:share:end */
