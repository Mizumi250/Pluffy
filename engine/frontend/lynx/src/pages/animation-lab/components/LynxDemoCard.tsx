// ============================================================
// ARKZEN GENERATED LYNX COMPONENT — LynxDemoCard
// Source: @arkzen:native:components:lynx:* (animation-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-13T18:58:54.484Z
// ============================================================

import { runOnMainThread, type ReactNode, useEffect, useMainThreadRef, useState } from '@lynx-js/react'
import { animate } from '@lynx-js/motion'
import { type MainThread } from '@lynx-js/types'

// ─── DEMO CARD ─────────────────────────────────────────────────────────────────
export const LynxDemoCard = ({ title, desc, full = false, children }: {
  title: string; desc: string; full?: boolean; children?: ReactNode
}) => (
  <view
    className="bg-white/5 border border-white/10 rounded-xl overflow-hidden"
    style={full ? { marginLeft: 16, marginRight: 16, marginBottom: 12 } : { width: '46%', margin: 4 }}
  >
    <view className="px-3 py-2 border-b border-white/5">
      <text className="text-xs font-bold text-white/90">{title}</text>
      <text className="text-[10px] text-white/35">{desc}</text>
    </view>
    <view className="p-4 items-center justify-center gap-2" style={{ minHeight: 70 }}>
      {children}
    </view>
  </view>
)

// ─── PLAY/RESET BUTTONS ───────────────────────────────────────────────────────
