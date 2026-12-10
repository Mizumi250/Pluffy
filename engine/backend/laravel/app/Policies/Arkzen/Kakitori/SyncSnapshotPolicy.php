<?php

// ============================================================
// ARKZEN GENERATED POLICY — SyncSnapshotPolicy
// Tatemono: kakitori
// v6.0: Methods may include injected logic from @arkzen:policy:methodName blocks
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:33:22.130592Z
// ============================================================

namespace App\Policies\Arkzen\Kakitori;

use App\Models\User;
use App\Models\Arkzen\Kakitori\SyncSnapshot;
use Illuminate\Auth\Access\HandlesAuthorization;

class SyncSnapshotPolicy
{
    use HandlesAuthorization;

    public function viewAny(?User $user): bool { return true; }

    public function view(?User $user, SyncSnapshot $syncSnapshot): bool { return true; }

    public function create(?User $user): bool { return true; }

    public function update(?User $user, SyncSnapshot $syncSnapshot): bool
    {
        return ($user?->id === $syncSnapshot->user_id) || ($user?->role === 'admin');
    }

    public function delete(?User $user, SyncSnapshot $syncSnapshot): bool
    {
        return ($user?->id === $syncSnapshot->user_id) || ($user?->role === 'admin');
    }
}
