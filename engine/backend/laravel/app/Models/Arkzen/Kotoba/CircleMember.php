<?php

// ============================================================
// ARKZEN GENERATED MODEL — CircleMember
// Tatemono: kotoba
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-03T08:58:12.237552Z
// ============================================================

namespace App\Models\Arkzen\Kotoba;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class CircleMember extends Model
{
    use HasFactory;

    protected $connection = 'kotoba';

    protected $table = 'kotoba_circle_members';

    protected $fillable = [
        'circle_id',
        'user_id'
    ];

    protected $casts = [
        'id' => 'integer',
        'circle_id' => 'integer',
        'user_id' => 'integer'
    ];


}
