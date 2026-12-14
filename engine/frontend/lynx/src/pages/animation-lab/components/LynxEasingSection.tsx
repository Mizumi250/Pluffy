// ============================================================
// ARKZEN GENERATED LYNX COMPONENT — LynxEasingSection
// Source: @arkzen:native:components:lynx:* (animation-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-13T18:58:54.489Z
// ============================================================

import { runOnMainThread, type ReactNode, useEffect, useMainThreadRef, useState } from '@lynx-js/react'
import { animate } from '@lynx-js/motion'
import { type MainThread } from '@lynx-js/types'
import { LynxEasingCard } from './LynxEasingCard'
import { LynxSectionHeader } from './LynxSectionHeader'

export const LynxEasingSection = () => (
  <>
    <LynxSectionHeader icon="⌗" title="Easing" subtitle="Transition curves" color="#ef4444" />
    <view className="flex-row flex-wrap px-3">
      <LynxEasingCard name="linear" ease="linear" />
      <LynxEasingCard name="ease-in" ease="easeIn" />
      <LynxEasingCard name="ease-out" ease="easeOut" />
      <LynxEasingCard name="ease-in-out" ease="easeInOut" />
    </view>
  </>
)
