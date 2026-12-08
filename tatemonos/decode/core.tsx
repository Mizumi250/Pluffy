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
    'is_public' => 'sometimes|boolean',
]);
if (array_key_exists('workspace_id', $validated)) {
    $workspaceId = $validated['workspace_id'];
    if ($workspaceId === null) {
        $validated['workspace'] = null;
    } else {
        $workspace = \App\Models\Arkzen\Decode\Workspace::find($workspaceId);
        $targetMembership = \App\Models\Arkzen\Decode\WorkspaceMember::where('workspace_id', $workspaceId)
            ->where('user_id', $userId)
            ->first();
        if (!$workspace || !$targetMembership || !in_array($targetMembership->role, ['owner', 'editor'], true)) {
            return response()->json(['message' => 'You cannot move this project to that workspace.'], 403);
        }
        $validated['workspace'] = $workspace->name;
    }
}
$project->update($validated);
return response()->json(array_merge($project->toArray(), ['can_edit' => true]));
/* @arkzen:endpoint:php:update:end */

/* @arkzen:endpoint:php:destroy
*/
$userId = $request->user()->id;
$workspaceOwnerId = $project->workspace_id
    ? \App\Models\Arkzen\Decode\Workspace::where('id', $project->workspace_id)->value('owner_id')
    : null;
if ((int) $project->user_id !== (int) $userId && (int) $workspaceOwnerId !== (int) $userId) {
    return response()->json(['message' => 'Project not found.'], 404);
}
$project->delete();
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
$project->update(['workspace_id' => $workspaceId, 'workspace' => $workspaceName]);
return response()->json($project);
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
if ($workspace->owner_id !== $userId && !$membership) {
    return response()->json(['message' => 'Workspace not found.'], 404);
}
return response()->json($workspace);
/* @arkzen:endpoint:php:getWorkspace:end */

