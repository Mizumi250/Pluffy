<?php

// ============================================================
// ARKZEN GENERATED REQUEST — SyncSnapshotStoreRequest
// Tatemono: kakitori
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:33:22.110958Z
// ============================================================

namespace App\Http\Requests\Arkzen\Kakitori;

use Illuminate\Foundation\Http\FormRequest;

class SyncSnapshotStoreRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'user_id' => 'required|integer',
            'device_name' => 'sometimes|nullable|string|max:80',
            'payload' => 'required|string',
            'client_updated_at' => 'required|integer',
            'version' => 'sometimes|integer',
        ];
    }

    public function messages(): array { return []; }
}
