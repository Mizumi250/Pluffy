<?php

// ============================================================
// ARKZEN GENERATED REQUEST — EntryStoreRequest
// Tatemono: ext-side-journal
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-11-30T05:53:04.782186Z
// ============================================================

namespace App\Http\Requests\Arkzen\ExtSideJournal;

use Illuminate\Foundation\Http\FormRequest;

class EntryStoreRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'title' => 'required|string|max:255',
            'body' => 'sometimes|string',
        ];
    }

    public function messages(): array { return []; }
}
