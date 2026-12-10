<?php

// ============================================================
// ARKZEN GENERATED REQUEST — CvFileStoreRequest
// Tatemono: plufflow
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T14:35:01.438182Z
// ============================================================

namespace App\Http\Requests\Arkzen\Plufflow;

use Illuminate\Foundation\Http\FormRequest;

class CvFileStoreRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'files' => 'required|array',
            'files.*' => 'file|max:5120',
        ];
    }

    public function messages(): array { return []; }
}
