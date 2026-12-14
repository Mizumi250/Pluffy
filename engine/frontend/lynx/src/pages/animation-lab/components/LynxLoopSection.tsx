// ============================================================
// ARKZEN GENERATED LYNX COMPONENT — LynxLoopSection
// Source: @arkzen:native:components:lynx:* (animation-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-13T18:58:54.487Z
// ============================================================

import { runOnMainThread, type ReactNode, useEffect, useMainThreadRef, useState } from '@lynx-js/react'
import { animate } from '@lynx-js/motion'
import { type MainThread } from '@lynx-js/types'
import { LynxDemoCard } from './LynxDemoCard'
import { LynxSectionHeader } from './LynxSectionHeader'

// ─── LOOP SECTION (main-thread motion) ───────────────────────────────────────

export const LynxLoopSection = () => {
  const [spinning, setSpinning] = useState(false)
  const spinRef = useMainThreadRef<MainThread.Element>(null)
  const controlsRef = useMainThreadRef<{ stop: () => void } | null>(null)

  const toggleSpin = () => {
    const next = !spinning
    setSpinning(next)
    runOnMainThread((start: boolean) => {
      'main thread'
      if (!spinRef.current) return
      if (controlsRef.current) { controlsRef.current.stop(); controlsRef.current = null }
      if (start) {
        controlsRef.current = animate(spinRef.current, { rotate: 360 }, { duration: 2, repeat: Infinity, ease: 'linear' })
      } else {
        animate(spinRef.current, { rotate: 0 }, { duration: 0 })
      }
    })(next)
  }

  return (
    <>
      <LynxSectionHeader icon="∞" title="Loop" subtitle="Infinite rotate" color="#f59e0b" />
      <LynxDemoCard title="Spin" desc="Infinite rotation" full>
        <view className="px-4 py-2 rounded-lg bg-amber-500 mb-3" bindtap={toggleSpin}>
          <text className="text-white text-xs font-bold">{spinning ? 'Stop' : 'Spin'}</text>
        </view>
        <view
          main-thread:ref={spinRef}
          className="w-12 h-12 rounded-full items-center justify-center"
          style={{ borderWidth: 4, borderStyle: 'solid', borderColor: '#fde68a', borderTopColor: '#f59e0b' }}
        >
          <text className="text-xs text-amber-500 font-bold">∞</text>
        </view>
      </LynxDemoCard>
    </>
  )
}

// ─── TRANSFORMS SECTION (main-thread motion) ─────────────────────────────────
