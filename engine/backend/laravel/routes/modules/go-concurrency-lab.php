<?php

// ============================================================
// ARKZEN GENERATED ROUTES — go-concurrency-lab
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-11-28T15:42:29.960566Z
// Resources: Task
// Custom controllers: 
// ============================================================

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Arkzen\GoConcurrencyLab\TaskController;

// ── Task ─────────────────────────────
Route::middleware(['api'])
    ->prefix('/api/go-concurrency-lab/tasks')
    ->group(function () {

        // index
        Route::get('/', [TaskController::class, 'index']);

        // store
        Route::post('/', [TaskController::class, 'store']);

    });
