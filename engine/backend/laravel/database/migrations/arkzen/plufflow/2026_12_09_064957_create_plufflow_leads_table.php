<?php

// ============================================================
// ARKZEN GENERATED MIGRATION — plufflow_leads
// Connection: plufflow
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T06:49:57.415358Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'plufflow';

    public function up(): void
    {
        Schema::connection('plufflow')->create('plufflow_leads', function (Blueprint $table) {
            $table->id();
            $table->string('osm_id', 60)->unique();
            $table->string('name', 255);
            $table->string('category', 80);
            $table->string('address', 255)->nullable();
            $table->string('phone', 80)->nullable();
            $table->string('email', 160)->nullable();
            $table->string('website', 255)->nullable();
            $table->string('status', 20)->default('new');
            $table->boolean('starred')->default(false);
            $table->string('follow_up', 10)->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('plufflow')->dropIfExists('plufflow_leads');
    }
};
