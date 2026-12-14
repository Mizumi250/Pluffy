// ARKZEN GENERATED — animation-lab/index (Lynx page)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-13T18:58:54.496Z
import { LynxEasingSection } from './components/LynxEasingSection'
import { LynxEntranceSection } from './components/LynxEntranceSection'
import { LynxLoopSection } from './components/LynxLoopSection'
import { LynxPressSection } from './components/LynxPressSection'
import { LynxSpringSection } from './components/LynxSpringSection'
import { LynxStaggerSection } from './components/LynxStaggerSection'
import { LynxTimelineSection } from './components/LynxTimelineSection'
import { LynxTransformsSection } from './components/LynxTransformsSection'
import { LYNX_NAV_SECTIONS } from './components/constants'

import { useState } from '@lynx-js/react'

const IndexLynxPage = () => {
  const [activeSection, setActiveSection] = useState('entrance')

  const renderSection = () => {
    switch (activeSection) {
      case 'entrance':   return <LynxEntranceSection />
      case 'timeline':   return <LynxTimelineSection />
      case 'stagger':    return <LynxStaggerSection />
      case 'press':      return <LynxPressSection />
      case 'loop':       return <LynxLoopSection />
      case 'transforms': return <LynxTransformsSection />
      case 'spring':     return <LynxSpringSection />
      case 'easing':     return <LynxEasingSection />
      default:           return <LynxEntranceSection />
    }
  }

  return (
    <view className="flex-1 bg-neutral-900" style={{ height: '100%' }}>
      <view className="border-b border-white/10 px-5 py-4">
        <text className="text-lg font-bold text-purple-400">🎬 Animation Lab</text>
        <text className="text-xs text-white/35">Lynx · @lynx-js/motion</text>
      </view>

      <scroll-view scroll-orientation="horizontal" show-scrollbar={false} className="border-b border-white/10" style={{ height: 56 }}>
        <view className="flex-row px-3 py-2 gap-1">
          {LYNX_NAV_SECTIONS.map(({ id, label, icon }) => {
            const active = activeSection === id
            return (
              <view
                key={id}
                className={`flex-row items-center gap-1.5 px-3 py-2 rounded-xl ${active ? 'bg-neutral-800' : 'bg-white/10'}`}
                bindtap={() => setActiveSection(id)}
              >
                <text className={`text-xs font-semibold ${active ? 'text-white' : 'text-white/60'}`}>{icon} {label}</text>
              </view>
            )
          })}
        </view>
      </scroll-view>

      <scroll-view scroll-orientation="vertical" className="flex-1">
        {renderSection()}
        <view className="h-8" />
      </scroll-view>
    </view>
  )
}

export const AnimationLabIndex = IndexLynxPage;
