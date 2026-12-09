<?php

// ============================================================
// ARKZEN GENERATED MODEL — Feedback
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T15:22:40.264948Z
// ============================================================

namespace App\Models\Arkzen\Decode;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Feedback extends Model
{
    use HasFactory;

    protected $connection = 'decode';

    protected $table = 'decode_feedbacks';

    protected $fillable = [
        'user_id',
        'category',
        'message',
        'status'
    ];

    protected $casts = [
        'id' => 'integer',
        'user_id' => 'integer'
    ];


}
