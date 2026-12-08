<?php

// ============================================================
// ARKZEN GENERATED MIGRATION — decode_feedbacks
// Connection: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T05:00:37.946067Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'decode';

    public function up(): void
    {
        Schema::connection('decode')->create('decode_feedbacks', function (Blueprint $table) {
            $table->id();
            $table->integer('user_id');
            $table->string('category', 40);
            $table->text('message');
            $table->string('status', 20)->default('received');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('decode')->dropIfExists('decode_feedbacks');
    }
};
