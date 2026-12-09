<?php

// ============================================================
// ARKZEN GENERATED REQUEST — ProjectMoveWorkspaceRequest
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T15:22:40.289865Z
// ============================================================

namespace App\Http\Requests\Arkzen\Decode;

use Illuminate\Foundation\Http\FormRequest;

class ProjectMoveWorkspaceRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'workspace_id' => 'nullable|integer',
        ];
    }

    public function messages(): array { return []; }
}
