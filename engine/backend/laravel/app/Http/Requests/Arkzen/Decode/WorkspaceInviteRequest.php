<?php

// ============================================================
// ARKZEN GENERATED REQUEST — WorkspaceInviteRequest
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T17:05:17.515205Z
// ============================================================

namespace App\Http\Requests\Arkzen\Decode;

use Illuminate\Foundation\Http\FormRequest;

class WorkspaceInviteRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'email' => 'required|email|max:254',
            'role' => 'required|in:editor,viewer',
        ];
    }

    public function messages(): array { return []; }
}
