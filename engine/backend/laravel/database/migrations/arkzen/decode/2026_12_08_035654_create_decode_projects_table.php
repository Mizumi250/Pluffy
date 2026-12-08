<?php

// ============================================================
// ARKZEN GENERATED MIGRATION — decode_projects
// Connection: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T03:56:54.852173Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'decode';

    public function up(): void
    {
        Schema::connection('decode')->create('decode_projects', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id');
            $table->string('name', 80);
            $table->text('description')->nullable();
            $table->string('workspace', 80)->nullable();
            $table->longText('data');
            $table->boolean('is_public')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('decode')->dropIfExists('decode_projects');
    }
};
