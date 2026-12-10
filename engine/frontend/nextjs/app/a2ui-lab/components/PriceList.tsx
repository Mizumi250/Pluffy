'use client'
// ============================================================
// ARKZEN GENERATED COMPONENT — PriceList
// Source: @arkzen:components (a2ui-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:02:30.765Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Bike, CalendarDays, Info, MessageSquare, Receipt, Search, Send, Wrench, X } from 'lucide-react'
import { useServices } from './hooks'
import { idr } from './utils'
import type { Detail, EventFn, Message, Plan, Props, Service, Ticket } from './types'
import { ScreenFrame } from './ScreenFrame'

export const PriceList = ({ onEvent, onClose }: { props: Props; onEvent: EventFn; onClose: () => void }) => {
  const { services, loading, error, retry } = useServices()
  return (
    <ScreenFrame title="Price list" Icon={Receipt} onClose={onClose}>
      {loading && <p className="a2-muted">Loading prices...</p>}
      {error && <p role="alert" className="a2-err">{error} <button type="button" className="a2-link" onClick={retry}>Try again</button></p>}
      <ul className="a2-rows">
        {services.map(item => (
          <li key={item.id} className="a2-row">
            <div>
              <p className="a2-row-name">{item?.name}</p>
              <p className="a2-muted a2-small">{item?.minutes} min{item?.note ? ', ' + item.note : ''}</p>
            </div>
            <p className="a2-price">{idr(item?.price_idr)}</p>
            <button type="button" className="a2-ghost" aria-label={'Book ' + item?.name} onClick={() => onEvent('service_picked', { service: item?.name ?? '' })}>Book</button>
          </li>
        ))}
      </ul>
    </ScreenFrame>
  )
}
