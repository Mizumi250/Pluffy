/* @arkzen:meta
name: webmcp-lab
version: 2.0.0
description: Test of WebMCP, where a website tells the browser's own AI agent what it can do. A smart office control panel (floor plan, lights, climate, door locks) that works fine with a mouse and also registers five tools for browser agents. Reading and lighting tools run at once, unlocking a door always waits for a human to confirm on the page.
auth: false
*/

/* @arkzen:meta:web
title: Kantor Hikari - Office control
label: Kantor Hikari
description: "Control lights, temperature and door locks of a small office. Browser assistants can use the same controls through WebMCP tools, and unlocking a door always asks you first."
favicon: /tatemonos/webmcp-lab/assets/images/favicon.svg
*/

/* @arkzen:database:rooms
table: rooms
timestamps: true
softDeletes: false
columns:
  name:
    type: string
    length: 60
  floor:
    type: integer
  px:
    type: integer
  py:
    type: integer
  pw:
    type: integer
  ph:
    type: integer
  lights_on:
    type: boolean
    default: false
  brightness:
    type: integer
  temp_c:
    type: integer
  locked:
    type: boolean
    default: true
seeder:
  count: 6
  data:
    - name: Hanami Meeting Room
      floor: 1
      px: 4
      py: 6
      pw: 36
      ph: 40
      lights_on: true
      brightness: 70
      temp_c: 23
      locked: false
    - name: Brandenburg Hall
      floor: 1
      px: 42
      py: 6
      pw: 54
      ph: 40
      lights_on: true
      brightness: 55
      temp_c: 22
      locked: false
    - name: Baikal Lab
      floor: 1
      px: 4
      py: 50
      pw: 28
      ph: 44
      lights_on: false
      brightness: 60
      temp_c: 20
      locked: true
    - name: Borobudur Lounge
      floor: 1
      px: 34
      py: 50
      pw: 34
      ph: 44
      lights_on: true
      brightness: 40
      temp_c: 24
      locked: false
    - name: Hangang Studio
      floor: 1
      px: 70
      py: 50
      pw: 26
      ph: 22
      lights_on: false
      brightness: 80
      temp_c: 23
      locked: false
    - name: Server Closet
      floor: 1
      px: 70
      py: 74
      pw: 26
      ph: 20
      lights_on: false
      brightness: 50
      temp_c: 18
      locked: true
*/

/* @arkzen:api:rooms
model: Room
controller: RoomController
prefix: /api/webmcp-lab
middleware: []
endpoints:
  index:
    method: GET
    route: /rooms
    description: List the rooms with their light, climate and lock state
    query:
      per_page: integer|default:20
    response:
      type: collection
  update:
    method: PUT
    route: /{id}
    description: Change the lights, temperature or lock of one room
    validation:
      lights_on: sometimes|boolean
      brightness: sometimes|integer|min:0|max:100
      temp_c: sometimes|integer|min:16|max:30
      locked: sometimes|boolean
    response:
      type: single
*/

/* @arkzen:web:components:shared */
'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Map as MapIcon, Plug, ScrollText, Lightbulb, Thermometer, Lock, LockOpen, Minus, Plus, LayoutGrid } from 'lucide-react'

export type Room = {
  id: number; name: string; floor: number; px: number; py: number; pw: number; ph: number
  lights_on: boolean; brightness: number; temp_c: number; locked: boolean
}
export type Patch = Partial<Pick<Room, 'lights_on' | 'brightness' | 'temp_c' | 'locked'>>
export type LogItem = { id: number; at: string; who: 'You' | 'Agent'; text: string }
export type Ask = { room: string; what: string }

export const Switch = ({ on, onChange, label }: { on: boolean; onChange: (next: boolean) => void; label: string }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} className={'wm-switch' + (on ? ' on' : '')} onClick={() => onChange(!on)}>
    <span className="wm-knob" />
  </button>
)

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

export const WheelMark = () => (
  <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
    <rect x="5" y="5" width="22" height="22" rx="2" fill="none" stroke="currentColor" strokeWidth="2.5" />
    <path d="M5 15h10v12" fill="none" stroke="currentColor" strokeWidth="2.5" />
    <circle cx="21" cy="11" r="2" fill="currentColor" />
  </svg>
)

