<?php

// ============================================================
// ARKZEN GENERATED MODEL — Note
// Tatemono: sveltekit-notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T07:39:11.652752Z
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
