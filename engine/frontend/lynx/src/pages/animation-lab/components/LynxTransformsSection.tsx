// ============================================================
// ARKZEN GENERATED LYNX COMPONENT — LynxTransformsSection
// Source: @arkzen:native:components:lynx:* (animation-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-13T18:58:54.488Z
// ============================================================

import { runOnMainThread, type ReactNode, useEffect, useMainThreadRef, useState } from '@lynx-js/react'
import { animate } from '@lynx-js/motion'
import { type MainThread } from '@lynx-js/types'
import { LynxDemoCard } from './LynxDemoCard'
import { LynxSectionHeader } from './LynxSectionHeader'

// ─── TRANSFORMS SECTION (main-thread motion) ─────────────────────────────────

export const LynxTransformsSection = () => {
  const [transformed, setTransformed] = useState(false)
  const boxRef = useMainThreadRef<MainThread.Element>(null)

  const toggleTransform = () => {
    const next = !transformed
    setTransformed(next)
    runOnMainThread((on: boolean) => {
      'main thread'
      if (!boxRef.current) return
      if (on) animate(boxRef.current, { rotate: 45, scale: 1.2, y: -8 }, { duration: 0.4, type: 'spring', bounce: 0.3 })
      else animate(boxRef.current, { rotate: 0, scale: 1, y: 0 }, { duration: 0.3, ease: 'easeInOut' })
    })(next)
  }

  return (
    <>
      <LynxSectionHeader icon="⟳" title="Transforms" subtitle="Translate, rotate, scale" color="#10b981" />
      <LynxDemoCard title="Transform" desc="Tap to transform" full>
        <view bindtap={toggleTransform}>
          <view main-thread:ref={boxRef} className="w-16 h-16 rounded-xl bg-emerald-500 items-center justify-center">
            <text className="text-white font-bold">⟳</text>
          </view>
        </view>
      </LynxDemoCard>
    </>
  )
}

// ─── SPRING SECTION (main-thread motion) ─────────────────────────────────────
