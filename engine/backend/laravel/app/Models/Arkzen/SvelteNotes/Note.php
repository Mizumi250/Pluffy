<?php

// ============================================================
// ARKZEN GENERATED MODEL — Note
// Tatemono: svelte-notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T15:23:18.298420Z
// ============================================================

namespace App\Models\Arkzen\SvelteNotes;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Note extends Model
{
    use HasFactory;

    protected $connection = 'svelte_notes';

    protected $table = 'svelte_notes_notes';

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
