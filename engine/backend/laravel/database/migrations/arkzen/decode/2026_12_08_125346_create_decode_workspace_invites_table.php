<?php

// ============================================================
// ARKZEN GENERATED MIGRATION — decode_workspace_invites
// Connection: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T12:53:46.333692Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'decode';

    public function up(): void
    {
        Schema::connection('decode')->create('decode_workspace_invites', function (Blueprint $table) {
            $table->id();
            $table->integer('workspace_id');
            $table->string('email', 254);
            $table->string('role', 16)->default('editor');
            $table->string('token', 96)->unique();
            $table->integer('invited_by');
            $table->dateTime('expires_at');
            $table->dateTime('accepted_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('decode')->dropIfExists('decode_workspace_invites');
    }
};
