<?php

// ============================================================
// ARKZEN GENERATED MODEL — MailLog
// Tatemono: plufflow
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:04:37.878631Z
// ============================================================

namespace App\Models\Arkzen\Plufflow;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class MailLog extends Model
{
    use HasFactory;

    protected $connection = 'plufflow';

    protected $table = 'plufflow_mail_logs';

    protected $fillable = [
        'user_id',
        'to_email',
        'subject',
        'mail_class',
        'status',
        'error'
    ];

    protected $casts = [
        'id' => 'integer',
        'user_id' => 'integer'
    ];


}
