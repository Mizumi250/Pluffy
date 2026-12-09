<?php

// ============================================================
// ARKZEN GENERATED UPDATE MIGRATION — plufflow_leads
// Connection: plufflow
// Generated: 2026-12-09T07:38:29.839850Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'plufflow';

    public function up(): void
    {
        Schema::connection('plufflow')->table('plufflow_leads', function (Blueprint $table) {
            $table->decimal('lat', 9, 6)->nullable();
            $table->decimal('lon', 9, 6)->nullable();
            $table->boolean('follow_sent')->default(false);
        });
    }

    public function down(): void
    {
        // Reverse if needed
    }
};
