<?php

// ============================================================
// ARKZEN GENERATED MODEL — Note
// Tatemono: flutter-notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:30:13.627510Z
// ============================================================

namespace App\Models\Arkzen\FlutterNotes;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Note extends Model
{
    use HasFactory;

    protected $connection = 'flutter_notes';

    protected $table = 'flutter_notes_notes';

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
