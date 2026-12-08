<?php

// ============================================================
// ARKZEN GENERATED PERSONAL ACCESS TOKEN MODEL — vue-inertia-notes
// Isolated to: database/arkzen/vue-inertia-notes.sqlite
// DO NOT EDIT DIRECTLY.
// ============================================================

namespace App\Models\Arkzen\VueInertiaNotes;

use Laravel\Sanctum\PersonalAccessToken as SanctumToken;

class PersonalAccessToken extends SanctumToken
{
    protected $connection = 'vue_inertia_notes';
    protected $table      = 'vue_inertia_notes_personal_access_tokens';
}
