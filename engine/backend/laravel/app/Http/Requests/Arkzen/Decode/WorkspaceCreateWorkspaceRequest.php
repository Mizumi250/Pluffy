<?php

// ============================================================
// ARKZEN GENERATED REQUEST — WorkspaceCreateWorkspaceRequest
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T17:05:17.452921Z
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
