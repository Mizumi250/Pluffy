<?php

// ============================================================
// ARKZEN GENERATED REQUEST — CvFileStoreRequest
// Tatemono: plufflow
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:30:50.555646Z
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