export const FloorPlan = ({ rooms, selected, onSelect }: { rooms: Room[]; selected: number | null; onSelect: (id: number) => void }) => (
  <svg className="wm-plan" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" role="group" aria-label="Floor plan. Choose a room.">
    {rooms.map(r => {
      const on = r.id === selected
      return (
        <g key={r.id} role="button" tabIndex={0} aria-pressed={on} aria-label={r.name + ', lights ' + (r.lights_on ? 'on' : 'off') + ', door ' + (r.locked ? 'locked' : 'unlocked')}
          className={'wm-room' + (on ? ' sel' : '') + (r.lights_on ? ' lit' : '')}
          onClick={() => onSelect(r.id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(r.id) } }}>
          <rect x={r.px} y={r.py} width={r.pw} height={r.ph} rx="1.5" />
          <text x={r.px + 2.5} y={r.py + 6} className="wm-room-name">{r.name.split(' ')[0]}</text>
          <text x={r.px + 2.5} y={r.py + 11} className="wm-room-temp">{r.temp_c} C</text>
          <circle cx={r.px + r.pw - 4} cy={r.py + 4.5} r="2.2" className={r.locked ? 'wm-pin locked' : 'wm-pin'} />
        </g>
      )
    })}
  </svg>
)

export const Dial = ({ value, onChange }: { value: number; onChange: (next: number) => void }) => {
  const pct = (value - 16) / 14
  const r = 44
  const c = 2 * Math.PI * r * 0.75
  return (
    <div className="wm-dial">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r={r} className="wm-dial-track" strokeDasharray={c + ' 999'} transform="rotate(135 60 60)" />
        <circle cx="60" cy="60" r={r} className="wm-dial-fill" strokeDasharray={c * pct + ' 999'} transform="rotate(135 60 60)" />
      </svg>
      <div className="wm-dial-mid">
        <button type="button" className="wm-round" aria-label="Cooler" disabled={value <= 16} onClick={() => onChange(value - 1)}><Minus size={16} aria-hidden="true" /></button>
        <span className="wm-dial-num" aria-live="polite">{value}<small>C</small></span>
        <button type="button" className="wm-round" aria-label="Warmer" disabled={value >= 30} onClick={() => onChange(value + 1)}><Plus size={16} aria-hidden="true" /></button>
      </div>
    </div>
  )
}

export const ConfirmDialog = ({ ask, onAnswer }: { ask: Ask; onAnswer: (ok: boolean) => void }) => {
  const decline = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    decline.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onAnswer(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <div className="wm-scrim" role="presentation">
      <div className="wm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="wm-confirm-title" aria-describedby="wm-confirm-body">
        <h2 id="wm-confirm-title">Your browser assistant wants to unlock a door</h2>
        <p id="wm-confirm-body" className="wm-sub">Nothing happens unless you press Unlock. This request expires in 60 seconds.</p>
        <dl className="wm-facts">
          <div><dt>Room</dt><dd>{ask.room}</dd></div>
          <div><dt>Action</dt><dd>{ask.what}</dd></div>
        </dl>
        <div className="wm-actions">
          <button ref={decline} type="button" className="wm-ghost" onClick={() => onAnswer(false)}>Keep locked</button>
          <button type="button" className="wm-primary" onClick={() => onAnswer(true)}>Unlock</button>
        </div>
      </div>
    </div>
  )
}

export const TOOL_GUIDE: { name: string; kind: string; test: string }[] = [
  { name: 'list_rooms', kind: 'Read only', test: 'Run with {}. Expect 6 rooms with the same values you see on the plan.' },
  { name: 'set_lights', kind: 'Runs at once', test: 'Run with {"room":"Baikal Lab","on":true,"brightness":90}. The room lights up on the plan and the log says Agent.' },
  { name: 'set_temperature', kind: 'Runs at once', test: 'Run with {"room":"Hanami Meeting Room","celsius":21}. The dial and the plan label change to 21.' },
  { name: 'lock_door', kind: 'Runs at once', test: 'Run with {"room":"Brandenburg Hall"}. The pin turns solid and the log notes it.' },
  { name: 'unlock_door', kind: 'Needs a human', test: 'Run with {"room":"Baikal Lab"}. A dialog opens on the page. Press Keep locked, then the tool reports failure. Run it again and press Unlock, then it succeeds.' },
]
/* @arkzen:web:components:shared:end */

