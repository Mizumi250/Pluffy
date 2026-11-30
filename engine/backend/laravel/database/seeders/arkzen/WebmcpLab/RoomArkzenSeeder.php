<?php

// ============================================================
// ARKZEN GENERATED SEEDER — RoomArkzenSeeder
// Tatemono: webmcp-lab  |  Connection: webmcp_lab
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-11-30T05:53:39.922830Z
// ============================================================

namespace Database\Seeders\Arkzen\WebmcpLab;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class RoomArkzenSeeder extends Seeder
{
    public function run(): void
    {
        DB::connection('webmcp_lab')->table('webmcp_lab_rooms')->truncate();

        DB::connection('webmcp_lab')->table('webmcp_lab_rooms')->insert([
            [
                'name' => 'Hanami Meeting Room',
                'floor' => 1,
                'px' => 4,
                'py' => 6,
                'pw' => 36,
                'ph' => 40,
                'lights_on' => true,
                'brightness' => 70,
                'temp_c' => 23,
                'locked' => false,
                'created_at' => now(),
                'updated_at' => now()
            ],
            [
                'name' => 'Brandenburg Hall',
                'floor' => 1,
                'px' => 42,
                'py' => 6,
                'pw' => 54,
                'ph' => 40,
                'lights_on' => true,
                'brightness' => 55,
                'temp_c' => 22,
                'locked' => false,
                'created_at' => now(),
                'updated_at' => now()
            ],
            [
                'name' => 'Baikal Lab',
                'floor' => 1,
                'px' => 4,
                'py' => 50,
                'pw' => 28,
                'ph' => 44,
                'lights_on' => false,
                'brightness' => 60,
                'temp_c' => 20,
                'locked' => true,
                'created_at' => now(),
                'updated_at' => now()
            ],
            [
                'name' => 'Borobudur Lounge',
                'floor' => 1,
                'px' => 34,
                'py' => 50,
                'pw' => 34,
                'ph' => 44,
                'lights_on' => true,
                'brightness' => 40,
                'temp_c' => 24,
                'locked' => false,
                'created_at' => now(),
                'updated_at' => now()
            ],
            [
                'name' => 'Hangang Studio',
                'floor' => 1,
                'px' => 70,
                'py' => 50,
                'pw' => 26,
                'ph' => 22,
                'lights_on' => false,
                'brightness' => 80,
                'temp_c' => 23,
                'locked' => false,
                'created_at' => now(),
                'updated_at' => now()
            ],
            [
                'name' => 'Server Closet',
                'floor' => 1,
                'px' => 70,
                'py' => 74,
                'pw' => 26,
                'ph' => 20,
                'lights_on' => false,
                'brightness' => 50,
                'temp_c' => 18,
                'locked' => true,
                'created_at' => now(),
                'updated_at' => now()
            ]
        ]);
    }
}
