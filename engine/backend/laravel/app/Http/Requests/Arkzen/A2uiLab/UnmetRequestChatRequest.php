<?php

// ============================================================
// ARKZEN GENERATED REQUEST — UnmetRequestChatRequest
// Tatemono: a2ui-lab
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-03T06:51:50.009270Z
// ============================================================

namespace App\Http\Requests\Arkzen\A2uiLab;

use Illuminate\Foundation\Http\FormRequest;

class UnmetRequestChatRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'message' => 'nullable|string|max:500',
        ];
    }

    public function messages(): array { return []; }
}
