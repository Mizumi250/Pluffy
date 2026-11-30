'use client'
// ============================================================
// ARKZEN GENERATED HOOKS — webmcp-lab
// Source: @arkzen:components (webmcp-lab)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-11-30T05:53:39.737Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { LayoutGrid, Lightbulb, Lock, LockOpen, Map as MapIcon, Minus, Plug, Plus, ScrollText, Thermometer } from 'lucide-react'
import type { Ask, LogItem, Patch, Room } from './types'

/*
 * WebMCP registration. Everything is inside this hook on purpose: generated hooks cannot import
 * constants or helpers from this block. The page works exactly the same when no WebMCP API exists.
 * Reading and lighting tools run at once. unlock_door never runs until a person confirms on the page.
 */
export const useWebMcpTools = (
  getRooms: () => Room[],
  change: (id: number, patch: Patch, who: 'You' | 'Agent', text: string) => Promise<boolean>,
  askConfirm: (ask: Ask, signal?: AbortSignal) => Promise<boolean>,
  note: (text: string) => void,
) => {
  const [count, setCount] = useState(0)
  const roomsRef = useRef(getRooms)
  const changeRef = useRef(change)
  const confirmRef = useRef(askConfirm)
  const noteRef = useRef(note)
  roomsRef.current = getRooms
  changeRef.current = change
  confirmRef.current = askConfirm
  noteRef.current = note

  useEffect(() => {
    const ctx: any = (document as any).modelContext ?? (navigator as any).modelContext
    if (!ctx || typeof ctx.registerTool !== 'function') return
    const controller = new AbortController()
    const text = (value: unknown, isError = false) => ({
      content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }],
      ...(isError ? { isError: true } : {}),
    })
    const view = (r: Room) => ({ room: r.name, lights: r.lights_on ? 'on' : 'off', brightness: r.brightness, temperature_c: r.temp_c, door: r.locked ? 'locked' : 'unlocked' })
    const find = (name: unknown): Room | undefined => {
      const wanted = typeof name === 'string' ? name.trim().toLowerCase() : ''
      return roomsRef.current().find(r => r.name.toLowerCase() === wanted)
    }
    const missing = () => 'Unknown room. Call list_rooms for the exact names.'
    const roomProp = { type: 'string', description: 'Exact room name from list_rooms' }

    const tools = [
      {
        name: 'list_rooms',
        description: 'List every room of the office with lights, brightness, temperature in Celsius and door lock state.',
        inputSchema: { type: 'object', properties: {}, additionalProperties: false },
        annotations: { readOnlyHint: true },
        async execute() {
          return text(roomsRef.current().map(view))
        },
      },
      {
        name: 'set_lights',
        description: 'Turn the lights of one room on or off and optionally set brightness from 0 to 100. Takes effect at once and shows in the activity log.',
        inputSchema: {
          type: 'object',
          properties: { room: roomProp, on: { type: 'boolean' }, brightness: { type: 'integer', minimum: 0, maximum: 100 } },
          required: ['room', 'on'],
          additionalProperties: false,
        },
        annotations: { readOnlyHint: false },
        async execute(args: any) {
          const r = find(args?.room)
          if (!r) return text(missing(), true)
          if (typeof args?.on !== 'boolean') return text('Field "on" must be true or false.', true)
          const patch: Patch = { lights_on: args.on }
          if (args.brightness !== undefined) {
            const b = Number(args.brightness)
            if (!Number.isInteger(b) || b < 0 || b > 100) return text('Brightness must be a whole number from 0 to 100.', true)
            patch.brightness = b
          }
          const ok = await changeRef.current(r.id, patch, 'Agent', r.name + ' lights ' + (args.on ? 'on' : 'off') + (patch.brightness !== undefined ? ' at ' + patch.brightness + '%' : ''))
          return ok ? text('Done. ' + r.name + ' lights are ' + (args.on ? 'on' : 'off') + '.') : text('The change could not be saved.', true)
        },
      },
      {
        name: 'set_temperature',
        description: 'Set the target temperature of one room, whole degrees Celsius from 16 to 30.',
        inputSchema: {
          type: 'object',
          properties: { room: roomProp, celsius: { type: 'integer', minimum: 16, maximum: 30 } },
          required: ['room', 'celsius'],
          additionalProperties: false,
        },
        annotations: { readOnlyHint: false },
        async execute(args: any) {
          const r = find(args?.room)
          if (!r) return text(missing(), true)
          const c = Number(args?.celsius)
          if (!Number.isInteger(c) || c < 16 || c > 30) return text('Temperature must be a whole number from 16 to 30.', true)
          const ok = await changeRef.current(r.id, { temp_c: c }, 'Agent', r.name + ' set to ' + c + ' C')
          return ok ? text('Done. ' + r.name + ' is set to ' + c + ' C.') : text('The change could not be saved.', true)
        },
      },
      {
        name: 'lock_door',
        description: 'Lock the door of one room. Locking is safe, so it runs at once.',
        inputSchema: { type: 'object', properties: { room: roomProp }, required: ['room'], additionalProperties: false },
        annotations: { readOnlyHint: false },
        async execute(args: any) {
          const r = find(args?.room)
          if (!r) return text(missing(), true)
          if (r.locked) return text(r.name + ' is already locked.')
          const ok = await changeRef.current(r.id, { locked: true }, 'Agent', r.name + ' door locked')
          return ok ? text('Done. ' + r.name + ' is locked.') : text('The change could not be saved.', true)
        },
      },
      {
        name: 'unlock_door',
        description: 'Ask to unlock the door of one room. A person sees the request on the page and must press Unlock before anything happens. If they decline or ignore it, the door stays locked.',
        inputSchema: { type: 'object', properties: { room: roomProp }, required: ['room'], additionalProperties: false },
        annotations: { readOnlyHint: false, destructiveHint: true },
        async execute(args: any, extra: any) {
          const r = find(args?.room)
          if (!r) return text(missing(), true)
          if (!r.locked) return text(r.name + ' is already unlocked.')
          const approved = await confirmRef.current({ room: r.name, what: 'Unlock the door' }, extra?.signal)
          if (!approved) return text('A person did not confirm. The door stays locked.', true)
          const ok = await changeRef.current(r.id, { locked: false }, 'Agent', r.name + ' door unlocked (confirmed by a person)')
          return ok ? text('Done. ' + r.name + ' is unlocked.') : text('The change could not be saved. The door stays locked.', true)
        },
      },
    ]

    let registered = 0
    // Register synchronously inside the effect. If registration were deferred, React StrictMode (which runs
    // effect, cleanup, effect) would register after the cleanup already aborted, and the tool would stay forever.
    for (const tool of tools) {
      try {
        Promise.resolve(ctx.registerTool(tool, { signal: controller.signal }))
          .then(() => { registered += 1; if (!controller.signal.aborted) setCount(registered) })
          .catch(() => {})
      } catch {
        // A browser that throws synchronously simply gets no tools. The page keeps working.
      }
    }
    return () => { controller.abort(); setCount(0) }
  }, [])

  return { count }
}
