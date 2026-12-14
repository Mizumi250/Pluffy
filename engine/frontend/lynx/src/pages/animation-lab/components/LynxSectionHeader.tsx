// ============================================================
// ARKZEN GENERATED LYNX COMPONENT — LynxSectionHeader
// Source: @arkzen:native:components:lynx:* (animation-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-13T18:58:54.484Z
// ============================================================

import { runOnMainThread, type ReactNode, useEffect, useMainThreadRef, useState } from '@lynx-js/react'
import { animate } from '@lynx-js/motion'
import { type MainThread } from '@lynx-js/types'

// ─── SECTION HEADER ───────────────────────────────────────────────────────────
export const LynxSectionHeader = ({
  icon, title, subtitle, color
}: {
  icon: string; title: string; subtitle: string; color: string
}) => (
  <view className="flex-row items-start gap-3 p-4 bg-white/5 border border-white/10 rounded-xl mx-4 mb-3">
    <view className="w-9 h-9 rounded-lg items-center justify-center" style={{ backgroundColor: `${color}22` }}>
      <text className="text-base">{icon}</text>
    </view>
    <view className="flex-1">
      <text className="text-sm font-extrabold text-white">{title}</text>
      <text className="text-xs text-white/40">{subtitle}</text>
    </view>
  </view>
)

// ─── DEMO CARD ─────────────────────────────────────────────────────────────────
