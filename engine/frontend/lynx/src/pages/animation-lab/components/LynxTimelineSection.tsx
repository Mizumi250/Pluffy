// ============================================================
// ARKZEN GENERATED LYNX COMPONENT — LynxTimelineSection
// Source: @arkzen:native:components:lynx:* (animation-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-13T18:58:54.486Z
// ============================================================

import { runOnMainThread, type ReactNode, useEffect, useMainThreadRef, useState } from '@lynx-js/react'
import { animate } from '@lynx-js/motion'
import { type MainThread } from '@lynx-js/types'
import { LynxDemoCard } from './LynxDemoCard'
import { LynxSectionHeader } from './LynxSectionHeader'

// ─── TIMELINE SECTION (state-driven CSS transitions) ─────────────────────────

export const LynxTimelineSection = () => {
  const [step, setStep] = useState(0)
  const [running, setRunning] = useState(false)

  useEffect(() => {
    if (!running) return
    if (step >= 5) { setRunning(false); return }
    const t = setTimeout(() => setStep(s => s + 1), 200)
    return () => clearTimeout(t)
  }, [running, step])

  const play = () => { setStep(0); setRunning(true) }
  const reset = () => { setRunning(false); setStep(0) }

  return (
    <>
      <LynxSectionHeader icon="⏱" title="Timeline Sequence" subtitle="Sequential animation with delay" color="#a78bfa" />
      <LynxDemoCard title="Chained Timeline" desc="Sequential steps" full>
        <view className="flex-row gap-2 mb-3">
          {[0, 1, 2, 3, 4].map(i => (
            <view
              key={i}
              className="w-6 h-6 rounded-full items-center justify-center bg-purple-500"
              style={{
                opacity: step > i ? 1 : 0,
                transform: step > i ? 'scale(1)' : 'scale(0)',
                transition: 'opacity 300ms ease-out, transform 300ms ease-out',
              }}
            >
              <text className="text-xs font-bold text-white">{i + 1}</text>
            </view>
          ))}
        </view>
        <view className="flex-row gap-2">
          <view className="px-4 py-2 rounded-lg bg-purple-500" bindtap={play}>
            <text className="text-white text-xs font-bold">Play Timeline</text>
          </view>
          <view className="px-3 py-2 rounded-lg bg-white/10" bindtap={reset}>
            <text className="text-white/60 text-xs">Reset</text>
          </view>
        </view>
      </LynxDemoCard>
    </>
  )
}

// ─── STAGGER SECTION (state-driven CSS transitions) ──────────────────────────
