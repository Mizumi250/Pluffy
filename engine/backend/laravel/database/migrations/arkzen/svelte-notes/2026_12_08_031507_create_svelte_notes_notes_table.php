<?php

// ============================================================
// ARKZEN GENERATED MIGRATION — svelte_notes_notes
// Connection: svelte_notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T03:15:07.202937Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'svelte_notes';

    public function up(): void
    {
        Schema::connection('svelte_notes')->create('svelte_notes_notes', function (Blueprint $table) {
            $table->id();
            $table->string('title', 160);
            $table->text('body')->nullable();
            $table->boolean('pinned')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('svelte_notes')->dropIfExists('svelte_notes_notes');
    }
};
