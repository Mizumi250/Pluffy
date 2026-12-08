<?php

// ============================================================
// ARKZEN GENERATED MIGRATION — decode_workspaces
// Connection: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T12:53:44.524072Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'decode';

    public function up(): void
    {
        Schema::connection('decode')->create('decode_workspaces', function (Blueprint $table) {
            $table->id();
            $table->integer('owner_id');
            $table->string('name', 80);
            $table->text('description')->nullable();
            $table->string('color', 7)->default('#2858d8');
            $table->longText('canvas_data')->nullable();
            $table->integer('canvas_version')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('decode')->dropIfExists('decode_workspaces');
    }
};
