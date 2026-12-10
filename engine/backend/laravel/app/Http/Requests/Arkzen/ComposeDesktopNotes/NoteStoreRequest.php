<?php

// ============================================================
// ARKZEN GENERATED REQUEST — NoteStoreRequest
// Tatemono: compose-desktop-notes
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:29:48.407966Z
// ============================================================

namespace App\Http\Requests\Arkzen\ComposeDesktopNotes;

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
