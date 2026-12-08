<?php

// ============================================================
// ARKZEN GENERATED MIGRATION — nuxt_notes_notes
// Connection: nuxt_notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T03:14:50.086329Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'nuxt_notes';

    public function up(): void
    {
        Schema::connection('nuxt_notes')->create('nuxt_notes_notes', function (Blueprint $table) {
            $table->id();
            $table->string('title', 160);
            $table->text('body')->nullable();
            $table->boolean('pinned')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('nuxt_notes')->dropIfExists('nuxt_notes_notes');
    }
};
