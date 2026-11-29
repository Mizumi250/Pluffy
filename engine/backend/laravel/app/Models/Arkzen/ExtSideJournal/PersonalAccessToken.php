<?php

// ============================================================
// ARKZEN GENERATED PERSONAL ACCESS TOKEN MODEL — ext-side-journal
// Isolated to: database/arkzen/ext-side-journal.sqlite
// DO NOT EDIT DIRECTLY.
// ============================================================

namespace App\Models\Arkzen\ExtSideJournal;

use Laravel\Sanctum\PersonalAccessToken as SanctumToken;

class PersonalAccessToken extends SanctumToken
{
    protected $connection = 'ext_side_journal';
    protected $table      = 'ext_side_journal_personal_access_tokens';
}
