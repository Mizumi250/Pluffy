<?php

// ============================================================
// ARKZEN GENERATED REQUEST — ProjectMoveWorkspaceRequest
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:03:23.016592Z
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
