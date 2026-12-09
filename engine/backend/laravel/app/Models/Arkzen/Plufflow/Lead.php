<?php

// ============================================================
// ARKZEN GENERATED MODEL — Lead
// Tatemono: plufflow
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T06:49:58.433291Z
// ============================================================

namespace App\Models\Arkzen\Plufflow;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Lead extends Model
{
    use HasFactory;

    protected $connection = 'plufflow';

    protected $table = 'plufflow_leads';

    protected $fillable = [
        'osm_id',
        'name',
        'category',
        'address',
        'phone',
        'email',
        'website',
        'status',
        'starred',
        'follow_up',
        'notes'
    ];

    protected $casts = [
        'id' => 'integer',
        'starred' => 'boolean'
    ];


}
