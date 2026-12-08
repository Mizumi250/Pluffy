<?php

// ============================================================
// ARKZEN GENERATED ROUTES — webmcp-lab
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T17:06:37.844422Z
// Resources: Room
// Custom controllers: 
// ============================================================

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Arkzen\WebmcpLab\RoomController;

// ── Room ─────────────────────────────
Route::middleware(['api'])
    ->prefix('/api/webmcp-lab')
    ->group(function () {

        // List the rooms with their light, climate and lock state
        Route::get('/rooms', [RoomController::class, 'index']);

        // Change the lights, temperature or lock of one room
        Route::put('/{room}', [RoomController::class, 'update']);

    });
