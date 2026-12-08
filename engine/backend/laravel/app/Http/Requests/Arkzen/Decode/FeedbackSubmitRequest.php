<?php

// ============================================================
// ARKZEN GENERATED REQUEST — FeedbackSubmitRequest
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T17:05:17.561434Z
// ============================================================

namespace App\Http\Requests\Arkzen\Decode;

use Illuminate\Foundation\Http\FormRequest;

class FeedbackSubmitRequest extends FormRequest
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
