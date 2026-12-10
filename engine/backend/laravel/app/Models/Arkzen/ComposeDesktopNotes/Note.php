<?php

// ============================================================
// ARKZEN GENERATED MODEL — Note
// Tatemono: compose-desktop-notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T14:34:16.112675Z
// ============================================================

namespace App\Models\Arkzen\ComposeDesktopNotes;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Note extends Model
{
    use HasFactory;

    protected $connection = 'compose_desktop_notes';

    protected $table = 'compose_desktop_notes_notes';

    protected $fillable = [
        'title',
        'body',
        'pinned'
    ];

    protected $casts = [
        'id' => 'integer',
        'pinned' => 'boolean'
    ];


}
