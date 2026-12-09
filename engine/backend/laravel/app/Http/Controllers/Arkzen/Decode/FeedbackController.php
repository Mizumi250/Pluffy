<?php

// ============================================================
// ARKZEN GENERATED CONTROLLER — FeedbackController
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T15:22:40.325449Z
// ============================================================

namespace App\Http\Controllers\Arkzen\Decode;

use App\Http\Controllers\Controller;
use App\Models\Arkzen\Decode\Feedback;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;

class FeedbackController extends Controller
{
    /**
     * List the signed-in user's feedback
     */
    public function list(Request $request): JsonResponse
    {
        $rows = \App\Models\Arkzen\Decode\Feedback::where('user_id', $request->user()->id)
            ->orderByDesc('created_at')
            ->get();
        return response()->json(['data' => $rows]);
    }

    /**
     * Submit feedback
     */
    public function submit(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'category' => 'required|string|max:40',
            'message' => 'required|string|max:4000',
        ]);
        $validated['user_id'] = $request->user()->id;
        $feedback = \App\Models\Arkzen\Decode\Feedback::create($validated);
        return response()->json($feedback, 201);
    }
}
