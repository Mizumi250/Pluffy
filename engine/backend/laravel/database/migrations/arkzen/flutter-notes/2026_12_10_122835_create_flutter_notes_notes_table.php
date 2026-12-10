<?php

// ============================================================
// ARKZEN GENERATED MIGRATION — flutter_notes_notes
// Connection: flutter_notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:28:35.227002Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'flutter_notes';

    public function up(): void
    {
        Schema::connection('flutter_notes')->create('flutter_notes_notes', function (Blueprint $table) {
            $table->id();
            $table->string('title', 160);
            $table->text('body')->nullable();
            $table->boolean('pinned')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('flutter_notes')->dropIfExists('flutter_notes_notes');
    }
};
