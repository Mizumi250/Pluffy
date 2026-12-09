<?php

// ============================================================
// ARKZEN GENERATED REQUEST — ChipStoreRequest
// Tatemono: kairo
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T06:49:17.189652Z
// ============================================================

namespace App\Http\Requests\Arkzen\Kairo;

use Illuminate\Foundation\Http\FormRequest;

class ChipStoreRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'name' => 'required|string|max:60',
            'author' => 'sometimes|string|max:60',
            'note' => 'sometimes|string|max:160',
            'blueprint' => 'required|string',
        ];
    }

    public function messages(): array { return []; }
}
