<?php

// ============================================================
// ARKZEN GENERATED MODEL — SyncSnapshot
// Tatemono: kakitori
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:33:22.102448Z
// ============================================================

namespace App\Models\Arkzen\Kakitori;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class SyncSnapshot extends Model
{
    use HasFactory;

    protected $connection = 'kakitori';

    protected $table = 'kakitori_sync_snapshots';

    protected $fillable = [
        'user_id',
        'device_name',
        'payload',
        'client_updated_at',
        'version'
    ];

    protected $casts = [
        'id' => 'integer',
        'user_id' => 'integer',
        'client_updated_at' => 'integer',
        'version' => 'integer'
    ];


}
