// ============================================================
// ARKZEN GENERATED LYNX COMPONENT — LynxEasingCard
// Source: @arkzen:native:components:lynx:* (animation-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-13T18:58:54.488Z
// ============================================================

import { runOnMainThread, type ReactNode, useEffect, useMainThreadRef, useState } from '@lynx-js/react'
import { animate } from '@lynx-js/motion'
import { type MainThread } from '@lynx-js/types'
import { LynxDemoCard } from './LynxDemoCard'

// ─── EASING SECTION (main-thread motion) ─────────────────────────────────────

export const LynxEasingCard = ({ name, ease }: { name: string; ease: 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' }) => {
  const barRef = useMainThreadRef<MainThread.Element>(null)

  const run = () => {
    runOnMainThread(() => {
      'main thread'
      if (!barRef.current) return
      animate(barRef.current, { scaleX: 1 }, { duration: 0.8, ease })
        .then(() => animate(barRef.current as MainThread.Element, { scaleX: 0.5 }, { duration: 0.3, delay: 0.5, ease: 'easeIn' }))
    })()
  }

  return (
    <LynxDemoCard title={name} desc="Tap to run">
      <view className="w-24 h-3 rounded-full bg-red-200 overflow-hidden">
        <view main-thread:ref={barRef} className="h-full w-24 bg-red-500" style={{ transform: 'scaleX(0.5)', transformOrigin: 'left center' }} />
      </view>
      <view className="mt-2 px-3 py-1 bg-red-500 rounded" bindtap={run}>
        <text className="text-white text-xs">Run</text>
      </view>
    </LynxDemoCard>
  )
}
