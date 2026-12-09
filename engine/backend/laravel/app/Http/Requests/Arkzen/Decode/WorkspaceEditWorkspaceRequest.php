<?php

// ============================================================
// ARKZEN GENERATED REQUEST — WorkspaceEditWorkspaceRequest
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T06:48:50.601284Z
// ============================================================

namespace App\Http\Requests\Arkzen\Decode;

use Illuminate\Foundation\Http\FormRequest;

class WorkspaceEditWorkspaceRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'name' => 'sometimes|required|string|max:80',
            'description' => 'nullable|string|max:500',
            'color' => 'nullable|string|regex:/^#[0-9a-fA-F]{6}$/',
        ];
    }

    public function messages(): array { return []; }
}
