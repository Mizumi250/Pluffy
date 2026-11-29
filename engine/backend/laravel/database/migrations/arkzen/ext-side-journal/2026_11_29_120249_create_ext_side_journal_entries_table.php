<?php

// ============================================================
// ARKZEN GENERATED MIGRATION — ext_side_journal_entries
// Connection: ext_side_journal
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-11-29T12:02:49.753973Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'ext_side_journal';

    public function up(): void
    {
        Schema::connection('ext_side_journal')->create('ext_side_journal_entries', function (Blueprint $table) {
            $table->string('title', 255);
            $table->text('body')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('ext_side_journal')->dropIfExists('ext_side_journal_entries');
    }
};
