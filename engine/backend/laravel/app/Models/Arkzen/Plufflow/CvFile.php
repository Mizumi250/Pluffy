<?php

// ============================================================
// ARKZEN GENERATED MODEL — CvFile
// Tatemono: plufflow
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:30:50.529034Z
// ============================================================

namespace App\Models\Arkzen\Plufflow;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class CvFile extends Model
{
    use HasFactory;

    protected $connection = 'plufflow';

    protected $table = 'plufflow_cv_files';

    protected $fillable = [
        'user_id',
        'original_name',
        'stored_name',
        'mime_type',
        'size_bytes',
        'disk_path',
        'is_image'
    ];

    protected $casts = [
        'id' => 'integer',
        'user_id' => 'integer',
        'size_bytes' => 'integer',
        'is_image' => 'boolean'
    ];


}