/* @arkzen:endpoint:php:editWorkspace
*/
$workspace = \App\Models\Arkzen\Decode\Workspace::find($request->route('workspace'));
if (!$workspace) {
    return response()->json(['message' => 'Workspace not found.'], 404);
}
if ($workspace->owner_id !== $request->user()->id) {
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
if ($workspace->owner_id !== $request->user()->id) {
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
if (!$workspace || ($workspace->owner_id !== $userId && !$access)) {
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
return response()->json($project);
/* @arkzen:handler:php:publicProject:end */

/* @arkzen:handler:php:acceptInvite
*/
$token = $params[0] ?? '';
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
  LogOut,
  Monitor,
  MoreHorizontal,
  MousePointer2,
  Plus,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  Smartphone,
  Star,
  Trash,
  Tablet,
  Trash2,
  Type,
  Upload,
  Users,
  X,
} from 'lucide-react'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'

export type SectionKind = 'nav' | 'hero' | 'story' | 'gallery' | 'cta'
export type TextAlign = 'left' | 'center'
type CodeTab = 'jsx' | 'css' | 'html'
export type Viewport = 'desktop' | 'tablet' | 'mobile'

export type CanvasSection = {
  id: string
  kind: SectionKind
  label: string
  title: string
  body: string
  accent: string
  background: string
  fontSize: number
  align: TextAlign
  visible: boolean
  imageUrl?: string
  imageAlt?: string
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
export type DecodeFeedback = { id: number; category: string; message: string; status: string; created_at: string }
export type EditorPreferences = { viewport: Viewport; mode: 'design' | 'code' }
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

const SECTION_KINDS: SectionKind[] = ['nav', 'hero', 'story', 'gallery', 'cta']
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

const SECTION_OPTIONS: { kind: SectionKind; label: string; icon: typeof Type }[] = [
  { kind: 'nav', label: 'Navigation', icon: Columns3 },
  { kind: 'hero', label: 'Hero', icon: Columns3 },
  { kind: 'story', label: 'Text block', icon: Type },
  { kind: 'gallery', label: 'Collection', icon: Image },
  { kind: 'cta', label: 'Call to action', icon: MousePointer2 },
]

function isCanvasSection(value: unknown): value is CanvasSection {
  if (typeof value !== 'object' || value === null) return false
  const section = value as Record<string, unknown>
  return (
    typeof section.id === 'string' &&
    typeof section.kind === 'string' &&
    SECTION_KINDS.some(kind => kind === section.kind) &&
    typeof section.label === 'string' &&
    typeof section.title === 'string' &&
    typeof section.body === 'string' &&
    isHexColor(section.accent) &&
    isHexColor(section.background) &&
    typeof section.fontSize === 'number' &&
    section.fontSize >= 10 &&
    section.fontSize <= 100 &&
    (section.align === 'left' || section.align === 'center') &&
    typeof section.visible === 'boolean' &&
    (section.imageUrl === undefined || (typeof section.imageUrl === 'string' && isSafeImageUrl(section.imageUrl))) &&
    (section.imageAlt === undefined || (typeof section.imageAlt === 'string' && section.imageAlt.length <= 160))
  )
}

function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)
}

function isSafeImageUrl(value: string): boolean {
  return /^https?:\/\//i.test(value) || /^data:image\/(?:png|jpeg|webp|gif|avif);base64,/i.test(value)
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
    value.sections.every(isCanvasSection)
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
  if (
    !Array.isArray(assets) || !assets.every(isProjectAsset) ||
    !Array.isArray(revisions) || !revisions.every(isProjectRevision) ||
    !Array.isArray(comments) || !comments.every(isProjectComment)
  ) {
    throw new Error('This project contains invalid saved items. It was not changed.')
  }
  return {
    version: 1,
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
  const defaults: EditorPreferences = { viewport: 'desktop', mode: 'design' }
  if (typeof window === 'undefined') return defaults
  try {
    const raw = window.localStorage.getItem('decode:editor-preferences')
    if (!raw) return defaults
    const value: unknown = JSON.parse(raw)
    if (
      isRecord(value) &&
      (value.viewport === 'desktop' || value.viewport === 'tablet' || value.viewport === 'mobile') &&
      (value.mode === 'design' || value.mode === 'code')
    ) return { viewport: value.viewport, mode: value.mode }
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

function downloadText(filename: string, content: string, mimeType: string): void {
  const url = window.URL.createObjectURL(new Blob([content], { type: mimeType }))
  const link = window.document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => window.URL.revokeObjectURL(url), 1000)
}

function makeSection(kind: SectionKind): CanvasSection {
  const presets: Record<Exclude<SectionKind, 'nav'>, Omit<CanvasSection, 'id' | 'kind' | 'visible'>> = {
    hero: {
      label: 'Hero section',
      title: 'A good place to begin.',
      body: 'Introduce the idea behind your page in a few clear words.',
      accent: '#2858d8',
      background: '#edf2ff',
      fontSize: 52,
      align: 'left',
    },
    story: {
      label: 'Text block',
      title: 'Made with intention.',
      body: 'Share the details that make this work meaningful.',
      accent: '#2858d8',
      background: '#ffffff',
      fontSize: 40,
      align: 'left',
    },
    gallery: {
      label: 'Collection',
      title: 'A few favorites.',
      body: 'A considered selection, with room for each piece to speak.',
      accent: '#2858d8',
      background: '#ffffff',
      fontSize: 38,
      align: 'left',
    },
    cta: {
      label: 'Call to action',
      title: 'Make it yours.',
      body: 'Give visitors one clear next step.',
      accent: '#2858d8',
      background: '#e6edff',
      fontSize: 42,
      align: 'center',
    },
  }
  const preset = kind === 'nav' ? presets.story : presets[kind]
  return { ...preset, id: `section-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, kind, visible: true }
}

function makeJsx(sections: CanvasSection[]): string {
  const blocks = sections.filter(section => section.visible).map(section => {
    const title = JSON.stringify(section.title)
    const body = JSON.stringify(section.body)
    const background = JSON.stringify(section.background)
    const accent = JSON.stringify(section.accent)

    if (section.kind === 'nav') {
      return `      <header className="site-nav" style={{ backgroundColor: ${background}, '--accent': ${accent}, '--heading-size': ${JSON.stringify(`${section.fontSize}px`)} } as React.CSSProperties}>
        <a className="site-logo" href="/">{${title}}</a>
        <nav aria-label="Main navigation"><a href="#collection">Collection</a><a href="#story">Our story</a></nav>
        <a className="site-link" href="#collection">Explore <span aria-hidden="true">↗</span></a>
      </header>`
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

    return `      <section id="${tag}" className="site-section site-section--${tag}" style={{ backgroundColor: ${background}, '--accent': ${accent}, '--heading-size': ${JSON.stringify(`${section.fontSize}px`)}, textAlign: ${JSON.stringify(section.align)} } as React.CSSProperties}>
        <p className="section-label">{${eyebrow}}</p>
        <${headingTag}>{${title}}</${headingTag}>
        <p className="section-copy">{${body}}</p>${extra}
      </section>`
  })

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
  background: var(--accent, #2858d8);
  border-radius: 999px;
  color: #fff;
  display: inline-flex;
  gap: 14px;
  margin-top: 20px;
  padding: 13px 20px;
}

.site-section--cta h2,
.site-section--cta .section-copy { margin-left: auto; margin-right: auto; }

@media (max-width: 640px) {
  .site-nav nav { display: none; }
  .site-section--hero { min-height: 360px; padding-right: 43%; }
  .collection-grid { gap: 8px; }
}`
}

function makeHtml(sections: CanvasSection[]): string {
  const markup = sections.filter(section => section.visible).map(section => {
    const tag = section.kind === 'nav' ? 'header' : 'section'
    if (section.kind === 'nav') {
      return `<header class="site-nav" style="background-color:${section.background};--accent:${section.accent}">
  <a class="site-logo" href="#">${escapeHtml(section.title)}</a>
  <nav aria-label="Main navigation"><a href="#collection">Collection</a><a href="#story">Our story</a></nav>
  <a class="site-link" href="#collection">Explore <span aria-hidden="true">↗</span></a>
</header>`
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
    return `<section id="${id}" class="site-section site-section--${section.kind}" style="background-color:${section.background};--accent:${section.accent};--heading-size:${section.fontSize}px;text-align:${section.align}">
  <p class="section-label">${escapeHtml(section.label)}</p>
  <${heading}>${escapeHtml(section.title)}</${heading}>
  <p class="section-copy">${escapeHtml(section.body)}</p>
  ${section.kind === 'hero' ? `<div class="hero-art"${heroAria}>${image}</div>` : ''}
  ${gallery}
  ${action}
</section>`
  })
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
  children,
}: {
  active: string
  title: string
  description: string
  actions?: React.ReactNode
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
  const navigation = [
    { key: 'projects', label: 'Projects', href: '/decode/projects', icon: Home },
    { key: 'templates', label: 'Templates', href: '/decode/templates', icon: LayoutTemplate },
    { key: 'assets', label: 'Assets', href: '/decode/assets', icon: Image },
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
}: {
  project: DecodeProject
  onDelete: (project: DecodeProject) => void
  onOpen: (project: DecodeProject) => void
}) {
  const { user } = useAuthStore()
  const canDelete = project.user_id === user?.id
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
        {canDelete && <button type="button" className="dc-icon-action" onClick={() => onDelete(project)} aria-label={`Delete ${project.name}`}><Trash2 size={15} /></button>}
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
}: {
  section: CanvasSection
  selected: boolean
  onSelect: () => void
}) {
  const className = `decode-canvas-section decode-canvas-section--${section.kind}${selected ? ' is-selected' : ''}`
  const style = {
    backgroundColor: section.background,
    '--section-accent': section.accent,
    '--heading-size': `${section.fontSize}px`,
    '--text-align': section.align,
  } as React.CSSProperties

  if (section.kind === 'nav') {
    return (
      <header className={className} style={style}>
        <div className="preview-nav">
          <strong>{section.title}</strong>
          <nav aria-label="Preview navigation"><span>Collection</span><span>Our story</span></nav>
          <span className="preview-nav-action">Explore <ArrowRight size={13} /></span>
        </div>
        <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />
      </header>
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
      <button className="decode-select-target" type="button" onClick={onSelect} aria-label={`Select ${section.label}`} />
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
.dc-workspace-columns > section { min-width: 0; }
.dc-workspace-columns .dc-form-panel { max-width: none; }
.dc-workspace-columns h2 { color: #394353; font-size: 13px; margin: 0; }
.dc-workspace-actions, .dc-member-actions { align-items: center; display: flex; flex-wrap: wrap; gap: 9px; }
.dc-member-role { background: #fff; border: 1px solid #dfe4ec; border-radius: 6px; color: #536071; font: inherit; font-size: 10px; min-height: 32px; max-width: 160px; padding: 6px 8px; }
.dc-member-role:focus-visible { border-color: #5272ce; outline: 3px solid #2858d822; }
.dc-form-panel input[type="color"] { min-height: 38px; padding: 3px; width: 66px; }
.dc-success-message { background: #edf8f1; border: 1px solid #d6ebdd; border-radius: 7px; color: #287044; font-size: 11px; margin: 0 0 14px; padding: 10px 12px; }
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
.dc-landing { background: #fff; color: #202838; font-family: "Segoe UI Variable", "Avenir Next", "Trebuchet MS", sans-serif; min-height: 100vh; }
.dc-landing-header { align-items: center; border-bottom: 1px solid #edf0f5; display: flex; gap: 24px; justify-content: space-between; margin: 0 auto; max-width: 1320px; padding: 16px clamp(20px, 5vw, 72px); }
.dc-landing-header nav { display: flex; gap: 24px; margin-left: auto; }
.dc-landing-header nav a { color: #697483; font-size: 11px; text-decoration: none; }
.dc-landing-hero { align-items: center; display: grid; gap: clamp(32px, 7vw, 90px); grid-template-columns: minmax(0, .9fr) minmax(360px, 1.1fr); margin: 0 auto; max-width: 1320px; min-height: 570px; padding: 58px clamp(20px, 7vw, 100px); }
.dc-landing-hero h1 { color: #202838; font-size: clamp(38px, 5.3vw, 66px); letter-spacing: -.065em; line-height: 1.02; margin: 14px 0 18px; max-width: 570px; }
.dc-landing-hero > div > p:not(.dc-kicker) { color: #778191; font-size: 13px; line-height: 1.75; margin: 0 0 25px; max-width: 430px; }
.dc-landing-hero > img { display: block; max-width: 100%; }
.dc-landing-process { border-top: 1px solid #e4e8ef; display: flex; gap: 28px; justify-content: space-between; margin: 0 auto; max-width: 1140px; padding: 24px clamp(20px, 7vw, 100px) 40px; }
.dc-landing-process p { color: #5d6878; font-size: 13px; line-height: 1.55; margin: 0; max-width: 255px; }
.dc-landing-process strong { color: #3156b5; display: block; font-size: 11px; margin-bottom: 5px; }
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
  .dc-data-row { align-items: flex-start; }
  .dc-page-heading { align-items: flex-start; flex-direction: column; }
  .dc-landing-header { gap: 12px; padding: 14px 16px; }
  .dc-landing-header nav { display: none; }
  .dc-landing-hero { grid-template-columns: 1fr; min-height: 0; padding: 60px 24px 42px; }
  .dc-landing-hero > img { grid-row: 1; }
  .dc-landing-hero h1 { font-size: clamp(40px, 12vw, 58px); }
  .dc-landing-process { flex-direction: column; gap: 16px; padding: 24px; }
}
.decode-app {
  --decode-blue: #2858d8;
  --decode-blue-dark: #1d43ab;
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

.decode-app * { box-sizing: border-box; }
.decode-app button, .decode-app input, .decode-app textarea, .decode-app select { font: inherit; }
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
  align-items: center;
  background: var(--decode-blue);
  border-radius: 8px;
  color: #fff;
  display: flex;
  font-size: 16px;
  font-weight: 750;
  height: 29px;
  justify-content: center;
  letter-spacing: -0.08em;
  width: 29px;
}

.decode-brand-name { font-size: 14px; font-weight: 720; letter-spacing: -0.035em; }
.decode-top-divider { background: var(--decode-line); height: 22px; width: 1px; }
.decode-project-name { border: 0; border-radius: 6px; color: #333a47; font-size: 12px; font-weight: 600; outline: 0; padding: 6px; width: 150px; }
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
.decode-shortcut { color: #89919d; font-size: 10px; }
.decode-shortcut kbd { background: #f4f5f8; border: 1px solid #e5e8ee; border-radius: 4px; color: #687281; font: inherit; margin: 0 2px; padding: 2px 4px; }
.decode-mobile-tool { display: none !important; }

.decode-editor {
  display: grid;
  flex: 1;
  grid-template-columns: 248px minmax(0, 1fr) 286px;
  min-height: 0;
}
.decode-sidebar {
  background: var(--decode-panel);
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.decode-left-panel { border-right: 1px solid var(--decode-line); }
.decode-right-panel { border-left: 1px solid var(--decode-line); }
.decode-panel-heading { align-items: center; display: flex; justify-content: space-between; min-height: 55px; padding: 0 17px; }
.decode-panel-heading h2 { font-size: 12px; font-weight: 700; letter-spacing: -.01em; margin: 0; }
.decode-panel-heading p { color: #8a929e; font-size: 10px; margin: 4px 0 0; }
.decode-panel-heading-content { min-width: 0; }
.decode-subtle-icon { align-items: center; background: transparent; border: 0; border-radius: 6px; color: #88919e; cursor: pointer; display: flex; height: 29px; justify-content: center; width: 29px; }
.decode-subtle-icon:hover { background: #f2f4f8; color: #343c49; }
.decode-subtle-icon:disabled { cursor: not-allowed; opacity: .4; }
.decode-side-tabs { border-bottom: 1px solid #eef0f4; display: flex; gap: 13px; overflow-x: auto; padding: 0 10px; scrollbar-width: none; }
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
.decode-layer-name { flex: 1; font-size: 11px; text-align: left; }
.decode-layer-index { color: #a3aab4; font-size: 9px; font-variant-numeric: tabular-nums; }
.decode-layer-hidden { opacity: .45; }
.decode-empty-search { color: #9199a5; font-size: 11px; line-height: 1.6; padding: 15px 9px; }
.decode-insert-list { display: grid; gap: 8px; grid-template-columns: 1fr 1fr; padding: 14px 12px; }
.decode-insert-button { align-items: center; background: #fff; border: 1px solid #e9ecf1; border-radius: 7px; color: #545e6d; cursor: pointer; display: flex; flex-direction: column; font-size: 10px; gap: 9px; justify-content: center; min-height: 75px; transition: border .15s, background .15s, color .15s; }
.decode-insert-button svg { color: #6a7daa; }
.decode-insert-button:hover { background: #f5f8ff; border-color: #cbd9ff; color: var(--decode-blue); }
.decode-insert-button:hover svg { color: var(--decode-blue); }
.decode-sidebar-footnote { border-top: 1px solid #f0f1f4; color: #929aa6; font-size: 10px; line-height: 1.55; margin-top: auto; padding: 12px 16px; }

.decode-workspace { display: flex; flex-direction: column; min-width: 0; position: relative; }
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
.decode-page-frame .decode-canvas-section { border-bottom: 1px solid #f0efeb; position: relative; }
.decode-page-frame .decode-canvas-section.is-selected { outline: 2px solid #4d79ef; outline-offset: -2px; }
.decode-select-target { background: transparent; border: 0; cursor: pointer; inset: 0; position: absolute; width: 100%; z-index: 2; }
.decode-select-target:focus-visible { outline: 2px solid #2858d8; outline-offset: -3px; }
.preview-nav { align-items: center; color: #33352f; display: flex; height: 67px; justify-content: space-between; padding: 0 6.5%; }
.preview-nav > strong { color: #27354f; font-size: var(--heading-size, 20px); letter-spacing: -.07em; }
.preview-nav nav { color: #777a75; display: flex; font-size: 10px; gap: 22px; }
.preview-nav-action { align-items: center; color: #3d4d70; display: flex; font-size: 10px; gap: 6px; }
.decode-canvas-section--hero { min-height: 340px; }
.preview-content { padding: 60px 8%; position: relative; text-align: var(--text-align, left); }
.preview-content--hero { min-height: 340px; padding-right: 42%; }
.preview-eyebrow { color: var(--section-accent, #2858d8); font-size: 9px; font-weight: 700; letter-spacing: .13em; margin: 0 0 14px; text-transform: uppercase; }
.preview-content h2 { color: #2b2d28; font-family: Georgia, "Times New Roman", serif; font-size: var(--heading-size, 40px); font-weight: 400; letter-spacing: -.055em; line-height: 1.04; margin: 0; max-width: 510px; }
.preview-copy { color: #75766f; font-size: 11px; line-height: 1.75; margin: 14px 0 0; max-width: 340px; }
.preview-action { align-items: center; background: var(--section-accent, #2858d8); border-radius: 4px; color: #fff; display: inline-flex; font-size: 10px; gap: 14px; margin-top: 22px; padding: 11px 14px; }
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
.decode-canvas-section--gallery .preview-content { padding-bottom: 35px; }
.preview-products { display: grid; gap: 11px; grid-template-columns: repeat(3, 1fr); margin-top: 26px; }
.preview-product { color: #5c605b; display: flex; flex-direction: column; font-size: 9px; gap: 8px; }
.product-shape { align-items: center; background: #e9e5db; display: flex; height: 92px; justify-content: center; overflow: hidden; position: relative; }
.product-shape::before { background: linear-gradient(115deg, #b9a995, #d6c9b8 60%, #ad9c87); content: ""; height: 46px; position: absolute; width: 42px; }
.product-shape--1::before { border-radius: 25% 25% 35% 35%; }
.product-shape--1 span { background: #b7a792; border-radius: 50%; height: 7px; position: absolute; top: 23px; width: 19px; }
.product-shape--2 { background: #e8ebee; }
.product-shape--2::before { background: linear-gradient(105deg, #778ba9, #a5b2c3 58%, #687b99); border-radius: 30% 30% 16% 16% / 16% 16% 8% 8%; height: 55px; width: 38px; }
.product-shape--3 { background: #edf0e9; }
.product-shape--3::before { background: linear-gradient(115deg, #9aab96, #bdc5b4 60%, #879483); border-radius: 50% 50% 42% 42%; height: 33px; width: 58px; }
.decode-canvas-section--cta .preview-content { padding-bottom: 55px; padding-top: 55px; text-align: center; }
.preview-content--cta { align-items: center; display: flex; flex-direction: column; }
.preview-content--cta .preview-copy { max-width: 370px; }
.decode-canvas-section--story .preview-content { padding-bottom: 62px; padding-top: 62px; }

.decode-inspector-scroll { flex: 1; min-height: 0; overflow: auto; padding-bottom: 24px; }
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
.decode-color-control code { color: #75808e; font-size: 10px; margin-left: 8px; }
.decode-range-row { align-items: center; display: flex; gap: 9px; }
.decode-range-row input { accent-color: var(--decode-blue); flex: 1; height: 3px; }
.decode-range-value { color: #7d8794; font-size: 10px; min-width: 30px; text-align: right; }
.decode-align-control { background: #f3f5f8; border-radius: 6px; display: flex; gap: 3px; padding: 3px; }
.decode-align-control button { align-items: center; background: transparent; border: 0; border-radius: 4px; color: #858e9a; cursor: pointer; display: flex; flex: 1; height: 28px; justify-content: center; }
.decode-align-control button.is-active { background: #fff; box-shadow: 0 1px 3px #1f2b421a; color: var(--decode-blue); }
.decode-inspector-actions { display: flex; gap: 7px; padding: 13px 16px; }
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
.decode-code-empty { color: #87919e; font-size: 11px; padding: 32px; text-align: center; }
.decode-live-tag { align-items: center; color: #89929f; display: inline-flex; font-size: 9px; gap: 5px; }
.decode-live-dot { background: #68a77d; border-radius: 50%; height: 6px; width: 6px; }
.decode-toast { align-items: center; background: #263248; border-radius: 7px; bottom: 21px; box-shadow: 0 8px 24px #17243b30; color: #fff; display: flex; font-size: 11px; gap: 8px; left: 50%; max-width: calc(100% - 32px); padding: 10px 14px; position: fixed; transform: translateX(-50%); z-index: 10; }
.decode-toast.is-error { background: #8b3740; }
.decode-empty-state { align-items: center; color: #8e97a4; display: flex; flex-direction: column; font-size: 11px; gap: 8px; justify-content: center; min-height: 180px; text-align: center; }

@media (max-width: 1120px) {
  .decode-editor { grid-template-columns: 220px minmax(0, 1fr); }
  .decode-topbar { gap: 8px; padding: 0 12px; }
  .decode-brand { flex-basis: 105px; }
  .decode-project-name { width: 130px; }
  .decode-workspace-name { max-width: 95px; }
  .decode-right-panel { background: #fff; bottom: 0; box-shadow: -10px 0 35px #1e2b4518; max-width: min(320px, 90vw); position: fixed; right: 0; top: 96px; transform: translateX(105%); transition: transform .2s ease; width: 286px; z-index: 5; }
  .decode-right-panel.is-mobile-open { transform: translateX(0); }
  .decode-mobile-tool { display: inline-flex !important; }
}
@media (max-width: 700px) {
  .dc-workspace-columns { grid-template-columns: 1fr; }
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
  .decode-app *, .decode-app *::before, .decode-app *::after { scroll-behavior: auto !important; transition-duration: .01ms !important; }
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
  const [leftTab, setLeftTab] = useState<'layers' | 'insert' | 'history' | 'comments'>('layers')
  const [codeTab, setCodeTab] = useState<CodeTab>('jsx')
  const [mode, setMode] = useState<'design' | 'code'>(() => getEditorPreferences().mode)
  const [viewport, setViewport] = useState<Viewport>(() => getEditorPreferences().viewport)
  const [search, setSearch] = useState('')
  const [mobilePanel, setMobilePanel] = useState<'layers' | 'inspector' | null>(null)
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
    if (!loadComplete || !projectId || loadError || !canEdit || pages.length === 0) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      saveQueue.current = saveQueue.current.then(async () => {
        if (cancelled) return
        setSaving(true)
        setSaveError(null)
        const document: ProjectDocument = { version: 1, pages, assets, revisions, comments, outputFormat }
        try {
          const payload = await decodeApi(`/projects/${projectId}`, {
            method: 'PUT',
            body: JSON.stringify({
              name: projectName,
              description,
              workspace: workspace || null,
              workspace_id: workspaceId,
              data: JSON.stringify(document),
            }),
          })
          const saved = getProjectFromPayload(payload)
          if (!cancelled) {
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

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault()
        setMode(current => current === 'design' ? 'code' : 'design')
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  const selectedSection = sections.find(section => section.id === selectedId) ?? sections[0]
  const visibleLayers = useMemo(() => {
    const term = search.trim().toLowerCase()
    return sections.filter(section => section.label.toLowerCase().includes(term) || section.title.toLowerCase().includes(term))
  }, [search, sections])

  const frameWidth = viewport === 'desktop' ? 920 : viewport === 'tablet' ? 680 : 390
  const generatedCode = codeTab === 'html' ? makeHtml(sections) : codeTab === 'jsx' ? makeJsx(sections) : makeCss()
  const selectedIndex = sections.findIndex(section => section.id === selectedId)

  const updateSelected = (changes: Partial<CanvasSection>) => {
    setSections(current => current.map(section => section.id === selectedId ? { ...section, ...changes } : section))
  }

  const addSection = (kind: SectionKind) => {
    const section = makeSection(kind)
    const insertAt = selectedIndex < 0 ? sections.length : selectedIndex + 1
    setSections(current => [...current.slice(0, insertAt), section, ...current.slice(insertAt)])
    setSelectedId(section.id)
    setLeftTab('layers')
    setToast({ message: `${section.label} added to the page.`, error: false })
  }

  const moveSelected = (offset: number) => {
    const targetIndex = selectedIndex + offset
    if (targetIndex < 0 || targetIndex >= sections.length) return
    setSections(current => {
      const next = [...current]
      const [moved] = next.splice(selectedIndex, 1)
      next.splice(targetIndex, 0, moved)
      return next
    })
  }

  const deleteSelected = () => {
    if (!selectedSection || sections.length <= 1) return
    const next = sections.filter(section => section.id !== selectedId)
    setSections(next)
    setSelectedId(next[Math.max(0, selectedIndex - 1)].id)
    setToast({ message: 'Section removed.', error: false })
  }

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
      pages: pages.map(page => ({ ...page, sections: page.sections.map(section => ({ ...section })) })),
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
      pages: pages.map(page => ({ ...page, sections: page.sections.map(section => ({ ...section })) })),
    }
    const restoredPages = revision.pages.map(page => ({ ...page, sections: page.sections.map(section => ({ ...section })) }))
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
    updateSelected({ visible: !section.visible })
  }

  const iconForKind = (kind: SectionKind) => {
    if (kind === 'nav') return <Columns3 size={14} />
    if (kind === 'hero') return <Image size={14} />
    if (kind === 'gallery') return <Columns3 size={14} />
    if (kind === 'cta') return <MousePointer2 size={14} />
    return <Type size={14} />
  }

  if (!loadComplete) {
    return <main className="decode-loading"><span className="decode-live-dot" />Loading project from your workspace…</main>
  }
  if (loadError || !projectId) {
    return (
      <main className="decode-error">
        <div className="decode-brand-mark">D</div>
        <h1>Project could not be opened</h1>
        <p>{loadError ?? 'Open a project from your workspace before using the editor.'}</p>
        <Link className="decode-primary-button" href="/decode/projects"><ArrowLeft size={14} /> Back to projects</Link>
      </main>
    )
  }

  return (
    <main className="decode-app">
      <header className="decode-topbar">
        <Link className="decode-brand" href="/decode/projects">
          <div className="decode-brand-mark">D</div>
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
          {canEdit && <button className="decode-text-button" type="button" onClick={saveRevision}><Star size={13} /> Save version</button>}
          {canEdit && <button className="decode-text-button" type="button" onClick={togglePublicLink}>
            <Globe2 size={13} /> {isPublic ? 'Shared' : 'Share'}
          </button>}
          {canEdit && isPublic && <button className="decode-icon-button" type="button" aria-label="Copy public preview link" onClick={copyShareLink}><Copy size={14} /></button>}
          <button aria-label="Export HTML" className="decode-primary-button" title="Export HTML" type="button" onClick={downloadHtml}><Download size={14} /> Export HTML</button>
          <button
            aria-label="Open layers panel"
            className="decode-icon-button decode-mobile-tool"
            type="button"
            onClick={() => setMobilePanel(mobilePanel === 'layers' ? null : 'layers')}
          >
            <Layers3 size={16} />
          </button>
          <button
            aria-label="Open inspector panel"
            className="decode-icon-button decode-mobile-tool"
            type="button"
            onClick={() => setMobilePanel(mobilePanel === 'inspector' ? null : 'inspector')}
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
          <span className="decode-live-tag"><span className="decode-live-dot" /> Live preview</span>
        </div>
      </div>

      {!canEdit && <div className="decode-readonly-note" role="status">View-only access. You can inspect the design and export its HTML.</div>}
      <div className={`decode-editor${canEdit ? '' : ' is-readonly'}`}>
        <aside className={`decode-sidebar decode-left-panel${mobilePanel === 'layers' ? ' is-mobile-open' : ''}`} aria-label="Page structure">
          <div className="decode-panel-heading">
            <div className="decode-panel-heading-content"><h2>Page structure</h2><p>{sections.length} sections</p></div>
            <button className="decode-subtle-icon" type="button" aria-label="Add section" onClick={() => setLeftTab('insert')}><Plus size={16} /></button>
          </div>
          <div className="decode-side-tabs" role="tablist" aria-label="Page panel">
            <button className={`decode-side-tab${leftTab === 'layers' ? ' is-active' : ''}`} role="tab" aria-selected={leftTab === 'layers'} type="button" onClick={() => setLeftTab('layers')}>Layers</button>
            <button className={`decode-side-tab${leftTab === 'insert' ? ' is-active' : ''}`} role="tab" aria-selected={leftTab === 'insert'} type="button" onClick={() => setLeftTab('insert')}>Add section</button>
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
                ) : visibleLayers.map(section => (
                  <button
                    className={`decode-layer-row${section.id === selectedId ? ' is-selected' : ''}${!section.visible ? ' decode-layer-hidden' : ''}`}
                    key={section.id}
                    type="button"
                    onClick={() => { setSelectedId(section.id); setMobilePanel(null) }}
                  >
                    {iconForKind(section.kind)}
                    <span className="decode-layer-name">{section.label}</span>
                    <span className="decode-layer-index">{String(sections.indexOf(section) + 1).padStart(2, '0')}</span>
                  </button>
                ))}
              </div>
              <div className="decode-sidebar-footnote">Choose a layer to edit its content and style. Use the inspector arrows to change its order.</div>
            </>
          ) : leftTab === 'insert' ? (
            <>
              <div className="decode-insert-list">
                {SECTION_OPTIONS.map(option => {
                  const Icon = option.icon
                  return (
                    <button className="decode-insert-button" key={option.kind} type="button" onClick={() => addSection(option.kind)}>
                      <Icon size={18} strokeWidth={1.7} />{option.label}
                    </button>
                  )
                })}
              </div>
              <div className="decode-sidebar-footnote">New sections are placed after the selected layer and can be edited right away.</div>
            </>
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
                maxLength={40}
                placeholder="New page name"
                value={newPageName}
                onChange={event => setNewPageName(event.target.value)}
                onKeyDown={event => { if (event.key === 'Enter') addPage() }}
              />
              <button className="decode-subtle-icon" type="button" aria-label="Add page" title="Add page" onClick={addPage}><Plus size={15} /></button>
              <button className="decode-subtle-icon" type="button" aria-label={`Delete ${activePage?.name ?? 'page'}`} title="Delete page" disabled={pages.length <= 1} onClick={deletePage}><Trash2 size={14} /></button>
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
                  {sections.filter(section => section.visible).map(section => (
                    <CanvasSectionView
                      key={section.id}
                      section={section}
                      selected={section.id === selectedId}
                      onSelect={() => setSelectedId(section.id)}
                    />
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
                  <div className="decode-code-filename">{codeTab === 'jsx' ? 'page.tsx' : codeTab === 'css' ? 'page.css' : 'index.html'} <button className="decode-outline-button" type="button" onClick={copyCode}><Copy size={12} /> Copy</button></div>
                </div>
                <pre className="decode-code-block"><code>{generatedCode}</code></pre>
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
              <div className="decode-inspector-scroll">
                <div className="decode-inspector-section">
                  <div className="decode-inspector-label">Content <span><Layers3 size={12} /> {selectedSection.kind}</span></div>
                  <label className="decode-field-label" htmlFor="decode-title">Title</label>
                  <textarea id="decode-title" className="decode-textarea" maxLength={140} value={selectedSection.title} onChange={event => updateSelected({ title: event.target.value })} />
                  {selectedSection.kind !== 'nav' && (
                    <>
                      <label className="decode-field-label" htmlFor="decode-body">Supporting text</label>
                      <textarea id="decode-body" className="decode-textarea" maxLength={240} value={selectedSection.body} onChange={event => updateSelected({ body: event.target.value })} />
                    </>
                  )}
                </div>
                <div className="decode-inspector-section">
                  <div className="decode-inspector-label">Typography <span>{selectedSection.fontSize}px</span></div>
                  <label className="decode-field-label" htmlFor="decode-size">Heading size</label>
                  <div className="decode-range-row">
                    <input id="decode-size" type="range" min="24" max="68" step="1" value={selectedSection.fontSize} onChange={event => updateSelected({ fontSize: Number(event.target.value) })} />
                    <span className="decode-range-value">{selectedSection.fontSize}px</span>
                  </div>
                  {selectedSection.kind !== 'nav' && (
                    <>
                      <label className="decode-field-label">Alignment</label>
                      <div className="decode-align-control" role="group" aria-label="Text alignment">
                        <button className={selectedSection.align === 'left' ? 'is-active' : ''} type="button" aria-label="Align left" aria-pressed={selectedSection.align === 'left'} onClick={() => updateSelected({ align: 'left' })}><AlignLeft size={14} /></button>
                        <button className={selectedSection.align === 'center' ? 'is-active' : ''} type="button" aria-label="Align center" aria-pressed={selectedSection.align === 'center'} onClick={() => updateSelected({ align: 'center' })}><AlignCenter size={14} /></button>
                      </div>
                    </>
                  )}
                </div>
                <div className="decode-inspector-section">
                  <div className="decode-inspector-label">Color <span>Section</span></div>
                  <label className="decode-field-label" htmlFor="decode-background">Background</label>
                  <div className="decode-color-control">
                    <input id="decode-background" type="color" value={selectedSection.background} onChange={event => updateSelected({ background: event.target.value })} />
                    <code>{selectedSection.background.toUpperCase()}</code>
                  </div>
                  <label className="decode-field-label" htmlFor="decode-accent">Accent</label>
                  <div className="decode-color-control">
                    <input id="decode-accent" type="color" value={selectedSection.accent} onChange={event => updateSelected({ accent: event.target.value })} />
                    <code>{selectedSection.accent.toUpperCase()}</code>
                  </div>
                </div>
                {selectedSection.kind === 'hero' && (
                  <div className="decode-inspector-section">
                    <div className="decode-inspector-label">Artwork <span>{assets.length} images</span></div>
                    <label className="decode-field-label" htmlFor="decode-image-asset">Hero image</label>
                    <select
                      id="decode-image-asset"
                      className="decode-asset-select"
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
                <div className="decode-inspector-section">
                  <div className="decode-inspector-label">Layer order</div>
                  <div className="decode-inspector-actions" style={{ padding: 0 }}>
                    <button className="decode-outline-button" type="button" disabled={selectedIndex <= 0} onClick={() => moveSelected(-1)}><ArrowUp size={12} /> Move up</button>
                    <button className="decode-outline-button" type="button" disabled={selectedIndex >= sections.length - 1} onClick={() => moveSelected(1)}><ArrowDown size={12} /> Move down</button>
                  </div>
                </div>
              </div>
              <div className="decode-inspector-actions">
                <button className="decode-outline-button is-danger" type="button" disabled={sections.length <= 1} onClick={deleteSelected}><Trash2 size={12} /> Remove</button>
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
    <section className="dc-landing-hero">
      <div>
        <p className="dc-kicker">DESIGN TO CODE · YOUR WORK, YOUR WAY</p>
        <h1>A page you can inspect, then ship.</h1>
        <p>Arrange page sections, edit their details, and watch the React, CSS, or HTML take shape beside the design.</p>
        <div className="dc-heading-actions"><Link className="dc-primary-button" href="/decode/register">Create your account <ArrowRight size={14} /></Link><Link className="dc-secondary-button" href="/decode/templates">Browse templates</Link></div>
      </div>
      <img src="/tatemonos/decode/assets/images/landing-canvas.svg" alt="A page layout preview inside the DeCode editor" />
    </section>
    <section className="dc-landing-process" aria-label="How a page takes shape">
      <p><strong>01 / Arrange</strong>Place sections in the order your page needs.</p>
      <p><strong>02 / Refine</strong>Change copy, color, alignment, and heading scale.</p>
      <p><strong>03 / Take it with you</strong>Copy the source or download the finished HTML.</p>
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

  const visibleProjects = projects.filter(project => {
    const matchesWorkspace = workspaceFilter === 'all'
      || (workspaceFilter === 'personal' ? project.workspace_id === null : String(project.workspace_id) === workspaceFilter)
    return matchesWorkspace && project.name.toLowerCase().includes(search.trim().toLowerCase())
  })
  return (
    <AppShell
      active="projects"
      title="Projects"
      description="Your working space for pages, assets, and code."
      actions={<button className="dc-primary-button" type="button" disabled={busy} onClick={createProject}><Plus size={14} /> {busy ? 'Creating…' : 'New project'}</button>}
    >
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      <div className="dc-section-heading"><div><h2>{workspaceFilter === 'personal' ? 'Personal projects' : workspaceFilter === 'all' ? 'All projects' : 'Workspace projects'}</h2><p>{visibleProjects.length} {visibleProjects.length === 1 ? 'project' : 'projects'} shown</p></div></div>
      <input className="dc-search" aria-label="Search projects" placeholder="Search projects…" value={search} onChange={event => setSearch(event.target.value)} />
      {loading ? <div className="dc-loading"><span className="decode-live-dot" />Loading your projects…</div> : visibleProjects.length ? (
        <div className="dc-project-grid">
          {visibleProjects.map(project => (
            <ProjectCard
              key={project.id}
              project={project}
              onOpen={item => window.location.assign(`/decode/editor?project=${item.id}`)}
              onDelete={deleteProject}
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
    <AppShell active="workspaces" title="Workspaces" description="Organize projects and invite collaborators into shared spaces.">
      {error && <div className="dc-inline-error" role="alert">{error}</div>}
      {status && <p className="dc-success-message" role="status">{status}</p>}
      {loading ? <div className="dc-loading"><span className="decode-live-dot" />Loading your workspaces…</div> : (
        <>
          <div className="dc-workspace-columns">
            <form className="dc-form-panel" onSubmit={createWorkspace}>
              <div><h2>Create a workspace</h2><p className="dc-form-hint">Give a team or project group its own shared space.</p></div>
              <label htmlFor="decode-workspace-create-name">Workspace name
                <input id="decode-workspace-create-name" maxLength={80} required value={createName} onChange={event => setCreateName(event.target.value)} />
              </label>
              <label htmlFor="decode-workspace-create-description">Description
                <textarea id="decode-workspace-create-description" maxLength={500} value={createDescription} onChange={event => setCreateDescription(event.target.value)} />
              </label>
              <div><button className="dc-primary-button" type="submit" disabled={busy || !createName.trim()}><Plus size={14} /> {busy ? 'Working…' : 'Create workspace'}</button></div>
            </form>
            <div className="dc-form-panel">
              <label htmlFor="decode-workspace-select">View projects in
                <select id="decode-workspace-select" value={selection} onChange={event => chooseWorkspace(event.target.value)}>
                  <option value="personal">Personal workspace</option>
                  {workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
                </select>
              </label>
              <p className="dc-form-hint">{workspaces.length} shared {workspaces.length === 1 ? 'workspace' : 'workspaces'} available to you.</p>
            </div>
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

          <div className="dc-section-heading"><div><h2>{selectedWorkspace ? selectedWorkspace.name : 'Personal workspace'} projects</h2><p>{visibleProjects.length} {visibleProjects.length === 1 ? 'project' : 'projects'}</p></div></div>
          {visibleProjects.length ? <div className="dc-data-list">
            {visibleProjects.map(project => {
              const canMove = project.user_id === user?.id || selectedWorkspace?.owner_id === user?.id
              return <div className="dc-data-row" key={project.id}>
                <div className="dc-data-row-copy"><strong>{project.name}</strong><p>Updated {formatDate(project.updated_at)}</p></div>
                {canMove && <select className="dc-member-role" aria-label={`Move ${project.name} to a workspace`} value={project.workspace_id === null ? 'personal' : String(project.workspace_id)} onChange={event => void moveProject(project, event.target.value)}>
                  <option value="personal">Personal</option>
                  {workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
                </select>}
                <Link className="dc-secondary-button" href={`/decode/editor?project=${project.id}`}>Open project</Link>
              </div>
            })}
          </div> : <div className="dc-empty"><FolderOpen size={24} /><strong>No projects in this workspace</strong><p>Create a project or move one here from another workspace.</p><Link className="dc-primary-button" href="/decode/projects">Go to projects <ArrowRight size={13} /></Link></div>}
        </>
      )}
    </AppShell>
  )
}
/* @arkzen:web:page:workspaces:end */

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
