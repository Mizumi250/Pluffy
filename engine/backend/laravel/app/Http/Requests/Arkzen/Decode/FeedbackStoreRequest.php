<?php

// ============================================================
// ARKZEN GENERATED REQUEST — FeedbackStoreRequest
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T04:52:08.342531Z
// ============================================================

namespace App\Http\Requests\Arkzen\Decode;

use Illuminate\Foundation\Http\FormRequest;

class FeedbackStoreRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'category' => 'required|string|max:40',
            'message' => 'required|string|max:4000',
        ];
    }

    public function messages(): array { return []; }
}
