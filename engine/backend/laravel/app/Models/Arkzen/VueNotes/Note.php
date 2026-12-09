<?php

// ============================================================
// ARKZEN GENERATED MODEL — Note
// Tatemono: vue-notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T06:50:34.843655Z
// ============================================================

namespace App\Models\Arkzen\VueNotes;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Note extends Model
{
    use HasFactory;

    protected $connection = 'vue_notes';

    protected $table = 'vue_notes_notes';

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
