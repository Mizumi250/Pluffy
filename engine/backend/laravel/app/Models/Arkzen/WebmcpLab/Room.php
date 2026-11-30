<?php

// ============================================================
// ARKZEN GENERATED MODEL — Room
// Tatemono: webmcp-lab
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-11-30T05:53:39.905402Z
// ============================================================

namespace App\Models\Arkzen\WebmcpLab;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Room extends Model
{
    use HasFactory;

    protected $connection = 'webmcp_lab';

    protected $table = 'webmcp_lab_rooms';

    protected $fillable = [
        'name',
        'floor',
        'px',
        'py',
        'pw',
        'ph',
        'lights_on',
        'brightness',
        'temp_c',
        'locked'
    ];

    protected $casts = [
        'floor' => 'integer',
        'px' => 'integer',
        'py' => 'integer',
        'pw' => 'integer',
        'ph' => 'integer',
        'lights_on' => 'boolean',
        'brightness' => 'integer',
        'temp_c' => 'integer',
        'locked' => 'boolean'
    ];


}
