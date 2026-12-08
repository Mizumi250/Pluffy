<?php

// ============================================================
// ARKZEN GENERATED CONTROLLER — DecodePublicController
// Tatemono: decode
// Type: Custom Route Controller (no model/resource)
// DO NOT EDIT DIRECTLY. Edit the @arkzen:routes block in the tatemono instead.
// Generated: 2026-12-08T05:05:01.292362Z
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
        return response()->json($project);
    }

}
