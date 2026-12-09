<?php

// ============================================================
// ARKZEN GENERATED MODEL — WorkspaceInvite
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T07:37:06.686913Z
// ============================================================

namespace App\Models\Arkzen\Decode;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class WorkspaceInvite extends Model
{
    use HasFactory;

    protected $connection = 'decode';

    protected $table = 'decode_workspace_invites';

    protected $fillable = [
        'workspace_id',
        'email',
        'role',
        'token',
        'invited_by',
        'expires_at',
        'accepted_at'
    ];

    protected $casts = [
        'id' => 'integer',
        'workspace_id' => 'integer',
        'invited_by' => 'integer',
        'expires_at' => 'datetime',
        'accepted_at' => 'datetime'
    ];


}
