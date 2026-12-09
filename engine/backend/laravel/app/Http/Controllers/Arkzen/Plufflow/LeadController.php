<?php

// ============================================================
// ARKZEN GENERATED CONTROLLER — LeadController
// Tatemono: plufflow
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T07:51:36.456325Z
// ============================================================

namespace App\Http\Controllers\Arkzen\Plufflow;

use App\Http\Controllers\Controller;
use App\Models\Arkzen\Plufflow\Lead;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;

class LeadController extends Controller
{
    /**
     * List saved leads
     */
    public function index(Request $request): JsonResponse
    {
        $query = Lead::query();


        $results = $query->orderBy('created_at', 'desc')->get();

        return response()->json($results);
    }

    /**
     * Save a lead
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'osm_id' => 'required|string|max:60',
            'name' => 'required|string|max:255',
            'category' => 'required|string|max:80',
            'address' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:80',
            'email' => 'nullable|string|max:160',
            'website' => 'nullable|string|max:255',
            'lat' => 'nullable|numeric',
            'lon' => 'nullable|numeric'
        ]);

        $lead = Lead::create($validated);

        return response()->json($lead, 201);
    }

    /**
     * Update a lead
     */
    public function update(Request $request, Lead $lead): JsonResponse
    {
        $validated = $request->validate([
            'status' => 'sometimes|in:new,contacted,replied,client,skip',
            'starred' => 'sometimes|boolean',
            'follow_sent' => 'sometimes|boolean',
            'follow_up' => 'nullable|string|max:10',
            'notes' => 'nullable|string',
            'phone' => 'nullable|string|max:80',
            'email' => 'nullable|string|max:160',
            'website' => 'nullable|string|max:255'
        ]);

        $lead->update($validated);

        return response()->json($lead);
    }

    /**
     * Delete a lead
     */
    public function destroy(Lead $lead): JsonResponse
    {
        $lead->delete();

        return response()->json(['message' => 'Lead deleted']);
    }
}
