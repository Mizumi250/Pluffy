<?php

// ============================================================
// ARKZEN GENERATED MODEL — Note
// Tatemono: nuxt-notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T07:38:14.451525Z
// ============================================================

namespace App\Models\Arkzen\NuxtNotes;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Note extends Model
{
    use HasFactory;

    protected $connection = 'nuxt_notes';

    protected $table = 'nuxt_notes_notes';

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
