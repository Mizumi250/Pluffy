<?php

// ============================================================
// ARKZEN GENERATED MIGRATION — plufflow_mail_logs
// Connection: plufflow
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T06:49:58.329895Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'plufflow';

    public function up(): void
    {
        Schema::connection('plufflow')->create('plufflow_mail_logs', function (Blueprint $table) {
            $table->id();
            $table->integer('user_id')->nullable();
            $table->string('to_email', 160);
            $table->string('subject', 255);
            $table->string('mail_class', 160);
            $table->string('status', 20)->default('sent');
            $table->text('error')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('plufflow')->dropIfExists('plufflow_mail_logs');
    }
};
