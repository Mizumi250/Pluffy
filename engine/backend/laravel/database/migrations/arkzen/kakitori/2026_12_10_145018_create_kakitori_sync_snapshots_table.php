<?php

// ============================================================
// ARKZEN GENERATED MIGRATION — kakitori_sync_snapshots
// Connection: kakitori
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T14:50:18.814264Z
// ============================================================

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'kakitori';

    public function up(): void
    {
        Schema::connection('kakitori')->create('kakitori_sync_snapshots', function (Blueprint $table) {
            $table->id();
            $table->integer('user_id');
            $table->string('device_name', 80)->nullable();
            $table->longText('payload');
            $table->bigInteger('client_updated_at')->default(0);
            $table->integer('version')->default(1);

            $table->index(['user_id']);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('kakitori')->dropIfExists('kakitori_sync_snapshots');
    }
};
