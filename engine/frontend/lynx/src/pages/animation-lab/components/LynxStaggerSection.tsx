// ============================================================
// ARKZEN GENERATED LYNX COMPONENT — LynxStaggerSection
// Source: @arkzen:native:components:lynx:* (animation-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-13T18:58:54.486Z
// ============================================================

import { runOnMainThread, type ReactNode, useEffect, useMainThreadRef, useState } from '@lynx-js/react'
import { animate } from '@lynx-js/motion'
import { type MainThread } from '@lynx-js/types'
import { LynxDemoCard } from './LynxDemoCard'
import { LynxSectionHeader } from './LynxSectionHeader'

// ─── STAGGER SECTION (state-driven CSS transitions) ──────────────────────────

export const LynxStaggerSection = () => {
  const [visible, setVisible] = useState(0)
  const [direction, setDirection] = useState<'in' | 'out' | null>(null)
  const LETTERS = 'ABCDEF'.split('')

  useEffect(() => {
    if (direction === null) return
    const done = direction === 'in' ? visible >= LETTERS.length : visible <= 0
    if (done) { setDirection(null); return }
    const t = setTimeout(() => setVisible(v => v + (direction === 'in' ? 1 : -1)), 100)
    return () => clearTimeout(t)
  }, [direction, visible])

  const toggle = () => setDirection(visible > 0 && direction !== 'in' ? 'out' : 'in')

  return (
    <>
      <LynxSectionHeader icon="⋮" title="Stagger" subtitle="Staggered reveal with spring" color="#8b5cf6" />
      <LynxDemoCard title="Stagger Items" desc="Elements appear one by one" full>
        <view className="px-4 py-2 rounded-lg bg-indigo-500 mb-3" bindtap={toggle}>
          <text className="text-white text-xs font-bold">{visible > 0 && direction !== 'in' ? 'Hide' : 'Stagger In'}</text>
        </view>
        <view className="flex-row flex-wrap gap-2 justify-center">
          {LETTERS.map((w, i) => (
            <view
              key={w}
              className="px-3 py-1 rounded-full bg-amber-500"
              style={{
                opacity: visible > i ? 1 : 0,
                transform: visible > i ? 'scale(1)' : 'scale(0)',
                transition: 'opacity 250ms ease-out, transform 250ms ease-out',
              }}
            >
              <text className="text-white text-xs font-bold">{w}</text>
            </view>
          ))}
        </view>
      </LynxDemoCard>
    </>
  )
}

// ─── PRESS SECTION ────────────────────────────────────────────────────────────
