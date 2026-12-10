<?php

// ============================================================
// ARKZEN GENERATED REQUEST — LeadUpdateRequest
// Tatemono: plufflow
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T14:35:01.434784Z
// ============================================================

namespace App\Http\Requests\Arkzen\Plufflow;

use Illuminate\Foundation\Http\FormRequest;

class LeadUpdateRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'status' => 'sometimes|in:new,contacted,replied,client,skip',
            'starred' => 'sometimes|boolean',
            'follow_sent' => 'sometimes|boolean',
            'follow_up' => 'nullable|string|max:10',
            'notes' => 'nullable|string',
            'phone' => 'nullable|string|max:80',
            'email' => 'nullable|string|max:160',
            'website' => 'nullable|string|max:255',
        ];
    }

    public function messages(): array { return []; }
}
