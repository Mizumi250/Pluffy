<?php

// ============================================================
// ARKZEN GENERATED REQUEST — WorkspaceUpdateMemberRoleRequest
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T06:48:50.633187Z
// ============================================================

namespace App\Http\Requests\Arkzen\Decode;

use Illuminate\Foundation\Http\FormRequest;

class WorkspaceUpdateMemberRoleRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'role' => 'required|in:editor,viewer',
        ];
    }

    public function messages(): array { return []; }
}
