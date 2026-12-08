<?php

// ============================================================
// ARKZEN GENERATED CONTROLLER — ProjectController
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T05:05:01.276986Z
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
        $query = \App\Models\Arkzen\Decode\Project::where('user_id', $request->user()->id);
        if ($request->filled('search')) {
            $query->where('name', 'like', '%' . $request->string('search') . '%');
        }
        return response()->json(['data' => $query->orderByDesc('updated_at')->get()]);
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
            'data' => 'required|string',
            'is_public' => 'sometimes|boolean',
        ]);
        $validated['user_id'] = $request->user()->id;
        $project = \App\Models\Arkzen\Decode\Project::create($validated);
        return response()->json($project, 201);
    }

    /**
     * Read a project owned by the signed-in user
     */
    public function show(Request $request, Project $project): JsonResponse
    {
        if ($project->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Project not found.'], 404);
        }
        return response()->json($project);
    }

    /**
     * Update a project owned by the signed-in user
     */
    public function update(Request $request, Project $project): JsonResponse
    {
        if ($project->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Project not found.'], 404);
        }
        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:80',
            'description' => 'nullable|string|max:500',
            'workspace' => 'nullable|string|max:80',
            'data' => 'sometimes|required|string',
            'is_public' => 'sometimes|boolean',
        ]);
        $project->update($validated);
        return response()->json($project);
    }

    /**
     * Delete a project owned by the signed-in user
     */
    public function destroy(Request $request, Project $project): JsonResponse
    {
        if ($project->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Project not found.'], 404);
        }
        $project->delete();
        return response()->json(['message' => 'Project deleted.']);
    }
}
