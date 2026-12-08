<?php

// ============================================================
// ARKZEN GENERATED MIGRATION — angular_notes_notes
// Connection: angular_notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T03:14:08.303537Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'angular_notes';

    public function up(): void
    {
        Schema::connection('angular_notes')->create('angular_notes_notes', function (Blueprint $table) {
            $table->id();
            $table->string('title', 160);
            $table->text('body')->nullable();
            $table->boolean('pinned')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('angular_notes')->dropIfExists('angular_notes_notes');
    }
};
