<?php

// ============================================================
// ARKZEN GENERATED MODEL — Workspace
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T14:34:24.872062Z
// ============================================================

namespace App\Models\Arkzen\Decode;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Workspace extends Model
{
    use HasFactory;

    protected $connection = 'decode';

    protected $table = 'decode_workspaces';

    protected $fillable = [
        'owner_id',
        'name',
        'description',
        'color',
        'canvas_data',
        'canvas_version'
    ];

    protected $casts = [
        'id' => 'integer',
        'owner_id' => 'integer',
        'canvas_version' => 'integer'
    ];


}
