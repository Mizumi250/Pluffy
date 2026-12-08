<?php

// ============================================================
// ARKZEN GENERATED REQUEST — WorkspaceSaveCanvasRequest
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T17:05:17.454551Z
// ============================================================

namespace App\Http\Requests\Arkzen\Decode;

use Illuminate\Foundation\Http\FormRequest;

class WorkspaceSaveCanvasRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'canvas_data' => 'required|string|max:5000000',
            'version' => 'required|integer|min:0',
        ];
    }

    public function messages(): array { return []; }
}
