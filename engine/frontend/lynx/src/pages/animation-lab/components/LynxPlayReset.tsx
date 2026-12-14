// ============================================================
// ARKZEN GENERATED LYNX COMPONENT — LynxPlayReset
// Source: @arkzen:native:components:lynx:* (animation-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-13T18:58:54.485Z
// ============================================================

import { runOnMainThread, type ReactNode, useEffect, useMainThreadRef, useState } from '@lynx-js/react'
import { animate } from '@lynx-js/motion'
import { type MainThread } from '@lynx-js/types'

// ─── PLAY/RESET BUTTONS ───────────────────────────────────────────────────────
export const LynxPlayReset = ({ onPlay, onReset }: { onPlay: () => void; onReset: () => void }) => (
  <view className="flex-row gap-2 items-center justify-center mt-2">
    <view className="px-4 py-2 rounded-lg bg-indigo-500" bindtap={onPlay}>
      <text className="text-white font-bold text-xs">▶ Play</text>
    </view>
    <view className="px-3 py-2 rounded-lg bg-white/10 border border-white/10" bindtap={onReset}>
      <text className="text-white/60 text-xs">↺ Reset</text>
    </view>
  </view>
)

// ─── ENTRANCE SECTION (main-thread motion) ───────────────────────────────────
