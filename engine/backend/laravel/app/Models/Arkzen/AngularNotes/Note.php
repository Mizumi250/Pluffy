<?php

// ============================================================
// ARKZEN GENERATED MODEL — Note
// Tatemono: angular-notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T17:04:53.956150Z
// ============================================================

namespace App\Models\Arkzen\AngularNotes;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Note extends Model
{
    use HasFactory;

    protected $connection = 'angular_notes';

    protected $table = 'angular_notes_notes';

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
