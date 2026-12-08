<?php

// ============================================================
// ARKZEN GENERATED MIGRATION — sveltekit_notes_notes
// Connection: sveltekit_notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T12:54:33.845522Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'sveltekit_notes';

    public function up(): void
    {
        Schema::connection('sveltekit_notes')->create('sveltekit_notes_notes', function (Blueprint $table) {
            $table->id();
            $table->string('title', 160);
            $table->text('body')->nullable();
            $table->boolean('pinned')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('sveltekit_notes')->dropIfExists('sveltekit_notes_notes');
    }
};
