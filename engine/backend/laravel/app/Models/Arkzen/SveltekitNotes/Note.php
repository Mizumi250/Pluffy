<?php

// ============================================================
// ARKZEN GENERATED MODEL — Note
// Tatemono: sveltekit-notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T17:06:23.471479Z
// ============================================================

namespace App\Models\Arkzen\SveltekitNotes;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Note extends Model
{
    use HasFactory;

    protected $connection = 'sveltekit_notes';

    protected $table = 'sveltekit_notes_notes';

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
