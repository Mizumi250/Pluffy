'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — HowView
// Source: @arkzen:components (a2ui-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-02T06:29:39.392Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Bike, CalendarDays, Info, MessageSquare, Receipt, Search, Send, Wrench, X } from 'lucide-react'
import type { Detail, EventFn, Message, Plan, Props, Service, Ticket } from './types'
import { Switch } from './Switch'

export const HowView = ({ onTry }: { onTry: (text: string) => void }) => (
  <div className="a2-pane">
    <h2 className="a2-pane-title">How this counter works</h2>
    <ol className="a2-steps">
      <li><strong>You write a message.</strong> The page sends it with the last few turns, the screen that is open right now, and what you did inside screens.</li>
      <li><strong>The server asks the model.</strong> The model is told it may draw one screen, and which three screens exist. Without a key it falls back to plain rules.</li>
      <li><strong>The model answers with JSON.</strong> A sentence to say, and optionally the name of one screen with a few allowed props.</li>
      <li><strong>The page decides.</strong> A name that is not registered, or that you switched off, is never drawn. Only the sentence shows.</li>
      <li><strong>Your actions flow back.</strong> Book, look up a ticket or press Book on a price, and the assistant hears about it on the next turn.</li>
    </ol>
    <h3 className="a2-pane-sub">Try this, in order</h3>
    <ul className="a2-try">
      {[
        'My chain keeps slipping when I pedal hard. Any idea why?',
        'How much is a chain replacement?',
        'Book it for Friday morning',
        'Is RR-2042 ready?',
        'Thanks, that is all',
      ].map(item => <li key={item}><button type="button" className="a2-chip" onClick={() => onTry(item)}>{item}</button></li>)}
    </ul>
    <p className="a2-muted a2-small">First one should be a plain answer with no screen. The next ones should each draw a screen, and the reply after you book should mention your booking. Switch a screen off in the Screens card and ask again: the assistant has to talk instead.</p>
  </div>
)
