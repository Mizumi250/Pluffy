<?php

// ============================================================
// ARKZEN GENERATED SEEDER — NoteArkzenSeeder
// Tatemono: compose-desktop-notes  |  Connection: compose_desktop_notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T14:34:16.199247Z
// ============================================================

namespace Database\Seeders\Arkzen\ComposeDesktopNotes;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class NoteArkzenSeeder extends Seeder
{
    public function run(): void
    {
        DB::connection('compose_desktop_notes')->table('compose_desktop_notes_notes')->truncate();

        DB::connection('compose_desktop_notes')->table('compose_desktop_notes_notes')->insert([
            [
                'id' => 1,
                'title' => 'Compose stack ready',
                'body' => 'This note comes from the notes table, drawn by a Jetpack Compose screen.',
                'pinned' => true,
                'created_at' => now(),
                'updated_at' => now()
            ],
            [
                'id' => 2,
                'title' => 'Second note',
                'body' => 'Pin or delete me from the dashboard.',
                'pinned' => false,
                'created_at' => now(),
                'updated_at' => now()
            ]
        ]);
    }
}
