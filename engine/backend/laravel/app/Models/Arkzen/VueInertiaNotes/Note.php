<?php

// ============================================================
// ARKZEN GENERATED MODEL — Note
// Tatemono: vue-inertia-notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T17:06:35.079316Z
// ============================================================

namespace App\Models\Arkzen\VueInertiaNotes;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Note extends Model
{
    use HasFactory;

    protected $connection = 'vue_inertia_notes';

    protected $table = 'vue_inertia_notes_notes';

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