/* @arkzen:web:style */
@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;700&family=Karla:wght@400;600;700&display=swap');
:root {
  --wm-canvas: #d5dde6; --wm-panel: #f5f7fa; --wm-panel-2: #e6ebf1; --wm-ink: #17212b; --wm-sub: #50606f;
  --wm-line: rgba(23, 33, 43, 0.16); --wm-primary: #c23d18; --wm-primary-d: #9c2e0f; --wm-on: #ffffff;
  --wm-sun: #f3c64a; --wm-ok: #20683f; --wm-bad: #a63d36;
}
.wm-root { background: var(--wm-canvas); color: var(--wm-ink); font-family: 'Karla', sans-serif; font-size: 1rem; line-height: 1.5; min-height: 100vh; }
.wm-root h1, .wm-root h2, .wm-hero, .wm-dial-num { font-family: 'Bricolage Grotesque', sans-serif; }
.wm-root button { cursor: pointer; font: inherit; }
.wm-root :focus-visible, .wm-room:focus-visible { outline: 3px solid var(--wm-primary); outline-offset: 2px; }
.wm-shell { display: grid; grid-template-columns: 84px minmax(0, 1fr) 320px; grid-template-areas: 'rail head head' 'rail main aside'; gap: 16px; max-width: 1320px; margin: 0 auto; padding: 24px 20px; }
.wm-rail { grid-area: rail; display: flex; flex-direction: column; align-items: center; gap: 10px; background: var(--wm-panel); border-radius: 18px; padding: 16px 8px; align-self: start; position: sticky; top: 24px; }
.wm-logo { color: var(--wm-primary); margin-bottom: 8px; }
.wm-nav { display: grid; justify-items: center; gap: 2px; width: 64px; padding: 8px 0 6px; border-radius: 12px; color: var(--wm-sub); font-size: 0.75rem; font-weight: 600; background: transparent; border: 0; }
.wm-nav:hover { background: var(--wm-panel-2); color: var(--wm-ink); }
.wm-nav[aria-current='page'] { background: var(--wm-ink); color: var(--wm-panel); }
.wm-head { grid-area: head; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 4px 4px 0; }
.wm-title { font-size: 1.75rem; line-height: 1.15; font-weight: 700; letter-spacing: -0.01em; }
.wm-sub { color: var(--wm-sub); }
.wm-small { font-size: 0.875rem; }
.wm-head-right { display: flex; align-items: center; gap: 12px; }
.wm-badge { font-size: 0.85rem; font-weight: 700; padding: 0.4rem 0.8rem; border-radius: 8px; background: var(--wm-panel); border: 1.5px solid var(--wm-line); }
.wm-badge.ok { border-color: var(--wm-primary); color: var(--wm-primary-d); }
.wm-avatar { width: 40px; height: 40px; border-radius: 50%; background: var(--wm-ink); color: var(--wm-panel); display: grid; place-items: center; font-weight: 700; font-size: 0.9rem; }
.wm-main { grid-area: main; display: grid; grid-template-columns: 220px minmax(0, 1fr); gap: 16px; align-content: start; min-width: 0; }
.wm-card { background: var(--wm-panel); border-radius: 18px; padding: 16px 18px; display: grid; gap: 12px; align-content: start; min-width: 0; }
.wm-card h2 { font-size: 1.05rem; font-weight: 700; }
.wm-card-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.wm-wide { grid-column: 1 / -1; }
.wm-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.wm-item { width: 100%; display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: center; text-align: left; padding: 9px 10px; border-radius: 10px; border: 1.5px solid transparent; background: var(--wm-panel-2); color: var(--wm-ink); }
.wm-item[aria-pressed='true'] { border-color: var(--wm-ink); background: #fff; }
.wm-item-name { font-weight: 700; font-size: 0.95rem; line-height: 1.2; }
.wm-item-meta { font-size: 0.8rem; color: var(--wm-sub); }
.wm-plan-card { padding: 12px; }
.wm-plan { width: 100%; height: auto; aspect-ratio: 1.45; background: var(--wm-panel-2); border-radius: 12px; }
.wm-room { cursor: pointer; }
.wm-room rect { fill: #fff; stroke: var(--wm-ink); stroke-width: 0.5; }
.wm-room.lit rect { fill: #fdf3d3; }
.wm-room.sel rect { stroke: var(--wm-primary); stroke-width: 1.2; }
.wm-room-name { font-size: 3.4px; font-weight: 700; fill: var(--wm-ink); font-family: 'Bricolage Grotesque', sans-serif; }
.wm-room-temp { font-size: 3px; fill: var(--wm-sub); }
.wm-pin { fill: #fff; stroke: var(--wm-ink); stroke-width: 0.6; }
.wm-pin.locked { fill: var(--wm-primary); stroke: var(--wm-primary); }
.wm-aside { grid-area: aside; display: grid; gap: 16px; align-content: start; }
.wm-big { font-size: 1.15rem; font-weight: 700; font-family: 'Bricolage Grotesque', sans-serif; }
.wm-switch { width: 44px; height: 26px; border-radius: 13px; background: #a9b4c0; border: 0; padding: 3px; display: block; transition: background 0.15s; }
.wm-switch.on { background: var(--wm-primary); }
.wm-knob { display: block; width: 20px; height: 20px; border-radius: 50%; background: #fff; transition: transform 0.15s; }
.wm-switch.on .wm-knob { transform: translateX(18px); }
.wm-range { display: grid; gap: 4px; font-weight: 700; font-size: 0.9rem; }
.wm-range input { width: 100%; accent-color: var(--wm-primary); min-height: 2rem; }
.wm-dial { position: relative; width: 170px; height: 150px; margin: 0 auto; }
.wm-dial svg { width: 100%; height: 100%; }
.wm-dial-track, .wm-dial-fill { fill: none; stroke-width: 9; stroke-linecap: round; }
.wm-dial-track { stroke: var(--wm-panel-2); }
.wm-dial-fill { stroke: var(--wm-primary); }
.wm-dial-mid { position: absolute; inset: 0; display: grid; grid-template-columns: auto 1fr auto; align-items: center; padding: 0 6px; }
.wm-dial-num { font-size: 2rem; font-weight: 700; text-align: center; }
.wm-dial-num small { font-size: 0.9rem; margin-left: 2px; color: var(--wm-sub); }
.wm-round { width: 34px; height: 34px; border-radius: 50%; border: 1.5px solid var(--wm-ink); background: #fff; display: grid; place-items: center; color: var(--wm-ink); }
.wm-round:disabled { opacity: 0.35; cursor: not-allowed; }
.wm-door { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.wm-primary { background: var(--wm-primary); color: var(--wm-on); border: 0; border-radius: 10px; padding: 0.6rem 1.2rem; min-height: 2.75rem; font-weight: 700; display: inline-flex; align-items: center; gap: 8px; }
.wm-primary:hover { background: var(--wm-primary-d); }
.wm-ghost { border: 1.5px solid var(--wm-ink); border-radius: 10px; padding: 0.35rem 1rem; min-height: 2.75rem; font-weight: 700; background: transparent; color: var(--wm-ink); display: inline-flex; align-items: center; gap: 8px; }
.wm-ghost:hover { background: var(--wm-sun); }
.wm-log { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; font-size: 0.9rem; }
.wm-log li { display: grid; grid-template-columns: 3.4rem 3.2rem 1fr; gap: 8px; }
.wm-log time { color: var(--wm-sub); }
.wm-who { font-weight: 700; }
.wm-who.agent { color: var(--wm-primary-d); }
.wm-pane { padding: 22px; display: grid; gap: 14px; align-content: start; }
.wm-pane-title { font-size: 1.6rem; font-weight: 700; line-height: 1.15; }
.wm-steps { margin: 0; padding-left: 1.3rem; display: grid; gap: 10px; max-width: 46rem; }
.wm-code { font-family: ui-monospace, Menlo, monospace; font-size: 0.85rem; background: var(--wm-panel-2); border-radius: 6px; padding: 0.1rem 0.4rem; overflow-wrap: anywhere; }
.wm-tools { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
.wm-tools li { display: grid; gap: 4px; padding: 12px 0; border-bottom: 1px solid var(--wm-line); }
.wm-tools li:last-child { border-bottom: 0; }
.wm-tool-head { display: flex; flex-wrap: wrap; gap: 10px; align-items: baseline; }
.wm-tool-name { font-weight: 700; font-family: ui-monospace, Menlo, monospace; }
.wm-tool-kind { font-size: 0.8rem; font-weight: 700; color: var(--wm-sub); }
.wm-tool-kind.human { color: var(--wm-primary-d); }
.wm-scrim { position: fixed; inset: 0; background: rgba(23, 33, 43, 0.6); display: grid; place-items: center; padding: 1rem; z-index: 50; }
.wm-dialog { background: var(--wm-panel); border-radius: 18px; padding: 1.4rem; max-width: 26rem; width: 100%; display: grid; gap: 0.9rem; }
.wm-dialog h2 { font-size: 1.25rem; font-weight: 700; line-height: 1.2; }
.wm-facts { display: grid; gap: 0.3rem; margin: 0; }
.wm-facts div { display: grid; grid-template-columns: 5rem 1fr; gap: 0.5rem; }
.wm-facts dt { color: var(--wm-sub); font-weight: 600; }
.wm-facts dd { margin: 0; font-weight: 700; }
.wm-actions { display: flex; gap: 0.6rem; justify-content: flex-end; }
@media (prefers-reduced-motion: reduce) { .wm-knob, .wm-switch { transition: none; } }
@media (max-width: 1080px) {
  .wm-shell { grid-template-columns: 84px minmax(0, 1fr); grid-template-areas: 'rail head' 'rail main' 'rail aside'; }
}
@media (max-width: 760px) {
  .wm-shell { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'head' 'rail' 'main' 'aside'; padding: 14px 12px; gap: 12px; }
  .wm-rail { flex-direction: row; justify-content: center; position: static; padding: 8px; gap: 6px; }
  .wm-logo { display: none; }
  .wm-main { grid-template-columns: minmax(0, 1fr); }
  .wm-title { font-size: 1.4rem; }
  .wm-actions { flex-direction: column-reverse; }
}
/* @arkzen:web:style:end */

/* @arkzen:web:page:index */
/* @arkzen:web:page:layout:guest */
const API = '/api/webmcp-lab'
const clock = () => { const d = new Date(); const p = (n: number) => String(n).padStart(2, '0'); return p(d.getHours()) + ':' + p(d.getMinutes()) }
const rowsOf = (body: any): Room[] => (Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [])

const IndexPage = () => {
  const [view, setView] = useState<'floor' | 'tools' | 'how'>('floor')
  const [rooms, setRooms] = useState<Room[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [log, setLog] = useState<LogItem[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState<{ ask: Ask; resolve: (ok: boolean) => void } | null>(null)
  const roomsRef = useRef<Room[]>([])
  const pendingRef = useRef(false)
  const counter = useRef(0)
  roomsRef.current = rooms
  pendingRef.current = pending !== null

  useEffect(() => {
    let alive = true
    fetch(API + '/rooms?per_page=20', { headers: { Accept: 'application/json' } })
      .then(res => (res.ok ? res.json() : Promise.reject(new Error('The rooms could not be loaded.'))))
      .then(body => { if (!alive) return; const list = rowsOf(body); setRooms(list); setSelected(list[0]?.id ?? null) })
      .catch(reason => { if (alive) setError(reason instanceof Error ? reason.message : 'The rooms could not be loaded.') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  const addLog = (who: 'You' | 'Agent', text: string) =>
    setLog(current => [{ id: ++counter.current, at: clock(), who, text }, ...current].slice(0, 30))

  const change = async (id: number, patch: Patch, who: 'You' | 'Agent', text: string): Promise<boolean> => {
    const before = roomsRef.current.find(r => r.id === id)
    if (!before) return false
    const next = { ...before, ...patch }
    roomsRef.current = roomsRef.current.map(r => (r.id === id ? next : r))
    setRooms(roomsRef.current)
    try {
      const res = await fetch(API + '/' + id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(patch),
      })
      if (!res.ok) throw new Error('save failed')
      addLog(who, text)
      return true
    } catch {
      roomsRef.current = roomsRef.current.map(r => (r.id === id ? before : r))
      setRooms(roomsRef.current)
      setError('That change could not be saved. The room was put back.')
      return false
    }
  }

  const askConfirm = (ask: Ask, signal?: AbortSignal) =>
    new Promise<boolean>(resolve => {
      if (pendingRef.current) return resolve(false)
      let finished = false
      const finish = (ok: boolean) => {
        if (finished) return
        finished = true
        window.clearTimeout(timer)
        setPending(null)
        if (!ok) addLog('Agent', ask.room + ' unlock request not confirmed')
        resolve(ok)
      }
      const timer = window.setTimeout(() => finish(false), 60000)
      signal?.addEventListener('abort', () => finish(false))
      setPending({ ask, resolve: finish })
    })

  const { count } = useWebMcpTools(() => roomsRef.current, change, askConfirm, text => addLog('Agent', text))
  const room = rooms.find(r => r.id === selected) ?? null
  const mine = (patch: Patch, text: string) => { if (room) { setError(''); change(room.id, patch, 'You', text) } }

  const NAV = [
    { key: 'floor' as const, label: 'Floor', Icon: MapIcon },
    { key: 'tools' as const, label: 'Tools', Icon: Plug },
    { key: 'how' as const, label: 'Test', Icon: ScrollText },
  ]
  const heading = { floor: 'Office floor', tools: 'Agent tools', how: 'How to test' }[view]

  return (
    <main className="wm-root">
      <div className="wm-shell">
        <nav className="wm-rail" aria-label="Sections">
          <span className="wm-logo"><WheelMark /></span>
          {NAV.map(item => (
            <button key={item.key} type="button" className="wm-nav" aria-current={view === item.key ? 'page' : undefined} onClick={() => setView(item.key)}>
              <item.Icon size={20} aria-hidden="true" /><span>{item.label}</span>
            </button>
          ))}
        </nav>

        <header className="wm-head">
          <div>
            <h1 className="wm-title">{heading}</h1>
            <p className="wm-sub wm-small">Kantor Hikari, Surabaya. Floor 1, six rooms.</p>
          </div>
          <div className="wm-head-right">
            <span className={'wm-badge' + (count > 0 ? ' ok' : '')} role="status">
              {count > 0 ? count + ' agent tools registered' : 'No WebMCP in this browser'}
            </span>
            <span className="wm-avatar" aria-hidden="true">KH</span>
          </div>
        </header>

        <section className="wm-main" aria-label={heading}>
          {error && <p role="alert" className="wm-card wm-wide wm-err" style={{ color: 'var(--wm-bad)', fontWeight: 700 }}>{error}</p>}
          {view === 'floor' && (
            <>
              <section className="wm-card" aria-labelledby="wm-rooms-title">
                <h2 id="wm-rooms-title">Rooms</h2>
                {loading && <p className="wm-sub">Loading rooms...</p>}
                <ul className="wm-list">
                  {rooms.map(r => (
                    <li key={r.id}>
                      <button type="button" className="wm-item" aria-pressed={r.id === selected} onClick={() => setSelected(r.id)}>
                        <span>
                          <span className="wm-item-name">{r.name}</span><br />
                          <span className="wm-item-meta">{r.temp_c} C, lights {r.lights_on ? 'on' : 'off'}</span>
                        </span>
                        {r.locked ? <Lock size={16} aria-label="Locked" /> : <LockOpen size={16} aria-label="Unlocked" />}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
              <section className="wm-card wm-plan-card" aria-label="Floor plan">
                <FloorPlan rooms={rooms} selected={selected} onSelect={setSelected} />
              </section>
            </>
          )}
          {view === 'tools' && (
            <section className="wm-card wm-wide wm-pane" aria-labelledby="wm-tools-title">
              <h2 id="wm-tools-title" className="wm-pane-title">What your browser assistant can do here</h2>
              <p className="wm-sub">These five tools are registered by this page through <span className="wm-code">navigator.modelContext</span>. The page tells the browser; nothing is scraped.</p>
              <ul className="wm-tools">
                {TOOL_GUIDE.map(tool => (
                  <li key={tool.name}>
                    <div className="wm-tool-head"><span className="wm-tool-name">{tool.name}</span><span className={'wm-tool-kind' + (tool.kind === 'Needs a human' ? ' human' : '')}>{tool.kind}</span></div>
                    <p className="wm-sub">{tool.test}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {view === 'how' && (
            <section className="wm-card wm-wide wm-pane" aria-labelledby="wm-how-title">
              <h2 id="wm-how-title" className="wm-pane-title">Test it in six steps</h2>
              <ol className="wm-steps">
                <li>Open this page in Chrome Canary 146 or newer.</li>
                <li>Go to <span className="wm-code">chrome://flags/#enable-webmcp-testing</span>, set it to Enabled, relaunch.</li>
                <li>Reopen this page. The badge at the top should say 5 agent tools registered. If it says No WebMCP, the flag is off.</li>
                <li>Open DevTools and run <span className="wm-code">navigator.modelContext</span>. You should see an object, not undefined.</li>
                <li>Install the Model Context Tool Inspector extension. It lists the five tools.</li>
                <li>Run each tool from the Tools tab examples. Watch the Activity card: your clicks say You, tool calls say Agent.</li>
              </ol>
              <p className="wm-sub">The page works the same without WebMCP. The tools are an extra door, not the only door.</p>
            </section>
          )}
        </section>

        <aside className="wm-aside" aria-label="Selected room">
          {room ? (
            <>
              <section className="wm-card" aria-labelledby="wm-light-title">
                <header className="wm-card-head">
                  <div><h2 id="wm-light-title">Lighting</h2><p className="wm-sub wm-small">{room.name}</p></div>
                  <Switch on={room.lights_on} onChange={next => mine({ lights_on: next }, room.name + ' lights ' + (next ? 'on' : 'off'))} label={'Lights in ' + room.name} />
                </header>
                <label className="wm-range">Brightness {room.brightness}%
                  <input type="range" min={0} max={100} step={5} value={room.brightness} onChange={e => mine({ brightness: Number(e.target.value) }, room.name + ' brightness ' + e.target.value + '%')} />
                </label>
              </section>
              <section className="wm-card" aria-labelledby="wm-climate-title">
                <h2 id="wm-climate-title">Climate</h2>
                <Dial value={room.temp_c} onChange={next => mine({ temp_c: next }, room.name + ' set to ' + next + ' C')} />
              </section>
              <section className="wm-card" aria-labelledby="wm-door-title">
                <div className="wm-door">
                  <div><h2 id="wm-door-title">Door</h2><p className="wm-big">{room.locked ? 'Locked' : 'Unlocked'}</p></div>
                  <button type="button" className="wm-ghost" onClick={() => mine({ locked: !room.locked }, room.name + ' door ' + (room.locked ? 'unlocked' : 'locked'))}>
                    {room.locked ? <LockOpen size={16} aria-hidden="true" /> : <Lock size={16} aria-hidden="true" />}{room.locked ? 'Unlock' : 'Lock'}
                  </button>
                </div>
              </section>
            </>
          ) : (
            <section className="wm-card"><h2>No room selected</h2><p className="wm-sub">Choose a room on the plan.</p></section>
          )}
          <section className="wm-card" aria-labelledby="wm-log-title">
            <h2 id="wm-log-title">Activity</h2>
            {log.length === 0 && <p className="wm-sub wm-small">Nothing yet. Change something, or run a tool.</p>}
            <ul className="wm-log">
              {log.slice(0, 8).map(item => (
                <li key={item.id}><time>{item.at}</time><span className={'wm-who' + (item.who === 'Agent' ? ' agent' : '')}>{item.who}</span><span>{item.text}</span></li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
      {pending && <ConfirmDialog ask={pending.ask} onAnswer={pending.resolve} />}
    </main>
  )
}
/* @arkzen:web:page:index:end */
