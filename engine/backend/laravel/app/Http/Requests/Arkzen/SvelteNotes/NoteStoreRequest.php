<?php

// ============================================================
// ARKZEN GENERATED REQUEST — NoteStoreRequest
// Tatemono: svelte-notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T07:39:07.286655Z
// ============================================================

namespace App\Http\Requests\Arkzen\SvelteNotes;

use Illuminate\Foundation\Http\FormRequest;

class NoteStoreRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'title' => 'required|string|max:160',
            'body' => 'sometimes|nullable|string',
            'pinned' => 'sometimes|boolean',
        ];
    }

    public function messages(): array { return []; }
}
