<?php

// ============================================================
// ARKZEN GENERATED MODEL — Project
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:03:22.817390Z
// ============================================================

namespace App\Models\Arkzen\Decode;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Project extends Model
{
    use HasFactory;

    protected $connection = 'decode';

    protected $table = 'decode_projects';

    protected $fillable = [
        'user_id',
        'name',
        'description',
        'workspace',
        'workspace_id',
        'data',
        'is_public'
    ];

    protected $casts = [
        'id' => 'integer',
        'workspace_id' => 'integer',
        'is_public' => 'boolean'
    ];


}
