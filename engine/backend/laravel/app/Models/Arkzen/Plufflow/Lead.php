<?php

// ============================================================
// ARKZEN GENERATED MODEL — Lead
// Tatemono: plufflow
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T07:51:36.193497Z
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
        'lat',
        'lon',
        'follow_sent',
        'status',
        'starred',
        'follow_up',
        'notes'
    ];

    protected $casts = [
        'id' => 'integer',
        'lat' => 'decimal:2',
        'lon' => 'decimal:2',
        'follow_sent' => 'boolean',
        'starred' => 'boolean'
    ];


}
