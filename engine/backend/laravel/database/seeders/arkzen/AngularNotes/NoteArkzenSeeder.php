<?php

// ============================================================
// ARKZEN GENERATED SEEDER — NoteArkzenSeeder
// Tatemono: angular-notes  |  Connection: angular_notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T14:33:56.232664Z
// ============================================================

namespace Database\Seeders\Arkzen\AngularNotes;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class NoteArkzenSeeder extends Seeder
{
    public function run(): void
    {
        DB::connection('angular_notes')->table('angular_notes_notes')->truncate();

        DB::connection('angular_notes')->table('angular_notes_notes')->insert([
            [
                'id' => 1,
                'title' => 'Angular stack ready',
                'body' => 'This note comes from the shared notes table, rendered by an Angular page.',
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
