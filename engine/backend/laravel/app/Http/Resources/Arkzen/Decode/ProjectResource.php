<?php

// ============================================================
// ARKZEN GENERATED RESOURCE — ProjectResource
// Tatemono: decode
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-08T17:05:17.583113Z
// ============================================================

namespace App\Http\Resources\Arkzen\Decode;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProjectResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'         => $this->id,
            'user_id' => $this->user_id,
            'name' => $this->name,
            'description' => $this->description,
            'workspace' => $this->workspace,
            'workspace_id' => $this->workspace_id,
            'data' => $this->data,
            'is_public' => $this->is_public,
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
