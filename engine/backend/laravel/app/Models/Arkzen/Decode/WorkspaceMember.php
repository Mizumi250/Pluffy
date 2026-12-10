<?php

// ============================================================
// ARKZEN GENERATED MODEL — WorkspaceMember
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:03:22.855426Z
// ============================================================

namespace App\Models\Arkzen\Decode;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class WorkspaceMember extends Model
{
    use HasFactory;

    protected $connection = 'decode';

    protected $table = 'decode_workspace_members';

    protected $fillable = [
        'workspace_id',
        'user_id',
        'role'
    ];

    protected $casts = [
        'id' => 'integer',
        'workspace_id' => 'integer',
        'user_id' => 'integer'
    ];


}
