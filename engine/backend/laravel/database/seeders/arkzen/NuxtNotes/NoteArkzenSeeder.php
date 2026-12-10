<?php

// ============================================================
// ARKZEN GENERATED SEEDER — NoteArkzenSeeder
// Tatemono: nuxt-notes  |  Connection: nuxt_notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:30:39.092640Z
// ============================================================

namespace Database\Seeders\Arkzen\NuxtNotes;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class NoteArkzenSeeder extends Seeder
{
    public function run(): void
    {
        DB::connection('nuxt_notes')->table('nuxt_notes_notes')->truncate();

        DB::connection('nuxt_notes')->table('nuxt_notes_notes')->insert([
            [
                'id' => 1,
                'title' => 'Nuxt stack ready',
                'body' => 'This note comes from the shared notes table, rendered by a Nuxt page.',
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
