<?php

// ============================================================
// ARKZEN GENERATED MODEL — Entry
// Tatemono: ext-side-journal
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T06:49:03.077483Z
// ============================================================

namespace App\Models\Arkzen\ExtSideJournal;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Entry extends Model
{
    use HasFactory;

    protected $connection = 'ext_side_journal';

    protected $table = 'ext_side_journal_entries';

    protected $fillable = [
        'title',
        'body'
    ];

    protected $casts = [

    ];


}
