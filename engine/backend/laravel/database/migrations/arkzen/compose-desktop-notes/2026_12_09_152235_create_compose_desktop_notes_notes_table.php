<?php

// ============================================================
// ARKZEN GENERATED MIGRATION — compose_desktop_notes_notes
// Connection: compose_desktop_notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T15:22:35.543590Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'compose_desktop_notes';

    public function up(): void
    {
        Schema::connection('compose_desktop_notes')->create('compose_desktop_notes_notes', function (Blueprint $table) {
            $table->id();
            $table->string('title', 160);
            $table->text('body')->nullable();
            $table->boolean('pinned')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('compose_desktop_notes')->dropIfExists('compose_desktop_notes_notes');
    }
};
