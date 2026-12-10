<?php

// ============================================================
// ARKZEN GENERATED REQUEST — WorkspaceCreateWorkspaceRequest
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:29:57.411264Z
// ============================================================

namespace App\Http\Requests\Arkzen\Decode;

use Illuminate\Foundation\Http\FormRequest;

class WorkspaceCreateWorkspaceRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'name' => 'required|string|max:80',
            'description' => 'nullable|string|max:500',
            'color' => 'nullable|string|regex:/^#[0-9a-fA-F]{6}$/',
        ];
    }

    public function messages(): array { return []; }
}
