<?php

// ============================================================
// ARKZEN GENERATED REQUEST — RoomUpdateRequest
// Tatemono: webmcp-lab
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-11-30T05:53:39.908168Z
// ============================================================

namespace App\Http\Requests\Arkzen\WebmcpLab;

use Illuminate\Foundation\Http\FormRequest;

class RoomUpdateRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'lights_on' => 'sometimes|boolean',
            'brightness' => 'sometimes|integer|min:0|max:100',
            'temp_c' => 'sometimes|integer|min:16|max:30',
            'locked' => 'sometimes|boolean',
        ];
    }

    public function messages(): array { return []; }
}
