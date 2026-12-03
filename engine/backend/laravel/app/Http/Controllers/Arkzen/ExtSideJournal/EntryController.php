<?php

// ============================================================
// ARKZEN GENERATED CONTROLLER — EntryController
// Tatemono: ext-side-journal
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-03T06:52:03.827964Z
// ============================================================

namespace App\Http\Controllers\Arkzen\ExtSideJournal;

use App\Http\Controllers\Controller;
use App\Models\Arkzen\ExtSideJournal\Entry;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;

class EntryController extends Controller
{
    /**
     * List entries
     */
    public function index(Request $request): JsonResponse
    {
        $query = Entry::query();


        $perPage = $request->get('per_page', 50);
        $results = $query->paginate($perPage);

        return response()->json($results);
    }

    /**
     * Add an entry
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'body' => 'sometimes|string'
        ]);

        $entry = Entry::create($validated);

        return response()->json($entry, 201);
    }

    /**
     * Delete an entry
     */
    public function destroy(Entry $entry): JsonResponse
    {
        $entry->delete();

        return response()->json(['message' => 'Entry deleted']);
    }
}
