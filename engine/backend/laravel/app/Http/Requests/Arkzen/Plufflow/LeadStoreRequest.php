<?php

// ============================================================
// ARKZEN GENERATED REQUEST — LeadStoreRequest
// Tatemono: plufflow
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T15:23:10.970179Z
// ============================================================

namespace App\Http\Requests\Arkzen\Plufflow;

use Illuminate\Foundation\Http\FormRequest;

class LeadStoreRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'osm_id' => 'required|string|max:60',
            'name' => 'required|string|max:255',
            'category' => 'required|string|max:80',
            'address' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:80',
            'email' => 'nullable|string|max:160',
            'website' => 'nullable|string|max:255',
            'lat' => 'nullable|numeric',
            'lon' => 'nullable|numeric',
        ];
    }

    public function messages(): array { return []; }
}
