<?php

// ============================================================
// ARKZEN GENERATED CONTROLLER — RoomController
// Tatemono: webmcp-lab
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-03T06:52:38.375889Z
// ============================================================

namespace App\Http\Controllers\Arkzen\WebmcpLab;

use App\Http\Controllers\Controller;
use App\Models\Arkzen\WebmcpLab\Room;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;

class RoomController extends Controller
{
    /**
     * List the rooms with their light, climate and lock state
     */
    public function index(Request $request): JsonResponse
    {
        $query = Room::query();


        $perPage = $request->get('per_page', 20);
        $results = $query->paginate($perPage);

        return response()->json($results);
    }

    /**
     * Change the lights, temperature or lock of one room
     */
    public function update(Request $request, Room $room): JsonResponse
    {
        $validated = $request->validate([
            'lights_on' => 'sometimes|boolean',
            'brightness' => 'sometimes|integer|min:0|max:100',
            'temp_c' => 'sometimes|integer|min:16|max:30',
            'locked' => 'sometimes|boolean'
        ]);

        $room->update($validated);

        return response()->json($room);
    }
}
