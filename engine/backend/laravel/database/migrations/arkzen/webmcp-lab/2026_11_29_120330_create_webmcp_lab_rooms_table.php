<?php

// ============================================================
// ARKZEN GENERATED MIGRATION — webmcp_lab_rooms
// Connection: webmcp_lab
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-11-29T12:03:30.510190Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'webmcp_lab';

    public function up(): void
    {
        Schema::connection('webmcp_lab')->create('webmcp_lab_rooms', function (Blueprint $table) {
            $table->string('name', 60);
            $table->integer('floor');
            $table->integer('px');
            $table->integer('py');
            $table->integer('pw');
            $table->integer('ph');
            $table->boolean('lights_on')->default(false);
            $table->integer('brightness');
            $table->integer('temp_c');
            $table->boolean('locked')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('webmcp_lab')->dropIfExists('webmcp_lab_rooms');
    }
};
