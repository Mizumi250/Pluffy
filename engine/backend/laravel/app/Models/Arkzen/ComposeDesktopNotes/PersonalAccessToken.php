<?php

// ============================================================
// ARKZEN GENERATED PERSONAL ACCESS TOKEN MODEL — compose-desktop-notes
// Isolated to: database/arkzen/compose-desktop-notes.sqlite
// DO NOT EDIT DIRECTLY.
// ============================================================

namespace App\Models\Arkzen\ComposeDesktopNotes;

use Laravel\Sanctum\PersonalAccessToken as SanctumToken;

class PersonalAccessToken extends SanctumToken
{
    protected $connection = 'compose_desktop_notes';
    protected $table      = 'compose_desktop_notes_personal_access_tokens';
}
