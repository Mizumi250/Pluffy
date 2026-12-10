<?php

// ============================================================
// ARKZEN GENERATED REQUEST — SyncSnapshotUpdateRequest
// Tatemono: kakitori
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:33:22.114174Z
// ============================================================

namespace App\Http\Requests\Arkzen\Kakitori;

use Illuminate\Foundation\Http\FormRequest;

class SyncSnapshotUpdateRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'device_name' => 'sometimes|nullable|string|max:80',
            'payload' => 'sometimes|string',
            'client_updated_at' => 'sometimes|integer',
            'version' => 'sometimes|integer',
        ];
    }

    public function messages(): array { return []; }
}
