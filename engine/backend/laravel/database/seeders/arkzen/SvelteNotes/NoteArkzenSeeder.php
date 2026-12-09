<?php

// ============================================================
// ARKZEN GENERATED SEEDER — NoteArkzenSeeder
// Tatemono: svelte-notes  |  Connection: svelte_notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T06:50:15.686942Z
// ============================================================

namespace Database\Seeders\Arkzen\SvelteNotes;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class NoteArkzenSeeder extends Seeder
{
    public function run(): void
    {
        DB::connection('svelte_notes')->table('svelte_notes_notes')->truncate();

        DB::connection('svelte_notes')->table('svelte_notes_notes')->insert([
            [
                'id' => 1,
                'title' => 'Svelte stack ready',
                'body' => 'This note comes from the shared notes table, rendered by a Svelte page.',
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
