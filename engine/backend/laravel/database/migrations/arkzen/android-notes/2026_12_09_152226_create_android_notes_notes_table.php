<?php

// ============================================================
// ARKZEN GENERATED MIGRATION — android_notes_notes
// Connection: android_notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T15:22:26.388780Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'android_notes';

    public function up(): void
    {
        Schema::connection('android_notes')->create('android_notes_notes', function (Blueprint $table) {
            $table->id();
            $table->string('title', 160);
            $table->text('body')->nullable();
            $table->boolean('pinned')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('android_notes')->dropIfExists('android_notes_notes');
    }
};
