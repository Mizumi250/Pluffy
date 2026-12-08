<?php

// ============================================================
// ARKZEN GENERATED MIGRATION — decode_workspace_members
// Connection: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T12:53:46.234200Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'decode';

    public function up(): void
    {
        Schema::connection('decode')->create('decode_workspace_members', function (Blueprint $table) {
            $table->id();
            $table->integer('workspace_id');
            $table->integer('user_id');
            $table->string('role', 16)->default('editor');

            $table->unique(['workspace_id', 'user_id']);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('decode')->dropIfExists('decode_workspace_members');
    }
};
