<?php

// ============================================================
// ARKZEN GENERATED BROADCAST EVENT — ProjectCollaboration
// Tatemono: decode
// Channel: decode.{id} (private)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:03:23.554804Z
// ============================================================

namespace App\Events\Arkzen\Decode\Broadcast;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;
use Illuminate\Broadcasting\PrivateChannel;

class ProjectCollaboration implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public readonly ?int $userId = null,
        public readonly array $data = []
    ) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('decode.' . $this->userId)];
    }

    public function broadcastAs(): string
    {
        return 'decode.project-collaboration';
    }

    public function broadcastWith(): array
    {
        return $this->data;
    }
}
