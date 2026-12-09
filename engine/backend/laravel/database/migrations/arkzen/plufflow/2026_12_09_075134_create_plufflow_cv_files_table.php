<?php

// ============================================================
// ARKZEN GENERATED MIGRATION — plufflow_cv_files
// Connection: plufflow
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T07:51:34.440245Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'plufflow';

    public function up(): void
    {
        Schema::connection('plufflow')->create('plufflow_cv_files', function (Blueprint $table) {
            $table->id();
            $table->integer('user_id')->nullable();
            $table->string('original_name', 255);
            $table->string('stored_name', 255);
            $table->string('mime_type', 120);
            $table->integer('size_bytes');
            $table->string('disk_path', 255);
            $table->boolean('is_image');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('plufflow')->dropIfExists('plufflow_cv_files');
    }
};
