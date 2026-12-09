<?php

// ============================================================
// ARKZEN GENERATED SEEDER — NoteArkzenSeeder
// Tatemono: vue-notes  |  Connection: vue_notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T07:39:31.762404Z
// ============================================================

namespace Database\Seeders\Arkzen\VueNotes;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class NoteArkzenSeeder extends Seeder
{
    public function run(): void
    {
        DB::connection('vue_notes')->table('vue_notes_notes')->truncate();

        DB::connection('vue_notes')->table('vue_notes_notes')->insert([
            [
                'id' => 1,
                'title' => 'Vue stack ready',
                'body' => 'This note comes from the shared notes table, rendered by a Vue page.',
                'pinned' => true,
                'created_at' => now(),
                'updated_at' => now()
            ],
            [
                'id' => 2,
                'title' => 'Second note',
                'body' => 'Edit or delete me from the dashboard.',
                'pinned' => false,
                'created_at' => now(),
                'updated_at' => now()
            ]
        ]);
    }
}
