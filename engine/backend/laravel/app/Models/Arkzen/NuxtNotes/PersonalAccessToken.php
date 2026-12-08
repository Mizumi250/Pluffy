<?php

// ============================================================
// ARKZEN GENERATED PERSONAL ACCESS TOKEN MODEL — nuxt-notes
// Isolated to: database/arkzen/nuxt-notes.sqlite
// DO NOT EDIT DIRECTLY.
// ============================================================

namespace App\Models\Arkzen\NuxtNotes;

use Laravel\Sanctum\PersonalAccessToken as SanctumToken;

class PersonalAccessToken extends SanctumToken
{
    protected $connection = 'nuxt_notes';
    protected $table      = 'nuxt_notes_personal_access_tokens';
}
