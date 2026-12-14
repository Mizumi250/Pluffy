// ============================================================
// ARKZEN GENERATED LYNX COMPONENT — LynxPressSection
// Source: @arkzen:native:components:lynx:* (animation-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-13T18:58:54.487Z
// ============================================================

import { runOnMainThread, type ReactNode, useEffect, useMainThreadRef, useState } from '@lynx-js/react'
import { animate } from '@lynx-js/motion'
import { type MainThread } from '@lynx-js/types'
import { LynxDemoCard } from './LynxDemoCard'
import { LynxSectionHeader } from './LynxSectionHeader'

// ─── PRESS SECTION ────────────────────────────────────────────────────────────

export const LynxPressSection = () => {
  const [pressed, setPressed] = useState(false)

  const handlePress = () => {
    setPressed(true)
    setTimeout(() => setPressed(false), 150)
  }

  return (
    <>
      <LynxSectionHeader icon="⊙" title="Press Feedback" subtitle="Spring on tap" color="#ec4899" />
      <LynxDemoCard title="Press Me" desc="Scale on press" full>
        <view
          bindtap={handlePress}
          className="w-24 h-24 rounded-2xl items-center justify-center bg-pink-500"
          style={{ transform: pressed ? 'scale(1.2)' : 'scale(1)', transition: 'transform 150ms ease-out' }}
        >
          <text className="text-3xl">👆</text>
        </view>
      </LynxDemoCard>
    </>
  )
}

// ─── LOOP SECTION (main-thread motion) ───────────────────────────────────────
