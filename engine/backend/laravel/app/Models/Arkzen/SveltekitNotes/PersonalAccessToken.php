<?php

// ============================================================
// ARKZEN GENERATED PERSONAL ACCESS TOKEN MODEL — sveltekit-notes
// Isolated to: database/arkzen/sveltekit-notes.sqlite
// DO NOT EDIT DIRECTLY.
// ============================================================

namespace App\Models\Arkzen\SveltekitNotes;

use Laravel\Sanctum\PersonalAccessToken as SanctumToken;

class PersonalAccessToken extends SanctumToken
{
    protected $connection = 'sveltekit_notes';
    protected $table      = 'sveltekit_notes_personal_access_tokens';
}
