// ============================================================
// ARKZEN GENERATED LYNX COMPONENT — LynxEntranceSection
// Source: @arkzen:native:components:lynx:* (animation-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-13T18:58:54.485Z
// ============================================================

import { runOnMainThread, type ReactNode, useEffect, useMainThreadRef, useState } from '@lynx-js/react'
import { animate } from '@lynx-js/motion'
import { type MainThread } from '@lynx-js/types'
import { LynxDemoCard } from './LynxDemoCard'
import { LynxPlayReset } from './LynxPlayReset'
import { LynxSectionHeader } from './LynxSectionHeader'

// ─── ENTRANCE SECTION (main-thread motion) ───────────────────────────────────

export const LynxEntranceSection = () => {
  const box1Ref = useMainThreadRef<MainThread.Element>(null)
  const box2Ref = useMainThreadRef<MainThread.Element>(null)
  const box3Ref = useMainThreadRef<MainThread.Element>(null)

  const playFade = () => {
    runOnMainThread(() => {
      'main thread'
      if (box1Ref.current) animate(box1Ref.current, { opacity: 1, y: 0 }, { duration: 0.8, type: 'spring', bounce: 0.35 })
    })()
  }
  const resetFade = () => {
    runOnMainThread(() => {
      'main thread'
      if (box1Ref.current) animate(box1Ref.current, { opacity: 0, y: 30 }, { duration: 0.3 })
    })()
  }
  const playScale = () => {
    runOnMainThread(() => {
      'main thread'
      if (box2Ref.current) animate(box2Ref.current, { scaleX: 1 }, { duration: 0.7, type: 'spring', bounce: 0.35 })
    })()
  }
  const resetScale = () => {
    runOnMainThread(() => {
      'main thread'
      if (box2Ref.current) animate(box2Ref.current, { scaleX: 0 }, { duration: 0.3 })
    })()
  }
  const playSlide = () => {
    runOnMainThread(() => {
      'main thread'
      if (box3Ref.current) animate(box3Ref.current, { opacity: 1, x: 0 }, { duration: 0.6, ease: 'easeOut' })
    })()
  }
  const resetSlide = () => {
    runOnMainThread(() => {
      'main thread'
      if (box3Ref.current) animate(box3Ref.current, { opacity: 0, x: 40 }, { duration: 0.3 })
    })()
  }

  return (
    <>
      <LynxSectionHeader icon="▶" title="Entrance Animations" subtitle="with @lynx-js/motion" color="#6366f1" />
      <view className="flex-row flex-wrap px-3">
        <LynxDemoCard title="Fade In" desc="opacity 0→1">
          <view main-thread:ref={box1Ref} className="w-12 h-8 rounded-lg bg-indigo-500" style={{ opacity: 0, transform: 'translateY(30px)' }} />
          <LynxPlayReset onPlay={playFade} onReset={resetFade} />
        </LynxDemoCard>
        <LynxDemoCard title="Scale X" desc="scaleX 0→1">
          <view main-thread:ref={box2Ref} className="w-12 h-8 rounded-lg bg-purple-500" style={{ transform: 'scaleX(0)' }} />
          <LynxPlayReset onPlay={playScale} onReset={resetScale} />
        </LynxDemoCard>
        <LynxDemoCard title="Slide Right" desc="x 40→0">
          <view main-thread:ref={box3Ref} className="w-12 h-8 rounded-lg bg-pink-500" style={{ opacity: 0, transform: 'translateX(40px)' }} />
          <LynxPlayReset onPlay={playSlide} onReset={resetSlide} />
        </LynxDemoCard>
      </view>
    </>
  )
}

// ─── TIMELINE SECTION (state-driven CSS transitions) ─────────────────────────
