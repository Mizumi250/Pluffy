<?php

// ============================================================
// ARKZEN GENERATED CONTROLLER — SyncSnapshotController
// Tatemono: kakitori
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:33:22.147704Z
// ============================================================

namespace App\Http\Controllers\Arkzen\Kakitori;

use App\Http\Controllers\Controller;
use App\Models\Arkzen\Kakitori\SyncSnapshot;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;

class SyncSnapshotController extends Controller
{
    use AuthorizesRequests;

    /**
     * List snapshots. The app keeps the row whose user_id is the signed in user. v1 is meant for one owner, see the notes in the plan.
     */
    public function index(Request $request): JsonResponse
    {
        $query = SyncSnapshot::query();


        $perPage = $request->get('per_page', 15);
        $results = $query->paginate($perPage);

        return response()->json($results);
    }

    /**
     * Create the first cloud snapshot of this learner's study data
     */
    public function store(Request $request): JsonResponse
    {
        $this->authorize('create', SyncSnapshot::class);
        $validated = $request->validate([
            'user_id' => 'required|integer',
            'device_name' => 'sometimes|nullable|string|max:80',
            'payload' => 'required|string',
            'client_updated_at' => 'required|integer',
            'version' => 'sometimes|integer'
        ]);

        $syncSnapshot = SyncSnapshot::create($validated);

        return response()->json($syncSnapshot, 201);
    }

    /**
     * Replace the cloud snapshot with the latest study data from a device
     */
    public function update(Request $request, SyncSnapshot $syncSnapshot): JsonResponse
    {
        $this->authorize('update', $syncSnapshot);
        $validated = $request->validate([
            'device_name' => 'sometimes|nullable|string|max:80',
            'payload' => 'sometimes|string',
            'client_updated_at' => 'sometimes|integer',
            'version' => 'sometimes|integer'
        ]);

        $syncSnapshot->update($validated);

        return response()->json($syncSnapshot);
    }

    /**
     * Delete the cloud snapshot
     */
    public function destroy(SyncSnapshot $syncSnapshot): JsonResponse
    {
        $this->authorize('delete', $syncSnapshot);
        $syncSnapshot->delete();

        return response()->json(['message' => 'Cloud copy deleted']);
    }
}
