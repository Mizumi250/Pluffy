<?php

// ============================================================
// ARKZEN GENERATED SEEDER — NoteArkzenSeeder
// Tatemono: flutter-notes  |  Connection: flutter_notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:03:45.921114Z
// ============================================================

namespace Database\Seeders\Arkzen\FlutterNotes;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class NoteArkzenSeeder extends Seeder
{
    public function run(): void
    {
        DB::connection('flutter_notes')->table('flutter_notes_notes')->truncate();

        DB::connection('flutter_notes')->table('flutter_notes_notes')->insert([
            [
                'id' => 1,
                'title' => 'Flutter stack ready',
                'body' => 'This note comes from the notes table, drawn by a Flutter screen.',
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
