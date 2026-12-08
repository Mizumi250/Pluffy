<?php

// ============================================================
// ARKZEN GENERATED MIGRATION — vue_notes_notes
// Connection: vue_notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T03:15:15.403328Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'vue_notes';

    public function up(): void
    {
        Schema::connection('vue_notes')->create('vue_notes_notes', function (Blueprint $table) {
            $table->id();
            $table->string('title', 160);
            $table->text('body')->nullable();
            $table->boolean('pinned')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('vue_notes')->dropIfExists('vue_notes_notes');
    }
};
