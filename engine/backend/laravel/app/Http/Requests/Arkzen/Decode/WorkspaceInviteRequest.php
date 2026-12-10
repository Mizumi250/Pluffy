<?php

// ============================================================
// ARKZEN GENERATED REQUEST — WorkspaceInviteRequest
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:29:57.428323Z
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
