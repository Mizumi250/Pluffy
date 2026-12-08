<?php

// ============================================================
// ARKZEN GENERATED UPDATE MIGRATION — decode_projects
// Connection: decode
// Generated: 2026-12-08T12:53:43.116628Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'decode';

    public function up(): void
    {
        Schema::connection('decode')->table('decode_projects', function (Blueprint $table) {
            $table->integer('workspace_id')->nullable();
        });
    }

    public function down(): void
    {
        // Reverse if needed
    }
};
