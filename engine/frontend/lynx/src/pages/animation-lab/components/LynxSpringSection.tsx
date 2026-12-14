// ============================================================
// ARKZEN GENERATED LYNX COMPONENT — LynxSpringSection
// Source: @arkzen:native:components:lynx:* (animation-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-13T18:58:54.488Z
// ============================================================

import { runOnMainThread, type ReactNode, useEffect, useMainThreadRef, useState } from '@lynx-js/react'
import { animate } from '@lynx-js/motion'
import { type MainThread } from '@lynx-js/types'
import { LynxDemoCard } from './LynxDemoCard'
import { LynxSectionHeader } from './LynxSectionHeader'

// ─── SPRING SECTION (main-thread motion) ─────────────────────────────────────

export const LynxSpringSection = () => {
  const [big, setBig] = useState(false)
  const ballRef = useMainThreadRef<MainThread.Element>(null)

  const toggleSpring = () => {
    const next = !big
    setBig(next)
    runOnMainThread((grow: boolean) => {
      'main thread'
      if (!ballRef.current) return
      animate(ballRef.current, { scale: grow ? 2 : 1 }, { type: 'spring', stiffness: grow ? 150 : 200, damping: grow ? 10 : 15 })
    })(next)
  }

  return (
    <>
      <LynxSectionHeader icon="⌇" title="Spring" subtitle="Spring physics" color="#3b82f6" />
      <LynxDemoCard title="Spring" desc="Tap to bounce" full>
        <view bindtap={toggleSpring} style={{ height: 100, alignItems: 'center', justifyContent: 'center' }}>
          <view main-thread:ref={ballRef} className="rounded-full bg-blue-500 items-center justify-center w-12 h-12">
            <text className="text-white font-bold text-xs">{big ? '⌇' : ''}</text>
          </view>
        </view>
      </LynxDemoCard>
    </>
  )
}

// ─── EASING SECTION (main-thread motion) ─────────────────────────────────────
