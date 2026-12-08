/* @arkzen:meta
name: ibento
version: 0.1.0
description: "Mobile and desktop behaviors for the web: swipe, long press, double tap, pinch, pull to refresh, hotkeys, file drop, haptics, and React hooks"
auth: false
*/

/* ============================================================
   ibento (イベント, "event"): a real package tatemono.

   Adds the behaviors people expect from native mobile and desktop apps to a website, on top of plain DOM events and
   React. One framework-free core, and React hooks that wrap it.

     import { onSwipe, onLongPress, onHotkey, onFileDrop, listen } from '@mizumi250/ibento'
     import { useSwipe, useHotkey, useFileDrop } from '@mizumi250/ibento/react'

   Build, pack and verify it:    node mizumi.js export ibento package
   Try it in a browser:          open projects/package/ibento/ibento/npm/demo/index.html through a local server
                                 (see the README block at the end of this file). Works on a phone on your LAN too.
   Rename the package first: @mizumi250/ibento may not be yours or may be taken.
   ============================================================ */

/* @arkzen:pkg:project
name: ibento
kind: library
license: MIT
description: "Mobile and desktop behaviors for the web: swipe, long press, double tap, pinch, pull to refresh, hotkeys, file drop, haptics, and React hooks"
keywords: [gesture, swipe, long-press, pinch, pull-to-refresh, hotkey, shortcut, drag-and-drop, touch, pointer-events, react-hooks, events]
targets: [npm]
*/

/* @arkzen:pkg:target:npm
name: "@mizumi250/ibento"
access: public
peer_dependencies:
  react: ">=17"
optional_peers: [react]
test_dependencies:
  react: "^19.0.0"
  react-dom: "^19.0.0"
  jsdom: "^25.0.0"
*/

/* @arkzen:pkg:exports
entries:
  ".": index
  "./react": react
*/

/* @arkzen:pkg:verify
import: [listen, delegate, debounce, throttle, haptic, onSwipe, onLongPress, onDoubleTap, onPinch, onPullToRefresh, onContext, onHotkey, onOutsideClick, onFileDrop, useSwipe, useHotkey, useFileDrop]
*/

/* ---------- listen: better addEventListener, plus timing helpers and haptics ---------- */

/* @arkzen:pkg:source:ts:listen
*/
export interface ListenOptions extends AddEventListenerOptions {
  /** Aborting this signal removes the listener. */
  signal?: AbortSignal
}

// Scrolling and touch listeners should not block the browser unless you say so.
const PASSIVE_BY_DEFAULT = new Set(['touchstart', 'touchmove', 'wheel', 'mousewheel', 'scroll'])

/**
 * addEventListener that returns its own undo function, understands AbortSignal, and makes scroll, wheel and touch
 * listeners passive unless you pass passive: false.
 */
export function listen<K extends keyof HTMLElementEventMap>(target: HTMLElement, type: K, handler: (event: HTMLElementEventMap[K]) => void, options?: ListenOptions): () => void
export function listen<K extends keyof DocumentEventMap>(target: Document, type: K, handler: (event: DocumentEventMap[K]) => void, options?: ListenOptions): () => void
export function listen<K extends keyof WindowEventMap>(target: Window, type: K, handler: (event: WindowEventMap[K]) => void, options?: ListenOptions): () => void
export function listen(target: EventTarget, type: string, handler: (event: Event) => void, options?: ListenOptions): () => void
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function listen(target: EventTarget, type: string, handler: (event: any) => void, options: ListenOptions = {}): () => void {
  if (options.signal?.aborted) return () => {}
  const opts: ListenOptions = { ...options }
  if (opts.passive === undefined && PASSIVE_BY_DEFAULT.has(type)) opts.passive = true
  target.addEventListener(type, handler as EventListener, opts)
  const off = (): void => target.removeEventListener(type, handler as EventListener, { capture: opts.capture })
  opts.signal?.addEventListener('abort', off, { once: true })
  return off
}

/** Event delegation: one listener on a root, called for events from elements matching a selector. */
export function delegate<K extends keyof HTMLElementEventMap>(
  root: ParentNode & EventTarget,
  selector: string,
  type: K,
  handler: (event: HTMLElementEventMap[K], match: Element) => void,
  options?: ListenOptions,
): () => void {
  return listen(root, type as string, (event: Event) => {
    const from = event.target as Element | null
    const match = from && typeof from.closest === 'function' ? from.closest(selector) : null
    if (match && (root as unknown as Node).contains(match)) handler(event as HTMLElementEventMap[K], match)
  }, options)
}

export interface Cancelable {
  /** Drop the pending call. */
  cancel(): void
  /** Run the pending call now. */
  flush(): void
}

/** Wait until calls stop coming for `wait` ms. leading: run on the first call too. */
export function debounce<A extends unknown[]>(fn: (...args: A) => void, wait: number, options: { leading?: boolean; trailing?: boolean } = {}): ((...args: A) => void) & Cancelable {
  const leading = options.leading ?? false
  const trailing = options.trailing ?? true
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending: A | undefined
  const run = (): void => {
    const args = pending
    pending = undefined
    if (args) fn(...args)
  }
  const debounced = (...args: A): void => {
    const first = timer === undefined
    pending = args
    if (timer !== undefined) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = undefined
      if (trailing) run()
      else pending = undefined
    }, wait)
    if (first && leading) {
      pending = undefined
      fn(...args)
    }
  }
  debounced.cancel = (): void => {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
    pending = undefined
  }
  debounced.flush = (): void => {
    if (timer === undefined) return
    clearTimeout(timer)
    timer = undefined
    run()
  }
  return debounced
}

/** Run at most once per `wait` ms. leading (default true): run on the first call; trailing (default true): run once more with the last arguments. */
export function throttle<A extends unknown[]>(fn: (...args: A) => void, wait: number, options: { leading?: boolean; trailing?: boolean } = {}): ((...args: A) => void) & Cancelable {
  const leading = options.leading ?? true
  const trailing = options.trailing ?? true
  let lastCall: number | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending: A | undefined
  const invoke = (args: A): void => {
    lastCall = Date.now()
    fn(...args)
  }
  const throttled = (...args: A): void => {
    const now = Date.now()
    if (lastCall === undefined && !leading) lastCall = now
    const remaining = lastCall === undefined ? 0 : wait - (now - lastCall)
    if (remaining <= 0) {
      if (timer !== undefined) clearTimeout(timer)
      timer = undefined
      pending = undefined
      invoke(args)
    } else if (trailing) {
      pending = args
      if (timer === undefined) {
        timer = setTimeout(() => {
          timer = undefined
          const last = pending
          pending = undefined
          if (last) invoke(last)
        }, remaining)
      }
    }
  }
  throttled.cancel = (): void => {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
    pending = undefined
  }
  throttled.flush = (): void => {
    if (timer === undefined) return
    clearTimeout(timer)
    timer = undefined
    const last = pending
    pending = undefined
    if (last) invoke(last)
  }
  return throttled
}

type Vibrating = { vibrate?: (pattern: number | number[]) => boolean }
const navigatorOrUndefined = (): (Navigator & Vibrating) | undefined => (typeof navigator !== 'undefined' ? (navigator as Navigator & Vibrating) : undefined)

/** Is a vibration motor available? (Android browsers; iOS Safari has none.) */
export function supportsHaptics(): boolean {
  return typeof navigatorOrUndefined()?.vibrate === 'function'
}

/** A short tap of vibration. Returns false where the device or browser cannot do it. */
export function haptic(pattern: number | number[] = 10): boolean {
  const nav = navigatorOrUndefined()
  return typeof nav?.vibrate === 'function' ? nav.vibrate(pattern) : false
}

/** Does this device have a touch screen? */
export function isTouchDevice(): boolean {
  if (typeof window !== 'undefined' && 'ontouchstart' in window) return true
  return (navigatorOrUndefined()?.maxTouchPoints ?? 0) > 0
}
/* @arkzen:pkg:source:ts:listen:end */

/* ---------- gestures: the behaviors of a phone, on Pointer Events (touch, pen and mouse) ---------- */

/* @arkzen:pkg:source:ts:gestures
*/
import { haptic, listen } from './listen'

export type PointerKind = 'touch' | 'pen' | 'mouse'

/** Anything you can listen on; an element's inline style is used for touch-action when it has one. */
export type GestureTarget = EventTarget & { style?: CSSStyleDeclaration; scrollTop?: number }

const kindOf = (e: PointerEvent): PointerKind => (e.pointerType === 'touch' || e.pointerType === 'pen' ? e.pointerType : 'mouse')
const stampOf = (e: Event): number => (typeof e.timeStamp === 'number' && e.timeStamp > 0 ? e.timeStamp : performance.now())
const allowed = (e: PointerEvent, types?: readonly PointerKind[]): boolean => (types === undefined || types.includes(kindOf(e))) && (e.pointerType !== 'mouse' || e.button === 0)
const distance = (ax: number, ay: number, bx: number, by: number): number => Math.hypot(ax - bx, ay - by)

function pointer(target: EventTarget, type: string, handler: (event: PointerEvent) => void, signal?: AbortSignal): () => void {
  return listen(target, type, (event: Event) => handler(event as PointerEvent), { signal })
}

function lockTouchAction(target: GestureTarget, value: string): (() => void) | undefined {
  const style = target.style
  if (!style) return undefined
  const previous = style.touchAction
  style.touchAction = value
  return () => { style.touchAction = previous }
}

// After a long press the browser still sends a click on release; this swallows that one click.
function swallowNextClick(target: EventTarget): void {
  const off = listen(target, 'click', (event: Event) => {
    event.stopImmediatePropagation()
    event.preventDefault()
    off()
    clearTimeout(timer)
  }, { capture: true })
  const timer = setTimeout(off, 400)
}

// ── swipe ──────────────────────────────────────────────────────────────────────

export type SwipeDirection = 'left' | 'right' | 'up' | 'down'

export interface SwipeEvent {
  direction: SwipeDirection
  /** Distance along the swipe axis, in px. */
  distance: number
  /** px per millisecond along the swipe axis. */
  velocity: number
  /** ms from touch down to release. */
  duration: number
  deltaX: number
  deltaY: number
  pointerType: PointerKind
  event: PointerEvent
}

export interface SwipeOptions {
  /** Minimum distance in px. Default 40. */
  threshold?: number
  /** Longest swipe in ms. Default 800. */
  maxDuration?: number
  /** Slowest swipe in px/ms. Default 0.1. */
  minVelocity?: number
  /** Only report these directions. Default all four. */
  directions?: readonly SwipeDirection[]
  /** Which pointers count. Default all; use ['touch', 'pen'] to ignore mouse drags. */
  pointerTypes?: readonly PointerKind[]
  /** Set touch-action on the element so the browser leaves the swipe axis to you (restored on cleanup). Default true. */
  touchAction?: boolean
  signal?: AbortSignal
}

/** Calls handler when the pointer goes down, moves mostly in a straight line past the threshold, and is released quickly. Returns the undo function. */
export function onSwipe(target: GestureTarget, handler: (swipe: SwipeEvent) => void, options: SwipeOptions = {}): () => void {
  const threshold = options.threshold ?? 40
  const maxDuration = options.maxDuration ?? 800
  const minVelocity = options.minVelocity ?? 0.1
  const wanted = options.directions ?? (['left', 'right', 'up', 'down'] as const)
  const horizontalOnly = wanted.every(d => d === 'left' || d === 'right')
  const verticalOnly = wanted.every(d => d === 'up' || d === 'down')
  const restore = options.touchAction === false ? undefined : lockTouchAction(target, horizontalOnly ? 'pan-y' : verticalOnly ? 'pan-x' : 'none')
  let start: { id: number; x: number; y: number; t: number } | undefined

  const offs = [
    pointer(target, 'pointerdown', e => {
      if (start) { start = undefined; return }                  // a second finger: not a swipe
      if (!allowed(e, options.pointerTypes)) return
      start = { id: e.pointerId, x: e.clientX, y: e.clientY, t: stampOf(e) }
    }, options.signal),
    pointer(target, 'pointerup', e => {
      if (!start || e.pointerId !== start.id) return
      const s = start
      start = undefined
      const dx = e.clientX - s.x
      const dy = e.clientY - s.y
      const duration = Math.max(stampOf(e) - s.t, 1)
      const horizontal = Math.abs(dx) >= Math.abs(dy)
      const major = horizontal ? Math.abs(dx) : Math.abs(dy)
      const minor = horizontal ? Math.abs(dy) : Math.abs(dx)
      if (major < threshold || minor > major * 0.75 || duration > maxDuration) return
      const velocity = major / duration
      if (velocity < minVelocity) return
      const direction: SwipeDirection = horizontal ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')
      if (!wanted.includes(direction)) return
      handler({ direction, distance: major, velocity, duration, deltaX: dx, deltaY: dy, pointerType: kindOf(e), event: e })
    }, options.signal),
    pointer(target, 'pointercancel', () => { start = undefined }, options.signal),
  ]
  return () => { offs.forEach(off => off()); restore?.() }
}

// ── long press ─────────────────────────────────────────────────────────────────

export interface LongPressEvent {
  x: number
  y: number
  duration: number
  pointerType: PointerKind
  event: PointerEvent
}

export interface LongPressOptions {
  /** ms to hold. Default 500. */
  delay?: number
  /** px the pointer may wander before the press is cancelled. Default 10. */
  moveTolerance?: number
  pointerTypes?: readonly PointerKind[]
  /** Vibrate when it fires: true, a duration, or a pattern. Default off. */
  haptic?: boolean | number | readonly number[]
  /** Swallow the click the browser sends on release after a long press. Default true. */
  suppressClick?: boolean
  signal?: AbortSignal
}

/** Calls handler once the pointer has been held in place for `delay` ms. Returns the undo function. */
export function onLongPress(target: GestureTarget, handler: (press: LongPressEvent) => void, options: LongPressOptions = {}): () => void {
  const delay = options.delay ?? 500
  const tolerance = options.moveTolerance ?? 10
  const suppressClick = options.suppressClick ?? true
  let press: { id: number; x: number; y: number; kind: PointerKind; timer: ReturnType<typeof setTimeout>; fired: boolean } | undefined

  const clear = (): void => {
    if (press) clearTimeout(press.timer)
    press = undefined
  }
  const finish = (e: PointerEvent): void => {
    if (!press || e.pointerId !== press.id) return
    const fired = press.fired
    clear()
    if (fired && suppressClick) swallowNextClick(target)
  }

  const offs = [
    pointer(target, 'pointerdown', e => {
      clear()
      if (!allowed(e, options.pointerTypes)) return
      const p = {
        id: e.pointerId, x: e.clientX, y: e.clientY, kind: kindOf(e), fired: false,
        timer: setTimeout(() => {
          p.fired = true
          if (options.haptic) haptic(options.haptic === true ? 15 : (options.haptic as number | number[]))
          handler({ x: p.x, y: p.y, duration: delay, pointerType: p.kind, event: e })
        }, delay),
      }
      press = p
    }, options.signal),
    pointer(target, 'pointermove', e => {
      if (press && e.pointerId === press.id && !press.fired && distance(e.clientX, e.clientY, press.x, press.y) > tolerance) clear()
    }, options.signal),
    pointer(target, 'pointerup', finish, options.signal),
    pointer(target, 'pointercancel', finish, options.signal),
    // phones open the context menu on a long press; keep it away while a touch press is active
    listen(target, 'contextmenu', (event: Event) => { if (press && press.kind !== 'mouse') event.preventDefault() }, { signal: options.signal }),
  ]
  return () => { offs.forEach(off => off()); clear() }
}

// ── double tap ─────────────────────────────────────────────────────────────────

export interface DoubleTapEvent {
  x: number
  y: number
  pointerType: PointerKind
  event: PointerEvent
}

export interface DoubleTapOptions {
  /** Longest gap between the two taps in ms. Default 300. */
  maxDelay?: number
  /** How far apart the two taps may land, in px. Default 30. */
  maxDistance?: number
  /** Longest single tap in ms. Default 250. */
  maxTapDuration?: number
  /** How far one tap may wander, in px. Default 10. */
  moveTolerance?: number
  pointerTypes?: readonly PointerKind[]
  signal?: AbortSignal
}

/** Calls handler on two quick taps (or clicks) in nearly the same place. Returns the undo function. */
export function onDoubleTap(target: GestureTarget, handler: (tap: DoubleTapEvent) => void, options: DoubleTapOptions = {}): () => void {
  const maxDelay = options.maxDelay ?? 300
  const maxDistance = options.maxDistance ?? 30
  const maxTapDuration = options.maxTapDuration ?? 250
  const tolerance = options.moveTolerance ?? 10
  let down: { id: number; x: number; y: number; t: number } | undefined
  let last: { x: number; y: number; t: number } | undefined

  const offs = [
    pointer(target, 'pointerdown', e => {
      if (!allowed(e, options.pointerTypes)) return
      down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: stampOf(e) }
    }, options.signal),
    pointer(target, 'pointerup', e => {
      if (!down || e.pointerId !== down.id) return
      const d = down
      down = undefined
      const t = stampOf(e)
      if (t - d.t > maxTapDuration || distance(e.clientX, e.clientY, d.x, d.y) > tolerance) { last = undefined; return }
      if (last && t - last.t <= maxDelay && distance(e.clientX, e.clientY, last.x, last.y) <= maxDistance) {
        last = undefined
        handler({ x: e.clientX, y: e.clientY, pointerType: kindOf(e), event: e })
      } else {
        last = { x: e.clientX, y: e.clientY, t }
      }
    }, options.signal),
    pointer(target, 'pointercancel', () => { down = undefined }, options.signal),
  ]
  return () => offs.forEach(off => off())
}

// ── pinch ──────────────────────────────────────────────────────────────────────

export interface PinchEvent {
  phase: 'start' | 'change' | 'end'
  /** Size relative to the start of the pinch: 1 at the start, 2 when the fingers are twice as far apart. */
  scale: number
  /** Change since the previous event, as a factor (multiply your zoom by it). */
  delta: number
  center: { x: number; y: number }
  /** Two fingers, or ctrl + wheel (a trackpad pinch on desktop). */
  source: 'pointers' | 'wheel'
  event: Event
}

export interface PinchOptions {
  /** Default ['touch', 'pen']. */
  pointerTypes?: readonly PointerKind[]
  /** Treat ctrl + wheel as a pinch and stop the browser zooming the page. Default true. */
  captureWheel?: boolean
  /** Wheel sensitivity. Default 0.01. */
  wheelSpeed?: number
  signal?: AbortSignal
}

/** Two-finger pinch (and ctrl + wheel on desktop). Returns the undo function. */
export function onPinch(target: GestureTarget, handler: (pinch: PinchEvent) => void, options: PinchOptions = {}): () => void {
  const types = options.pointerTypes ?? (['touch', 'pen'] as const)
  const captureWheel = options.captureWheel ?? true
  const wheelSpeed = options.wheelSpeed ?? 0.01
  const pointers = new Map<number, { x: number; y: number }>()
  let pinching: { start: number; scale: number } | undefined
  let wheel: { scale: number; timer: ReturnType<typeof setTimeout> } | undefined

  const pair = (): [{ x: number; y: number }, { x: number; y: number }] => {
    const [a, b] = [...pointers.values()]
    return [a as { x: number; y: number }, b as { x: number; y: number }]
  }
  const centerOf = (): { x: number; y: number } => {
    const [a, b] = pair()
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  }

  const offs = [
    pointer(target, 'pointerdown', e => {
      if (!allowed(e, types)) return
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pointers.size === 2) {
        const [a, b] = pair()
        pinching = { start: Math.max(distance(a.x, a.y, b.x, b.y), 1), scale: 1 }
        handler({ phase: 'start', scale: 1, delta: 1, center: centerOf(), source: 'pointers', event: e })
      }
    }, options.signal),
    pointer(target, 'pointermove', e => {
      const p = pointers.get(e.pointerId)
      if (!p) return
      p.x = e.clientX
      p.y = e.clientY
      if (!pinching || pointers.size < 2) return
      const [a, b] = pair()
      const scale = distance(a.x, a.y, b.x, b.y) / pinching.start
      const delta = scale / pinching.scale
      pinching.scale = scale
      handler({ phase: 'change', scale, delta, center: centerOf(), source: 'pointers', event: e })
    }, options.signal),
    ...(['pointerup', 'pointercancel'] as const).map(type => pointer(target, type, e => {
      if (!pointers.delete(e.pointerId)) return
      if (pinching && pointers.size < 2) {
        const scale = pinching.scale
        pinching = undefined
        handler({ phase: 'end', scale, delta: 1, center: { x: e.clientX, y: e.clientY }, source: 'pointers', event: e })
      }
    }, options.signal)),
    listen(target, 'wheel', (event: Event) => {
      const e = event as WheelEvent
      if (!e.ctrlKey) return
      if (captureWheel) e.preventDefault()
      const factor = Math.exp(-e.deltaY * wheelSpeed)
      const center = { x: e.clientX, y: e.clientY }
      if (!wheel) {
        wheel = { scale: 1, timer: setTimeout(() => undefined, 0) }
        handler({ phase: 'start', scale: 1, delta: 1, center, source: 'wheel', event: e })
      }
      clearTimeout(wheel.timer)
      wheel.scale *= factor
      handler({ phase: 'change', scale: wheel.scale, delta: factor, center, source: 'wheel', event: e })
      wheel.timer = setTimeout(() => {
        const done = wheel
        wheel = undefined
        if (done) handler({ phase: 'end', scale: done.scale, delta: 1, center, source: 'wheel', event: e })
      }, 150)
    }, { passive: !captureWheel, signal: options.signal }),
  ]
  return () => {
    offs.forEach(off => off())
    if (wheel) clearTimeout(wheel.timer)
  }
}

// ── pull to refresh ────────────────────────────────────────────────────────────

export interface PullOptions {
  /** How far to pull in px before releasing refreshes. Default 70. */
  threshold?: number
  /** The pull stops growing here. Default twice the threshold. */
  maxPull?: number
  /** progress goes 0 to 1 while pulling (1 while refreshing), distance is in px. */
  onProgress?: (progress: number, distance: number) => void
  /** Default ['touch', 'pen']. */
  pointerTypes?: readonly PointerKind[]
  signal?: AbortSignal
}

/** For a scroll container: pulling down from the very top and releasing calls handler. If it returns a promise, progress stays at 1 until it settles. */
export function onPullToRefresh(target: GestureTarget, handler: () => void | Promise<unknown>, options: PullOptions = {}): () => void {
  const threshold = options.threshold ?? 70
  const maxPull = options.maxPull ?? threshold * 2
  const types = options.pointerTypes ?? (['touch', 'pen'] as const)
  let pull: { id: number; startY: number; dist: number } | undefined
  const progress = (value: number, dist: number): void => options.onProgress?.(value, dist)
  const atTop = (): boolean => (target.scrollTop ?? 0) <= 0

  const end = (e: PointerEvent): void => {
    if (!pull || e.pointerId !== pull.id) return
    const done = pull.dist >= threshold
    pull = undefined
    if (!done) { progress(0, 0); return }
    progress(1, threshold)
    const settle = (): void => progress(0, 0)
    Promise.resolve(handler()).then(settle, settle)
  }

  const offs = [
    pointer(target, 'pointerdown', e => {
      if (!allowed(e, types) || !atTop()) return
      pull = { id: e.pointerId, startY: e.clientY, dist: 0 }
    }, options.signal),
    pointer(target, 'pointermove', e => {
      if (!pull || e.pointerId !== pull.id) return
      const dy = e.clientY - pull.startY
      if (!atTop() || dy <= 0) {
        if (pull.dist > 0) { pull.dist = 0; progress(0, 0) }
        return
      }
      pull.dist = Math.min(dy, maxPull)
      progress(Math.min(pull.dist / threshold, 1), pull.dist)
    }, options.signal),
    pointer(target, 'pointerup', end, options.signal),
    pointer(target, 'pointercancel', e => { if (pull && e.pointerId === pull.id) { pull = undefined; progress(0, 0) } }, options.signal),
  ]
  return () => offs.forEach(off => off())
}

// ── context action: right click on desktop, long press on a phone ──────────────

export interface ContextEvent {
  x: number
  y: number
  source: 'contextmenu' | 'longpress'
  event: Event
}

export interface ContextOptions {
  /** Long press length for touch, in ms. Default 500. */
  longPressDelay?: number
  haptic?: boolean | number | readonly number[]
  signal?: AbortSignal
}

/** One handler for "open the menu": a right click with a mouse, a long press with a finger. The browser's own menu is suppressed. */
export function onContext(target: GestureTarget, handler: (context: ContextEvent) => void, options: ContextOptions = {}): () => void {
  let lastLongPress = -Infinity
  const offLong = onLongPress(target, press => {
    lastLongPress = Date.now()
    handler({ x: press.x, y: press.y, source: 'longpress', event: press.event })
  }, { delay: options.longPressDelay, pointerTypes: ['touch', 'pen'], haptic: options.haptic, signal: options.signal })
  const offMenu = listen(target, 'contextmenu', (event: Event) => {
    event.preventDefault()
    if (Date.now() - lastLongPress < 1000) return                 // the same gesture, already handled as a long press
    const e = event as MouseEvent
    handler({ x: e.clientX, y: e.clientY, source: 'contextmenu', event })
  }, { signal: options.signal })
  return () => { offLong(); offMenu() }
}
/* @arkzen:pkg:source:ts:gestures:end */

/* ---------- desktop: keyboard shortcuts, clicks outside, files dropped onto the page ---------- */

/* @arkzen:pkg:source:ts:desktop
*/
import { listen } from './listen'

// ── hotkeys ────────────────────────────────────────────────────────────────────

export interface HotkeyOptions {
  /** Where to listen. Default document. */
  target?: EventTarget
  /** Call preventDefault when a shortcut matches (so ctrl+s does not open the save dialog). Default true. */
  preventDefault?: boolean
  /** Do not fire plain shortcuts (no ctrl, alt or meta) while the user types in an input, textarea, select or editable element. Default true. */
  ignoreInputs?: boolean
  /** Longest pause inside a sequence like "g i", in ms. Default 1000. */
  sequenceTimeout?: number
  /** Default 'keydown'. */
  event?: 'keydown' | 'keyup'
  signal?: AbortSignal
}

interface Step {
  key: string
  ctrl: boolean
  shift: boolean
  alt: boolean
  meta: boolean
}

const KEY_ALIASES: Record<string, string> = {
  esc: 'escape', space: ' ', spacebar: ' ', plus: '+', up: 'arrowup', down: 'arrowdown', left: 'arrowleft', right: 'arrowright',
  del: 'delete', return: 'enter', ins: 'insert', pgup: 'pageup', pgdn: 'pagedown',
}

/** macOS and iOS, where "mod" means the Command key instead of Control. */
export function isApplePlatform(): boolean {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined
  return /Mac|iPhone|iPad|iPod/i.test(nav?.platform ?? '') || /Mac OS|iPhone|iPad/i.test(nav?.userAgent ?? '')
}

/**
 * "ctrl+shift+k" is one step; "g i" is a sequence of two. Modifiers: ctrl, shift, alt (option), meta (cmd), and
 * mod (cmd on Apple, ctrl elsewhere). Keys are event.key names in lowercase, with aliases (esc, space, plus, up, down...).
 */
export function parseHotkey(combo: string, apple: boolean = isApplePlatform()): Step[] {
  const steps = combo.trim().split(/\s+/).filter(Boolean).map(part => {
    const step: Step = { key: '', ctrl: false, shift: false, alt: false, meta: false }
    for (const raw of part.split('+')) {
      const token = raw.toLowerCase()
      if (token === 'ctrl' || token === 'control') step.ctrl = true
      else if (token === 'shift') step.shift = true
      else if (token === 'alt' || token === 'option' || token === 'opt') step.alt = true
      else if (token === 'meta' || token === 'cmd' || token === 'command' || token === 'super' || token === 'win') step.meta = true
      else if (token === 'mod') { if (apple) step.meta = true; else step.ctrl = true }
      else if (token === '') throw new Error(`Invalid hotkey "${combo}": use "plus" for the + key`)
      else if (step.key !== '') throw new Error(`Invalid hotkey "${combo}": more than one key in "${part}"`)
      else step.key = KEY_ALIASES[token] ?? token
    }
    if (step.key === '') throw new Error(`Invalid hotkey "${combo}": "${part}" has no key`)
    return step
  })
  if (steps.length === 0) throw new Error('Invalid hotkey: empty')
  return steps
}

// Letters and digits also match by physical key, so shortcuts keep working on other layouts and with alt held on a Mac.
function codeMatches(code: string | undefined, key: string): boolean {
  if (!code || key.length !== 1) return false
  if (/[a-z]/.test(key)) return code === `Key${key.toUpperCase()}`
  if (/[0-9]/.test(key)) return code === `Digit${key}` || code === `Numpad${key}`
  return false
}

function matches(e: KeyboardEvent, step: Step): boolean {
  if (e.ctrlKey !== step.ctrl || e.shiftKey !== step.shift || e.altKey !== step.alt || e.metaKey !== step.meta) return false
  const key = (e.key ?? '').toLowerCase()
  return key === step.key || codeMatches(e.code, step.key)
}

function isEditable(target: EventTarget | null): boolean {
  const el = target as (HTMLElement & { isContentEditable?: boolean }) | null
  if (!el || typeof el.tagName !== 'string') return false
  const tag = el.tagName.toUpperCase()
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true
}

/** Calls handler(event, combo) when a shortcut (or one of several, or a sequence) is pressed. Returns the undo function. */
export function onHotkey(combos: string | readonly string[], handler: (event: KeyboardEvent, combo: string) => void, options: HotkeyOptions = {}): () => void {
  const target = options.target ?? (typeof document !== 'undefined' ? document : undefined)
  if (!target) return () => {}
  const preventDefault = options.preventDefault ?? true
  const ignoreInputs = options.ignoreInputs ?? true
  const timeout = options.sequenceTimeout ?? 1000
  const compiled = (typeof combos === 'string' ? [combos] : [...combos]).map(combo => ({ combo, steps: parseHotkey(combo) }))
  const progress = new Map<string, number>()
  let timer: ReturnType<typeof setTimeout> | undefined

  const off = listen(target, options.event ?? 'keydown', (event: Event) => {
    const e = event as KeyboardEvent
    if (e.isComposing) return
    const typing = ignoreInputs && isEditable(e.target)
    const fits = (step: Step): boolean => !(typing && !step.ctrl && !step.meta && !step.alt) && matches(e, step)
    let advanced = false
    for (const entry of compiled) {
      let index = progress.get(entry.combo) ?? 0
      if (!fits(entry.steps[index] as Step)) {
        progress.delete(entry.combo)
        index = 0
        if (!fits(entry.steps[0] as Step)) continue            // a wrong key restarts the sequence, if it can start it
      }
      if (index + 1 === entry.steps.length) {
        progress.delete(entry.combo)
        if (preventDefault) e.preventDefault()
        handler(e, entry.combo)
      } else {
        progress.set(entry.combo, index + 1)
        advanced = true
      }
    }
    if (timer !== undefined) clearTimeout(timer)
    timer = advanced ? setTimeout(() => progress.clear(), timeout) : undefined
  }, { signal: options.signal })
  return () => {
    off()
    if (timer !== undefined) clearTimeout(timer)
  }
}

// ── clicks outside ─────────────────────────────────────────────────────────────

export interface OutsideClickOptions {
  /** Which events count. Default ['pointerdown']. */
  events?: readonly string[]
  /** Where to listen. Default document. */
  target?: EventTarget
  signal?: AbortSignal
}

type MaybeElements = Element | null | undefined | readonly (Element | null | undefined)[]

/** Calls handler for a press outside the given element(s): close a menu, a popover, a dialog. Returns the undo function. */
export function onOutsideClick(inside: MaybeElements | (() => MaybeElements), handler: (event: Event) => void, options: OutsideClickOptions = {}): () => void {
  const target = options.target ?? (typeof document !== 'undefined' ? document : undefined)
  if (!target) return () => {}
  const resolve = (): Element[] => {
    const value = typeof inside === 'function' ? inside() : inside
    return ([] as unknown[]).concat(value as unknown).filter(Boolean) as Element[]
  }
  const offs = (options.events ?? ['pointerdown']).map(type => listen(target, type, (event: Event) => {
    const path = typeof event.composedPath === 'function' ? event.composedPath() : []
    const from = event.target as Node | null
    const isInside = resolve().some(el => path.includes(el) || (from !== null && typeof el.contains === 'function' && el.contains(from)))
    if (!isInside) handler(event)
  }, { signal: options.signal }))
  return () => offs.forEach(off => off())
}

// ── file drop ──────────────────────────────────────────────────────────────────

export interface FileDropEvent {
  /** Files that passed the accept filter. */
  files: File[]
  /** Files the filter turned away. */
  rejected: File[]
  event: DragEvent
}

export interface FileDropOptions {
  /** MIME types ("image/png", "image/*") and extensions (".csv"). Default: everything. */
  accept?: readonly string[]
  /** Keep only the first accepted file. Default true (multiple files allowed). */
  multiple?: boolean
  /** Called with true when a file is dragged over the target, false when it leaves or is dropped. */
  onDragChange?: (active: boolean) => void
  signal?: AbortSignal
}

/** Does this file match an accept list of MIME types, wildcards and extensions? */
export function acceptsFile(file: { name: string; type: string }, accept: readonly string[]): boolean {
  if (accept.length === 0) return true
  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()
  return accept.some(rule => {
    const r = rule.trim().toLowerCase()
    if (r.startsWith('.')) return name.endsWith(r)
    if (r.endsWith('/*')) return type.startsWith(r.slice(0, -1))
    return type === r
  })
}

const hasFiles = (e: DragEvent): boolean => Array.from(e.dataTransfer?.types ?? []).includes('Files')

/** Make an element a drop zone for files from the desktop. Returns the undo function. */
export function onFileDrop(target: EventTarget, handler: (drop: FileDropEvent) => void, options: FileDropOptions = {}): () => void {
  const accept = options.accept ?? []
  const multiple = options.multiple ?? true
  let depth = 0
  const setActive = (active: boolean): void => options.onDragChange?.(active)

  const offs = [
    listen(target, 'dragenter', (event: Event) => {
      const e = event as DragEvent
      if (!hasFiles(e)) return
      e.preventDefault()
      depth += 1
      if (depth === 1) setActive(true)
    }, { signal: options.signal }),
    listen(target, 'dragover', (event: Event) => {
      const e = event as DragEvent
      if (!hasFiles(e)) return
      e.preventDefault()                                           // without this the browser refuses the drop
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
    }, { signal: options.signal }),
    listen(target, 'dragleave', (event: Event) => {
      if (!hasFiles(event as DragEvent) || depth === 0) return
      depth -= 1
      if (depth === 0) setActive(false)
    }, { signal: options.signal }),
    listen(target, 'drop', (event: Event) => {
      const e = event as DragEvent
      if (!hasFiles(e)) return
      e.preventDefault()
      const wasActive = depth > 0
      depth = 0
      if (wasActive) setActive(false)
      const all = Array.from(e.dataTransfer?.files ?? [])
      const files = all.filter(file => acceptsFile(file, accept))
      const rejected = all.filter(file => !acceptsFile(file, accept))
      const kept = multiple ? files : files.slice(0, 1)
      if (kept.length > 0 || rejected.length > 0) handler({ files: kept, rejected: multiple ? rejected : [...rejected, ...files.slice(1)], event: e })
    }, { signal: options.signal }),
  ]
  return () => offs.forEach(off => off())
}
/* @arkzen:pkg:source:ts:desktop:end */

/* ---------- the public entry: everything above ---------- */

/* @arkzen:pkg:source:ts:index
entry: true
*/
export * from './listen'
export * from './gestures'
export * from './desktop'
/* @arkzen:pkg:source:ts:index:end */

/* ---------- React hooks (import from "@mizumi250/ibento/react") ---------- */

/* @arkzen:pkg:source:ts:react
*/
import { useEffect, useRef, useState } from 'react'
import {
  onContext, onDoubleTap, onLongPress, onPinch, onPullToRefresh, onSwipe,
  type ContextEvent, type ContextOptions, type DoubleTapEvent, type DoubleTapOptions, type LongPressEvent, type LongPressOptions,
  type PinchEvent, type PinchOptions, type PullOptions, type SwipeEvent, type SwipeOptions,
} from './gestures'
import { onFileDrop, onHotkey, onOutsideClick, type FileDropEvent, type FileDropOptions, type HotkeyOptions, type OutsideClickOptions } from './desktop'
import { listen, type ListenOptions } from './listen'

/** What useRef returns, in any React version. */
export type RefLike<T> = { readonly current: T | null }

// The latest value without re-subscribing: handlers change on every render, listeners should not.
function useLatest<T>(value: T): { current: T } {
  const ref = useRef(value)
  ref.current = value
  return ref
}

// A stable key for an options object, so inline `{ threshold: 50 }` does not re-subscribe on every render.
const keyOf = (options: object | undefined): string => JSON.stringify(options ?? {}, (_name, value) => (typeof value === 'function' || (typeof AbortSignal !== 'undefined' && value instanceof AbortSignal) ? undefined : value))

export function useSwipe<T extends HTMLElement>(ref: RefLike<T>, handler: (swipe: SwipeEvent) => void, options?: SwipeOptions): void {
  const latest = useLatest(handler)
  const key = keyOf(options)
  useEffect(() => {
    const el = ref.current
    return el ? onSwipe(el, swipe => latest.current(swipe), options) : undefined
  }, [ref, key])
}

export function useLongPress<T extends HTMLElement>(ref: RefLike<T>, handler: (press: LongPressEvent) => void, options?: LongPressOptions): void {
  const latest = useLatest(handler)
  const key = keyOf(options)
  useEffect(() => {
    const el = ref.current
    return el ? onLongPress(el, press => latest.current(press), options) : undefined
  }, [ref, key])
}

export function useDoubleTap<T extends HTMLElement>(ref: RefLike<T>, handler: (tap: DoubleTapEvent) => void, options?: DoubleTapOptions): void {
  const latest = useLatest(handler)
  const key = keyOf(options)
  useEffect(() => {
    const el = ref.current
    return el ? onDoubleTap(el, tap => latest.current(tap), options) : undefined
  }, [ref, key])
}

export function usePinch<T extends HTMLElement>(ref: RefLike<T>, handler: (pinch: PinchEvent) => void, options?: PinchOptions): void {
  const latest = useLatest(handler)
  const key = keyOf(options)
  useEffect(() => {
    const el = ref.current
    return el ? onPinch(el, pinch => latest.current(pinch), options) : undefined
  }, [ref, key])
}

export function usePullToRefresh<T extends HTMLElement>(ref: RefLike<T>, handler: () => void | Promise<unknown>, options?: PullOptions): void {
  const latest = useLatest(handler)
  const latestOptions = useLatest(options)
  const key = keyOf(options)
  useEffect(() => {
    const el = ref.current
    return el ? onPullToRefresh(el, () => latest.current(), { ...options, onProgress: (progress, distance) => latestOptions.current?.onProgress?.(progress, distance) }) : undefined
  }, [ref, key])
}

export function useContextAction<T extends HTMLElement>(ref: RefLike<T>, handler: (context: ContextEvent) => void, options?: ContextOptions): void {
  const latest = useLatest(handler)
  const key = keyOf(options)
  useEffect(() => {
    const el = ref.current
    return el ? onContext(el, context => latest.current(context), options) : undefined
  }, [ref, key])
}

/** Keyboard shortcuts: useHotkey('mod+k', open), useHotkey(['g i', 'ctrl+/'], handler). */
export function useHotkey(combos: string | readonly string[], handler: (event: KeyboardEvent, combo: string) => void, options?: HotkeyOptions): void {
  const latest = useLatest(handler)
  const key = `${typeof combos === 'string' ? combos : combos.join('|')}${keyOf(options)}`
  useEffect(() => onHotkey(combos, (event, combo) => latest.current(event, combo), options), [key])
}

/** Calls handler for a press outside the element(s) the refs point to. */
export function useOutsideClick(refs: RefLike<Element> | readonly RefLike<Element>[], handler: (event: Event) => void, options?: OutsideClickOptions): void {
  const latest = useLatest(handler)
  const latestRefs = useLatest(refs)
  const key = keyOf(options)
  useEffect(() => onOutsideClick(() => ([] as RefLike<Element>[]).concat(latestRefs.current as RefLike<Element>[]).map(r => r.current), event => latest.current(event), options), [key])
}

/** Makes the element a file drop zone. Returns true while a file is being dragged over it. */
export function useFileDrop<T extends HTMLElement>(ref: RefLike<T>, handler: (drop: FileDropEvent) => void, options?: FileDropOptions): boolean {
  const [dragging, setDragging] = useState(false)
  const latest = useLatest(handler)
  const latestOptions = useLatest(options)
  const key = keyOf(options)
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    return onFileDrop(el, drop => latest.current(drop), {
      ...options,
      onDragChange: active => {
        setDragging(active)
        latestOptions.current?.onDragChange?.(active)
      },
    })
  }, [ref, key])
  return dragging
}

/** addEventListener for a ref, window or document, removed on unmount. The handler can change every render. */
export function useEvent<K extends keyof WindowEventMap>(target: Window | null | undefined, type: K, handler: (event: WindowEventMap[K]) => void, options?: ListenOptions): void
export function useEvent<K extends keyof DocumentEventMap>(target: Document | null | undefined, type: K, handler: (event: DocumentEventMap[K]) => void, options?: ListenOptions): void
export function useEvent<K extends keyof HTMLElementEventMap, T extends HTMLElement>(target: RefLike<T> | T | null | undefined, type: K, handler: (event: HTMLElementEventMap[K]) => void, options?: ListenOptions): void
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useEvent(target: any, type: string, handler: (event: any) => void, options?: ListenOptions): void {
  const latest = useLatest(handler)
  const key = `${type}${keyOf(options)}`
  useEffect(() => {
    const resolved: EventTarget | null | undefined = target && typeof target === 'object' && 'current' in target && typeof target.addEventListener !== 'function' ? target.current : target
    return resolved ? listen(resolved, type, (event: Event) => latest.current(event), options) : undefined
  }, [target, key])
}
/* @arkzen:pkg:source:ts:react:end */

/* ---------- tests: Node's own EventTarget with hand-made pointer events, and React hooks in jsdom ---------- */

/* @arkzen:file:test-helpers
path: src/test-helpers.ts
*/
// Test helpers only. Not shipped (it sits under src/).

/** An element-like EventTarget: style, scrollTop and tagName are all the gestures read. */
export class FakeElement extends EventTarget {
  style: Record<string, string> = {}
  scrollTop = 0
  tagName = 'DIV'
  isContentEditable = false
  contains(): boolean { return false }
}

/** An event with extra properties, standing in for PointerEvent, KeyboardEvent, DragEvent, WheelEvent. */
export function fire(target: EventTarget, type: string, props: Record<string, unknown> = {}, EventClass: typeof Event = Event): Event {
  const event = new EventClass(type, { bubbles: true, cancelable: true })
  for (const [name, value] of Object.entries(props)) Object.defineProperty(event, name, { value, configurable: true })
  target.dispatchEvent(event)
  return event
}

export interface PointerProps { id?: number; x?: number; y?: number; t?: number; kind?: string; button?: number }

export function pointer(target: EventTarget, type: string, p: PointerProps = {}, EventClass: typeof Event = Event): Event {
  return fire(target, type, { pointerId: p.id ?? 1, clientX: p.x ?? 0, clientY: p.y ?? 0, timeStamp: p.t ?? 0, pointerType: p.kind ?? 'touch', button: p.button ?? 0, isPrimary: true }, EventClass)
}

/** Touch down, move and lift: a straight drag from (x1, y1) to (x2, y2) lasting `ms`. */
export function drag(target: EventTarget, x1: number, y1: number, x2: number, y2: number, ms = 100, kind = 'touch', EventClass: typeof Event = Event): void {
  pointer(target, 'pointerdown', { x: x1, y: y1, t: 1000, kind }, EventClass)
  pointer(target, 'pointermove', { x: (x1 + x2) / 2, y: (y1 + y2) / 2, t: 1000 + ms / 2, kind }, EventClass)
  pointer(target, 'pointerup', { x: x2, y: y2, t: 1000 + ms, kind }, EventClass)
}

export function key(target: EventTarget, props: { key: string; code?: string; ctrl?: boolean; shift?: boolean; alt?: boolean; meta?: boolean; target?: unknown }, type = 'keydown', EventClass: typeof Event = Event): Event {
  return fire(target, type, { key: props.key, code: props.code, ctrlKey: !!props.ctrl, shiftKey: !!props.shift, altKey: !!props.alt, metaKey: !!props.meta, isComposing: false, ...(props.target ? { target: props.target } : {}) }, EventClass)
}

export function fileOf(name: string, type = ''): { name: string; type: string; size: number } {
  return { name, type, size: 1 }
}
/* @arkzen:file:test-helpers:end */

/* @arkzen:pkg:test:ts:listen
path: src/listen.test.ts
*/
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { debounce, delegate, haptic, isTouchDevice, listen, supportsHaptics, throttle } from './listen.ts'
import { FakeElement, fire } from './test-helpers.ts'

test('listen: returns an undo function, honours once, and removes the listener', () => {
  const el = new FakeElement()
  let calls = 0
  const off = listen(el, 'ping', () => { calls++ })
  fire(el, 'ping')
  off()
  fire(el, 'ping')
  assert.equal(calls, 1)
  let onceCalls = 0
  listen(el, 'pong', () => { onceCalls++ }, { once: true })
  fire(el, 'pong')
  fire(el, 'pong')
  assert.equal(onceCalls, 1)
})

test('listen: an AbortSignal removes it, and an already aborted signal never adds it', () => {
  const el = new FakeElement()
  const ctl = new AbortController()
  let calls = 0
  listen(el, 'ping', () => { calls++ }, { signal: ctl.signal })
  fire(el, 'ping')
  ctl.abort()
  fire(el, 'ping')
  assert.equal(calls, 1)
  const aborted = new AbortController()
  aborted.abort()
  listen(el, 'ping', () => { calls++ }, { signal: aborted.signal })
  fire(el, 'ping')
  assert.equal(calls, 1)
})

test('listen: scroll, wheel and touch listeners are passive unless told otherwise', () => {
  const seen: Array<boolean | undefined> = []
  const el = new FakeElement()
  const add = el.addEventListener.bind(el)
  el.addEventListener = ((type: string, handler: EventListener, opts?: AddEventListenerOptions) => { seen.push(opts?.passive); add(type, handler, opts) }) as typeof el.addEventListener
  listen(el, 'wheel', () => {})
  listen(el, 'touchstart', () => {})
  listen(el, 'wheel', () => {}, { passive: false })
  listen(el, 'click', () => {})
  assert.deepEqual(seen, [true, true, false, undefined])
})

test('delegate: only events from elements that match the selector reach the handler', () => {
  const root = new FakeElement() as FakeElement & { contains(n: unknown): boolean }
  const button = { closest: (sel: string) => (sel === '.btn' ? button : null) }
  const other = { closest: () => null }
  root.contains = (n: unknown) => n === button
  const matched: unknown[] = []
  delegate(root as never, '.btn', 'click', (_e, match) => { matched.push(match) })
  fire(root, 'click', { target: button })
  fire(root, 'click', { target: other })
  assert.deepEqual(matched, [button])
})

test('debounce: waits for quiet, leading fires first, cancel and flush', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  try {
    const seen: number[] = []
    const d = debounce((n: number) => seen.push(n), 100)
    d(1); d(2); d(3)
    mock.timers.tick(99)
    assert.deepEqual(seen, [])
    mock.timers.tick(1)
    assert.deepEqual(seen, [3])
    const lead: number[] = []
    const l = debounce((n: number) => lead.push(n), 100, { leading: true })
    l(1); l(2)
    assert.deepEqual(lead, [1])
    mock.timers.tick(100)
    assert.deepEqual(lead, [1, 2])
    const c: number[] = []
    const cancelled = debounce((n: number) => c.push(n), 100)
    cancelled(1); cancelled.cancel(); mock.timers.tick(200)
    assert.deepEqual(c, [])
    cancelled(2); cancelled.flush()
    assert.deepEqual(c, [2])
  } finally { mock.timers.reset() }
})

test('throttle: first call now, the last call after the wait', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  try {
    const seen: number[] = []
    const t = throttle((n: number) => seen.push(n), 100)
    t(1); t(2); t(3)
    assert.deepEqual(seen, [1])
    mock.timers.tick(100)
    assert.deepEqual(seen, [1, 3])
    mock.timers.tick(100)
    t(4)
    assert.deepEqual(seen, [1, 3, 4])
    const noLead: number[] = []
    const n = throttle((v: number) => noLead.push(v), 100, { leading: false })
    n(1)
    assert.deepEqual(noLead, [])
    mock.timers.tick(100)
    assert.deepEqual(noLead, [1])
  } finally { mock.timers.reset() }
})

test('haptic and the device checks degrade quietly without a vibration motor', () => {
  assert.equal(supportsHaptics(), false)
  assert.equal(haptic(), false)
  assert.equal(isTouchDevice(), false)
  const calls: unknown[] = []
  Object.defineProperty(globalThis, 'navigator', { value: { vibrate: (p: unknown) => { calls.push(p); return true }, maxTouchPoints: 5 }, configurable: true })
  try {
    assert.equal(supportsHaptics(), true)
    assert.equal(haptic([10, 20]), true)
    assert.deepEqual(calls, [[10, 20]])
    assert.equal(isTouchDevice(), true)
  } finally { Reflect.deleteProperty(globalThis, 'navigator') }
})
/* @arkzen:pkg:test:ts:listen:end */

/* @arkzen:pkg:test:ts:gestures
path: src/gestures.test.ts
*/
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { onContext, onDoubleTap, onLongPress, onPinch, onPullToRefresh, onSwipe, type SwipeEvent } from './gestures.ts'
import { FakeElement, drag, fire, pointer } from './test-helpers.ts'

const el = (): FakeElement => new FakeElement()

test('swipe: four directions with distance, velocity and pointer type', () => {
  const target = el()
  const seen: SwipeEvent[] = []
  onSwipe(target as never, s => seen.push(s))
  drag(target, 200, 200, 100, 205)
  drag(target, 100, 200, 200, 195)
  drag(target, 200, 300, 205, 200)
  drag(target, 200, 200, 195, 300)
  assert.deepEqual(seen.map(s => s.direction), ['left', 'right', 'up', 'down'])
  assert.equal(seen[0]?.distance, 100)
  assert.equal(seen[0]?.pointerType, 'touch')
  assert.ok((seen[0]?.velocity ?? 0) > 0.9)
})

test('swipe: too short, too slow, too diagonal and a second finger are not swipes', () => {
  const target = el()
  let calls = 0
  onSwipe(target as never, () => { calls++ })
  drag(target, 100, 100, 120, 100)                       // 20 px
  drag(target, 100, 100, 250, 100, 2000)                 // 2 s
  drag(target, 100, 100, 200, 190)                       // diagonal
  pointer(target, 'pointerdown', { id: 1, x: 100, y: 100, t: 1000 })
  pointer(target, 'pointerdown', { id: 2, x: 120, y: 100, t: 1010 })
  pointer(target, 'pointerup', { id: 1, x: 250, y: 100, t: 1100 })
  assert.equal(calls, 0)
  drag(target, 100, 100, 250, 100)                       // control: a plain swipe still works
  assert.equal(calls, 1)
})

test('swipe: directions filter, pointer types, touch-action lock and restore, cleanup', () => {
  const target = el()
  target.style.touchAction = 'auto'
  const seen: string[] = []
  const off = onSwipe(target as never, s => seen.push(s.direction), { directions: ['left', 'right'], pointerTypes: ['touch'] })
  assert.equal(target.style.touchAction, 'pan-y')
  drag(target, 100, 100, 100, 250)                       // down: filtered out
  drag(target, 100, 100, 250, 100, 100, 'mouse')         // mouse: not allowed
  drag(target, 100, 100, 250, 100)
  assert.deepEqual(seen, ['right'])
  off()
  assert.equal(target.style.touchAction, 'auto')
  drag(target, 100, 100, 250, 100)
  assert.deepEqual(seen, ['right'])
})

test('swipe: a mouse drag works by default, only with the primary button', () => {
  const target = el()
  const seen: string[] = []
  onSwipe(target as never, s => seen.push(s.pointerType))
  drag(target, 100, 100, 250, 100, 100, 'mouse')
  pointer(target, 'pointerdown', { x: 100, y: 100, t: 1000, kind: 'mouse', button: 2 })
  pointer(target, 'pointerup', { x: 250, y: 100, t: 1100, kind: 'mouse', button: 2 })
  assert.deepEqual(seen, ['mouse'])
})

test('long press: fires after the delay, with haptics, and the release click is swallowed', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  Object.defineProperty(globalThis, 'navigator', { value: { vibrate: (p: unknown) => { buzz.push(p); return true } }, configurable: true })
  const buzz: unknown[] = []
  try {
    const target = el()
    const seen: Array<{ x: number; y: number }> = []
    onLongPress(target as never, p => seen.push({ x: p.x, y: p.y }), { haptic: true })
    pointer(target, 'pointerdown', { x: 30, y: 40 })
    mock.timers.tick(499)
    assert.equal(seen.length, 0)
    mock.timers.tick(1)
    assert.deepEqual(seen, [{ x: 30, y: 40 }])
    assert.deepEqual(buzz, [15])
    pointer(target, 'pointerup', { x: 30, y: 40 })
    let clicks = 0
    target.addEventListener('click', () => { clicks++ })
    fire(target, 'click')                                // swallowed in the capture phase by the first listener
    assert.equal(clicks, 0)
    fire(target, 'click')
    assert.equal(clicks, 1)
  } finally { mock.timers.reset(); Reflect.deleteProperty(globalThis, 'navigator') }
})

test('long press: moving too far, or lifting early, cancels it; a custom delay is honoured', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  try {
    const target = el()
    let calls = 0
    onLongPress(target as never, () => { calls++ }, { delay: 300, moveTolerance: 10 })
    pointer(target, 'pointerdown', { x: 0, y: 0 })
    pointer(target, 'pointermove', { x: 30, y: 0 })
    mock.timers.tick(400)
    assert.equal(calls, 0)
    pointer(target, 'pointerup', { x: 30, y: 0 })
    pointer(target, 'pointerdown', { x: 0, y: 0 })
    mock.timers.tick(200)
    pointer(target, 'pointerup', { x: 0, y: 0 })
    mock.timers.tick(400)
    assert.equal(calls, 0)
    pointer(target, 'pointerdown', { x: 0, y: 0 })
    pointer(target, 'pointermove', { x: 5, y: 5 })
    mock.timers.tick(300)
    assert.equal(calls, 1)
  } finally { mock.timers.reset() }
})

test('long press: the browser menu is held back during a touch press', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  try {
    const target = el()
    onLongPress(target as never, () => {})
    pointer(target, 'pointerdown', { kind: 'touch' })
    assert.equal(fire(target, 'contextmenu').defaultPrevented, true)
    pointer(target, 'pointerup', { kind: 'touch' })
    assert.equal(fire(target, 'contextmenu').defaultPrevented, false)
  } finally { mock.timers.reset() }
})

test('double tap: two quick taps in one place fire once; slow, far or dragged taps do not', () => {
  const target = el()
  let calls = 0
  onDoubleTap(target as never, () => { calls++ })
  const tap = (x: number, t: number, hold = 50): void => { pointer(target, 'pointerdown', { x, y: 0, t }); pointer(target, 'pointerup', { x, y: 0, t: t + hold }) }
  tap(100, 1000); tap(105, 1200)
  assert.equal(calls, 1)
  tap(100, 2000); tap(105, 2600)                        // too slow
  tap(100, 3000); tap(300, 3150)                        // too far
  tap(100, 4000, 400); tap(100, 4500)                   // first tap held too long
  assert.equal(calls, 1)
  tap(100, 5000); tap(100, 5100); tap(100, 5200)        // the third tap starts over
  assert.equal(calls, 2)
})

test('pinch: pointer distance becomes scale, with start, change and end phases', () => {
  const target = el()
  const seen: Array<{ phase: string; scale: number; delta: number }> = []
  onPinch(target as never, p => seen.push({ phase: p.phase, scale: Number(p.scale.toFixed(2)), delta: Number(p.delta.toFixed(2)) }))
  pointer(target, 'pointerdown', { id: 1, x: 100, y: 100 })
  pointer(target, 'pointerdown', { id: 2, x: 200, y: 100 })
  pointer(target, 'pointermove', { id: 2, x: 300, y: 100 })     // 100 -> 200 px apart
  pointer(target, 'pointermove', { id: 2, x: 400, y: 100 })     // 300 px apart
  pointer(target, 'pointerup', { id: 2, x: 400, y: 100 })
  assert.deepEqual(seen, [
    { phase: 'start', scale: 1, delta: 1 },
    { phase: 'change', scale: 2, delta: 2 },
    { phase: 'change', scale: 3, delta: 1.5 },
    { phase: 'end', scale: 3, delta: 1 },
  ])
})

test('pinch: ctrl + wheel is a pinch on desktop and keeps the page from zooming', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  try {
    const target = el()
    const seen: string[] = []
    let last = 1
    onPinch(target as never, p => { seen.push(`${p.source}:${p.phase}`); last = p.scale })
    assert.equal(fire(target, 'wheel', { ctrlKey: false, deltaY: -50 }).defaultPrevented, false)
    const zoom = fire(target, 'wheel', { ctrlKey: true, deltaY: -100, clientX: 10, clientY: 10 })
    assert.equal(zoom.defaultPrevented, true)
    fire(target, 'wheel', { ctrlKey: true, deltaY: -100, clientX: 10, clientY: 10 })
    assert.ok(last > 7 && last < 7.5, `scale ${last}`)    // exp(1) twice
    mock.timers.tick(150)
    assert.deepEqual(seen, ['wheel:start', 'wheel:change', 'wheel:change', 'wheel:end'])
  } finally { mock.timers.reset() }
})

test('pull to refresh: progress while pulling from the top, refresh on release, progress held until the promise settles', async () => {
  const target = el()
  const progress: number[] = []
  let refreshed = 0
  let resolve: () => void = () => {}
  onPullToRefresh(target as never, () => { refreshed++; return new Promise<void>(r => { resolve = r }) }, { threshold: 70, onProgress: p => progress.push(Number(p.toFixed(2))) })
  pointer(target, 'pointerdown', { y: 100 })
  pointer(target, 'pointermove', { y: 135 })
  pointer(target, 'pointermove', { y: 190 })
  pointer(target, 'pointerup', { y: 190 })
  assert.equal(refreshed, 1)
  assert.deepEqual(progress, [0.5, 1, 1])
  resolve()
  await new Promise(r => setTimeout(r, 0))
  assert.deepEqual(progress, [0.5, 1, 1, 0])
})

test('pull to refresh: a short pull, a pull that starts mid-scroll, and an upward move do not refresh', () => {
  const target = el()
  let refreshed = 0
  onPullToRefresh(target as never, () => { refreshed++ }, { threshold: 70 })
  pointer(target, 'pointerdown', { y: 100 }); pointer(target, 'pointermove', { y: 130 }); pointer(target, 'pointerup', { y: 130 })
  target.scrollTop = 40
  pointer(target, 'pointerdown', { y: 100 }); pointer(target, 'pointermove', { y: 250 }); pointer(target, 'pointerup', { y: 250 })
  target.scrollTop = 0
  pointer(target, 'pointerdown', { y: 100 }); pointer(target, 'pointermove', { y: 60 }); pointer(target, 'pointerup', { y: 60 })
  assert.equal(refreshed, 0)
})

test('context action: right click on desktop and long press on touch are one handler, not two', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  try {
    const target = el()
    const seen: string[] = []
    onContext(target as never, c => seen.push(c.source))
    assert.equal(fire(target, 'contextmenu', { clientX: 5, clientY: 6 }).defaultPrevented, true)
    pointer(target, 'pointerdown', { x: 1, y: 1, kind: 'touch' })
    mock.timers.tick(500)
    fire(target, 'contextmenu', { clientX: 1, clientY: 1 })     // the browser's follow-up for the same press
    pointer(target, 'pointerup', { x: 1, y: 1, kind: 'touch' })
    assert.deepEqual(seen, ['contextmenu', 'longpress'])
  } finally { mock.timers.reset() }
})
/* @arkzen:pkg:test:ts:gestures:end */

/* @arkzen:pkg:test:ts:desktop
path: src/desktop.test.ts
*/
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { acceptsFile, onFileDrop, onHotkey, onOutsideClick, parseHotkey } from './desktop.ts'
import { FakeElement, fileOf, fire, key } from './test-helpers.ts'

test('parseHotkey: modifiers, aliases, mod on each platform, and clear errors', () => {
  assert.deepEqual(parseHotkey('ctrl+shift+K', false), [{ key: 'k', ctrl: true, shift: true, alt: false, meta: false }])
  assert.deepEqual(parseHotkey('mod+s', true), [{ key: 's', ctrl: false, shift: false, alt: false, meta: true }])
  assert.deepEqual(parseHotkey('mod+s', false), [{ key: 's', ctrl: true, shift: false, alt: false, meta: false }])
  assert.deepEqual(parseHotkey('esc').map(s => s.key), ['escape'])
  assert.deepEqual(parseHotkey('g i').map(s => s.key), ['g', 'i'])
  assert.deepEqual(parseHotkey('ctrl+plus').map(s => s.key), ['+'])
  assert.throws(() => parseHotkey('ctrl+'), /use "plus"/)
  assert.throws(() => parseHotkey('ctrl+a+b'), /more than one key/)
  assert.throws(() => parseHotkey('ctrl'), /has no key/)
  assert.throws(() => parseHotkey('   '), /empty/)
})

test('hotkey: matches exact modifiers, prevents default, passes the combo, and undoes', () => {
  const target = new FakeElement()
  const seen: string[] = []
  const off = onHotkey(['ctrl+k', 'shift+/'], (_e, combo) => seen.push(combo), { target })
  assert.equal(key(target, { key: 'k', ctrl: true }).defaultPrevented, true)
  key(target, { key: 'k', ctrl: true, shift: true })       // extra modifier: no match
  key(target, { key: 'k' })                                // missing modifier: no match
  key(target, { key: '?', code: 'Slash', shift: true })    // "/" with shift reports "?": not shift+/ by key
  key(target, { key: '/', shift: true })
  assert.deepEqual(seen, ['ctrl+k', 'shift+/'])
  off()
  key(target, { key: 'k', ctrl: true })
  assert.equal(seen.length, 2)
})

test('hotkey: letters match by physical key, so a layout change or alt on a Mac still works', () => {
  const target = new FakeElement()
  let calls = 0
  onHotkey('alt+s', () => { calls++ }, { target })
  key(target, { key: 'ß', code: 'KeyS', alt: true })
  assert.equal(calls, 1)
})

test('hotkey: plain shortcuts are ignored while typing, shortcuts with ctrl are not', () => {
  const target = new FakeElement()
  const typing = { tagName: 'INPUT' }
  const seen: string[] = []
  onHotkey(['g', 'ctrl+k'], (_e, combo) => seen.push(combo), { target })
  key(target, { key: 'g', target: typing })
  key(target, { key: 'k', ctrl: true, target: typing })
  key(target, { key: 'g' })
  assert.deepEqual(seen, ['ctrl+k', 'g'])
  const loose: string[] = []
  onHotkey('h', (_e, c) => loose.push(c), { target, ignoreInputs: false })
  key(target, { key: 'h', target: typing })
  assert.deepEqual(loose, ['h'])
})

test('hotkey: sequences like "g i", a wrong key restarts, and a pause resets', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  try {
    const target = new FakeElement()
    let calls = 0
    onHotkey('g i', () => { calls++ }, { target, sequenceTimeout: 500 })
    key(target, { key: 'g' }); key(target, { key: 'i' })
    assert.equal(calls, 1)
    key(target, { key: 'g' }); key(target, { key: 'x' }); key(target, { key: 'i' })
    assert.equal(calls, 1)
    key(target, { key: 'g' }); key(target, { key: 'g' }); key(target, { key: 'i' })      // a wrong key that restarts the sequence
    assert.equal(calls, 2)
    key(target, { key: 'g' }); mock.timers.tick(600); key(target, { key: 'i' })
    assert.equal(calls, 2)
  } finally { mock.timers.reset() }
})

test('hotkey: keyup, composition, and a missing document', () => {
  const target = new FakeElement()
  const seen: string[] = []
  onHotkey('a', (_e, c) => seen.push(c), { target, event: 'keyup' })
  key(target, { key: 'a' })
  key(target, { key: 'a' }, 'keyup')
  assert.deepEqual(seen, ['a'])
  const composing = new FakeElement()
  onHotkey('a', () => seen.push('composing'), { target: composing })
  fire(composing, 'keydown', { key: 'a', isComposing: true, ctrlKey: false, shiftKey: false, altKey: false, metaKey: false })
  assert.deepEqual(seen, ['a'])
  assert.equal(typeof onHotkey('a', () => {}), 'function')       // no document here: a harmless undo function
})

test('outside click: presses inside are ignored, outside ones are reported, refs resolve lazily', () => {
  const doc = new FakeElement()
  const inside = { contains: (n: unknown) => n === child || n === inside }
  const child = {}
  const stranger = {}
  const seen: unknown[] = []
  const off = onOutsideClick(() => [inside as never, null], e => seen.push(e.target), { target: doc })
  fire(doc, 'pointerdown', { target: child })
  fire(doc, 'pointerdown', { target: stranger })
  assert.deepEqual(seen, [stranger])
  off()
  fire(doc, 'pointerdown', { target: stranger })
  assert.equal(seen.length, 1)
  const more: unknown[] = []
  onOutsideClick(inside as never, e => more.push(e.type), { target: doc, events: ['pointerdown', 'focusin'] })
  fire(doc, 'focusin', { target: stranger })
  assert.deepEqual(more, ['focusin'])
})

test('acceptsFile: mime types, wildcards and extensions, case-insensitive', () => {
  assert.equal(acceptsFile(fileOf('a.png', 'image/png'), ['image/*']), true)
  assert.equal(acceptsFile(fileOf('a.png', 'image/png'), ['image/png']), true)
  assert.equal(acceptsFile(fileOf('a.PNG', ''), ['.png']), true)
  assert.equal(acceptsFile(fileOf('a.txt', 'text/plain'), ['image/*', '.png']), false)
  assert.equal(acceptsFile(fileOf('a.txt', 'text/plain'), []), true)
})

const dragEvent = (files: Array<{ name: string; type: string }>): Record<string, unknown> => ({ dataTransfer: { types: ['Files'], files, dropEffect: 'none' } })

test('file drop: drag state, accepted and rejected files, one drop handler call', () => {
  const zone = new FakeElement()
  const states: boolean[] = []
  const drops: Array<{ files: string[]; rejected: string[] }> = []
  onFileDrop(zone, d => drops.push({ files: d.files.map(f => f.name), rejected: d.rejected.map(f => f.name) }), { accept: ['image/*', '.csv'], onDragChange: a => states.push(a) })
  assert.equal(fire(zone, 'dragenter', dragEvent([])).defaultPrevented, true)
  fire(zone, 'dragenter', dragEvent([]))                     // entering a child: still one "active"
  const over = fire(zone, 'dragover', dragEvent([]))
  assert.equal(over.defaultPrevented, true)
  fire(zone, 'dragleave', dragEvent([]))
  fire(zone, 'dragleave', dragEvent([]))
  fire(zone, 'dragenter', dragEvent([]))
  fire(zone, 'drop', dragEvent([{ name: 'a.png', type: 'image/png' }, { name: 'b.exe', type: '' }, { name: 'c.csv', type: '' }]))
  assert.deepEqual(states, [true, false, true, false])
  assert.deepEqual(drops, [{ files: ['a.png', 'c.csv'], rejected: ['b.exe'] }])
})

test('file drop: ignores drags that carry no files, and multiple: false keeps the first', () => {
  const zone = new FakeElement()
  const drops: string[][] = []
  onFileDrop(zone, d => drops.push(d.files.map(f => f.name)), { multiple: false })
  assert.equal(fire(zone, 'dragenter', { dataTransfer: { types: ['text/plain'], files: [] } }).defaultPrevented, false)
  assert.equal(fire(zone, 'drop', { dataTransfer: { types: ['text/plain'], files: [] } }).defaultPrevented, false)
  fire(zone, 'drop', dragEvent([{ name: 'a.txt', type: '' }, { name: 'b.txt', type: '' }]))
  assert.deepEqual(drops, [['a.txt']])
})
/* @arkzen:pkg:test:ts:desktop:end */

/* @arkzen:pkg:test:ts:react
path: src/react.test.ts
*/
import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { drag, fire, key, pointer } from './test-helpers.ts'

// A real DOM and a real React: the hooks run inside jsdom and are driven with events.
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'http://localhost/' })
const host = globalThis as Record<string, unknown>
for (const name of ['window', 'document', 'HTMLElement', 'Element', 'Node', 'MutationObserver']) host[name] = (dom.window as unknown as Record<string, unknown>)[name]
host.IS_REACT_ACT_ENVIRONMENT = true
const JsdomEvent = dom.window.Event as unknown as typeof Event

const React = await import('react')
const { createRoot } = await import('react-dom/client')
const { useSwipe, useHotkey, useFileDrop, useOutsideClick, useEvent, useDoubleTap } = await import('./react.ts')
const h = React.createElement

async function mount(element: React.ReactElement): Promise<{ unmount: () => Promise<void>; rerender: (next: React.ReactElement) => Promise<void> }> {
  const root = createRoot(dom.window.document.getElementById('root') as HTMLElement)
  await React.act(async () => { root.render(element) })
  return {
    unmount: async () => { await React.act(async () => { root.unmount() }) },
    rerender: async next => { await React.act(async () => { root.render(next) }) },
  }
}
const byId = (id: string): HTMLElement => dom.window.document.getElementById(id) as HTMLElement

test('useSwipe: reports a swipe, uses the latest handler without re-subscribing, and cleans up on unmount', async () => {
  const log: string[] = []
  function Box(props: { tag: string }) {
    const ref = React.useRef<HTMLDivElement>(null)
    useSwipe(ref, s => log.push(`${props.tag}:${s.direction}`), { threshold: 30 })
    return h('div', { id: 'box', ref })
  }
  const view = await mount(h(Box, { tag: 'one' }))
  drag(byId('box'), 100, 100, 220, 100, 100, 'touch', JsdomEvent)
  await view.rerender(h(Box, { tag: 'two' }))
  drag(byId('box'), 220, 100, 100, 100, 100, 'touch', JsdomEvent)
  await view.unmount()
  assert.deepEqual(log, ['one:right', 'two:left'])
})

test('useHotkey: fires a shortcut on the document and stops after unmount', async () => {
  const log: string[] = []
  function App() {
    useHotkey(['ctrl+k', 'g i'], (_e, combo) => log.push(combo))
    return h('div', { id: 'app' })
  }
  const view = await mount(h(App))
  const doc = dom.window.document
  key(doc, { key: 'k', ctrl: true }, 'keydown', dom.window.KeyboardEvent as unknown as typeof Event)
  key(doc, { key: 'g' }, 'keydown', JsdomEvent)
  key(doc, { key: 'i' }, 'keydown', JsdomEvent)
  await view.unmount()
  key(doc, { key: 'k', ctrl: true }, 'keydown', JsdomEvent)
  assert.deepEqual(log, ['ctrl+k', 'g i'])
})

test('useFileDrop: returns true while a file hovers, then false after the drop', async () => {
  const dropped: string[] = []
  function Zone() {
    const ref = React.useRef<HTMLDivElement>(null)
    const over = useFileDrop(ref, d => dropped.push(...d.files.map(f => f.name)), { accept: ['.txt'] })
    return h('div', { id: 'zone', ref }, over ? 'dragging' : 'idle')
  }
  const view = await mount(h(Zone))
  const files = { types: ['Files'], files: [{ name: 'a.txt', type: 'text/plain' }], dropEffect: 'none' }
  assert.equal(byId('zone').textContent, 'idle')
  await React.act(async () => { fire(byId('zone'), 'dragenter', { dataTransfer: files }, JsdomEvent) })
  assert.equal(byId('zone').textContent, 'dragging')
  await React.act(async () => { fire(byId('zone'), 'drop', { dataTransfer: files }, JsdomEvent) })
  assert.equal(byId('zone').textContent, 'idle')
  await view.unmount()
  assert.deepEqual(dropped, ['a.txt'])
})

test('useOutsideClick and useEvent and useDoubleTap work through refs', async () => {
  const log: string[] = []
  function App() {
    const panel = React.useRef<HTMLDivElement>(null)
    useOutsideClick(panel, () => log.push('outside'))
    useEvent(panel, 'click', () => log.push('click'))
    useDoubleTap(panel, () => log.push('double'))
    return h('div', null, h('div', { id: 'panel', ref: panel }), h('div', { id: 'elsewhere' }))
  }
  const view = await mount(h(App))
  fire(byId('panel'), 'pointerdown', {}, JsdomEvent)
  fire(byId('elsewhere'), 'pointerdown', {}, JsdomEvent)
  fire(byId('panel'), 'click', {}, JsdomEvent)
  pointer(byId('panel'), 'pointerdown', { x: 5, y: 5, t: 1000 }, JsdomEvent)
  pointer(byId('panel'), 'pointerup', { x: 5, y: 5, t: 1050 }, JsdomEvent)
  pointer(byId('panel'), 'pointerdown', { x: 6, y: 5, t: 1150 }, JsdomEvent)
  pointer(byId('panel'), 'pointerup', { x: 6, y: 5, t: 1200 }, JsdomEvent)
  await view.unmount()
  assert.deepEqual(log, ['outside', 'click', 'double'])
})
/* @arkzen:pkg:test:ts:react:end */

/* ---------- demo page: try every behavior in a browser (not published) ---------- */

/* @arkzen:file:demo
path: demo/index.html
ship: false
*/
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>ibento demo</title>
<style>
  :root { color-scheme: light dark; --line: #8884; --accent: #4f46e5; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 16px/1.4 system-ui, sans-serif; padding: 16px; max-width: 760px; margin-inline: auto; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  p.sub { margin: 0 0 16px; opacity: .7; }
  section { border: 1px solid var(--line); border-radius: 14px; padding: 14px; margin-bottom: 14px; }
  h2 { font-size: 15px; margin: 0 0 8px; }
  .pad { height: 110px; border-radius: 12px; border: 2px dashed var(--accent); display: grid; place-items: center; text-align: center; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; transition: transform .2s; }
  button { font: inherit; padding: 12px 16px; border-radius: 12px; border: 0; background: var(--accent); color: #fff; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  #pinch { touch-action: none; overflow: hidden; height: 150px; }
  #pinch-box { width: 90px; height: 90px; border-radius: 16px; background: var(--accent); transform-origin: center; }
  #pull { height: 150px; overflow-y: auto; border: 1px solid var(--line); border-radius: 12px; position: relative; overscroll-behavior: contain; }
  #pull-bar { height: 4px; width: 0; background: var(--accent); position: sticky; top: 0; }
  #pull li { padding: 10px 12px; border-bottom: 1px solid var(--line); list-style: none; }
  #pull ul { margin: 0; padding: 0; }
  #drop { min-height: 90px; display: grid; place-items: center; border: 2px dashed var(--line); border-radius: 12px; text-align: center; padding: 8px; }
  #drop.over { border-color: var(--accent); background: #4f46e522; }
  #menu { position: fixed; display: none; background: Canvas; color: CanvasText; border: 1px solid var(--line); border-radius: 10px; box-shadow: 0 6px 24px #0004; padding: 6px; z-index: 10; }
  #menu div { padding: 8px 14px; border-radius: 6px; }
  #palette { display: none; position: fixed; inset: 20% 10% auto; background: Canvas; color: CanvasText; border: 1px solid var(--line); border-radius: 14px; padding: 18px; box-shadow: 0 10px 40px #0005; z-index: 10; text-align: center; }
  #log { font: 13px/1.5 ui-monospace, monospace; white-space: pre-wrap; max-height: 170px; overflow: auto; margin: 0; }
  kbd { border: 1px solid var(--line); border-radius: 5px; padding: 1px 6px; font-size: 13px; }
</style>
</head>
<body>
<h1>ibento イベント</h1>
<p class="sub">Touch it on a phone, or use a mouse and keyboard on a desktop. Every action is logged at the bottom.</p>

<section><h2>Swipe (any direction)</h2><div class="pad" id="swipe">swipe me</div></section>
<section><h2>Long press (hold half a second; vibrates where the browser allows)</h2><button id="long">hold me</button> <span id="long-out"></span></section>
<section><h2>Double tap</h2><div class="pad" id="double">double tap me</div></section>
<section><h2>Pinch (two fingers, or ctrl + mouse wheel / trackpad pinch)</h2><div class="pad" id="pinch"><div id="pinch-box"></div></div></section>
<section><h2>Pull to refresh (touch: pull the list down from the top)</h2>
  <div id="pull"><div id="pull-bar"></div><ul id="pull-list"></ul></div></section>
<section><h2>Context action (right click, or long press on a phone)</h2><div class="pad" id="ctx">right click / long press</div></section>
<section><h2>Hotkeys</h2><p><kbd>mod</kbd>+<kbd>k</kbd> palette, <kbd>g</kbd> then <kbd>h</kbd> "go home", <kbd>shift</kbd>+<kbd>/</kbd> help. Type in the box: plain shortcuts pause.</p>
  <input id="typing" placeholder="type here, press g h"></section>
<section><h2>File drop (images and .csv)</h2><div id="drop">drop files here</div></section>
<section><h2>Log</h2><pre id="log"></pre></section>

<div id="menu"><div>Open</div><div>Rename</div><div>Delete</div></div>
<div id="palette">Command palette (press <kbd>esc</kbd> or click outside)</div>

<script type="module">
  import * as ibento from '../dist/index.mjs'
  const { onSwipe, onLongPress, onDoubleTap, onPinch, onPullToRefresh, onContext, onHotkey, onOutsideClick, onFileDrop, haptic, supportsHaptics } = ibento
  const $ = id => document.getElementById(id)
  const log = text => { const l = $('log'); l.textContent = `${new Date().toLocaleTimeString()}  ${text}\n${l.textContent}`.split('\n').slice(0, 40).join('\n') }
  log(`ibento loaded. touch: ${ibento.isTouchDevice()}, vibration: ${supportsHaptics()}`)

  onSwipe($('swipe'), s => {
    log(`swipe ${s.direction} ${Math.round(s.distance)}px at ${s.velocity.toFixed(2)} px/ms (${s.pointerType})`)
    const move = { left: '-30px,0', right: '30px,0', up: '0,-20px', down: '0,20px' }[s.direction]
    $('swipe').style.transform = `translate(${move})`
    setTimeout(() => { $('swipe').style.transform = '' }, 200)
  })

  let holds = 0
  onLongPress($('long'), p => { holds += 1; $('long-out').textContent = `held ${holds}x`; log(`long press at ${Math.round(p.x)},${Math.round(p.y)} (${p.pointerType})`) }, { haptic: true })

  let liked = false
  onDoubleTap($('double'), t => { liked = !liked; $('double').textContent = liked ? '♥ liked' : 'double tap me'; log(`double tap at ${Math.round(t.x)},${Math.round(t.y)}`) })

  let zoom = 1
  onPinch($('pinch'), p => {
    zoom = Math.min(Math.max(zoom * p.delta, 0.5), 3)
    $('pinch-box').style.transform = `scale(${zoom})`
    if (p.phase !== 'change') log(`pinch ${p.phase} via ${p.source}, zoom ${zoom.toFixed(2)}`)
  })

  let rows = 0
  const addRows = n => { for (let i = 0; i < n; i++) { const li = document.createElement('li'); li.textContent = `item ${++rows}`; $('pull-list').prepend(li) } }
  addRows(8)
  onPullToRefresh($('pull'), () => new Promise(resolve => setTimeout(() => { addRows(2); log('refreshed'); resolve() }, 700)), {
    onProgress: progress => { $('pull-bar').style.width = `${progress * 100}%` },
  })

  const menu = $('menu')
  onContext($('ctx'), c => {
    menu.style.display = 'block'
    menu.style.left = `${Math.min(c.x, innerWidth - 150)}px`
    menu.style.top = `${Math.min(c.y, innerHeight - 140)}px`
    log(`context menu via ${c.source}`)
  }, { haptic: true })
  onOutsideClick(menu, () => { menu.style.display = 'none' })

  const palette = $('palette')
  onHotkey('mod+k', () => { palette.style.display = palette.style.display === 'block' ? 'none' : 'block'; log('hotkey mod+k') })
  onHotkey('escape', () => { palette.style.display = 'none'; menu.style.display = 'none' }, { preventDefault: false })
  onHotkey('g h', () => log('hotkey sequence: g then h (go home)'))
  onHotkey('shift+/', () => log('hotkey: help'))
  onOutsideClick(palette, () => { palette.style.display = 'none' })

  onFileDrop($('drop'), d => {
    $('drop').textContent = d.files.length ? d.files.map(f => `${f.name} (${f.size} B)`).join(', ') : 'nothing accepted'
    log(`dropped ${d.files.length} file(s), rejected ${d.rejected.length}`)
  }, { accept: ['image/*', '.csv'], onDragChange: active => $('drop').classList.toggle('over', active) })
</script>
</body>
</html>
/* @arkzen:file:demo:end */

/* @arkzen:file:changelog
path: CHANGELOG.md
*/
# Changelog

## 0.1.0

First release.

- Gestures on Pointer Events: `onSwipe`, `onLongPress`, `onDoubleTap`, `onPinch` (two fingers or ctrl + wheel), `onPullToRefresh`, `onContext` (right click or long press).
- Desktop: `onHotkey` (combos and sequences), `onOutsideClick`, `onFileDrop`.
- Utilities: `listen`, `delegate`, `debounce`, `throttle`, `haptic`, `supportsHaptics`, `isTouchDevice`.
- React hooks in `@mizumi250/ibento/react`.
/* @arkzen:file:changelog:end */

/* @arkzen:pkg:readme
*/
# ibento イベント

Mobile and desktop behaviors for the web: swipe, long press, double tap, pinch, pull to refresh, right click or long press, keyboard shortcuts, file drop, haptics. Plain DOM events underneath, no dependencies, with React hooks on top.

```sh
npm install @mizumi250/ibento
```

## Quick look

```ts
import { onSwipe, onLongPress, onHotkey, onFileDrop } from '@mizumi250/ibento'

const stop = onSwipe(card, s => console.log(s.direction, s.velocity))   // returns an undo function
onLongPress(button, () => openMenu(), { haptic: true })
onHotkey('mod+k', () => openPalette())                                  // mod = Cmd on a Mac, Ctrl elsewhere
onFileDrop(zone, ({ files }) => upload(files), { accept: ['image/*', '.csv'] })
```

```tsx
import { useSwipe, useHotkey, useFileDrop } from '@mizumi250/ibento/react'

function Card() {
  const ref = useRef<HTMLDivElement>(null)
  useSwipe(ref, s => s.direction === 'left' && dismiss())
  useHotkey('g i', () => goToInbox())
  const over = useFileDrop(ref, ({ files }) => upload(files))
  return <div ref={ref}>{over ? 'drop it' : 'card'}</div>
}
```

## What is in it

| Function | React hook | What it does |
|---|---|---|
| `onSwipe(el, fn, opts)` | `useSwipe` | Left, right, up, down with distance and velocity; ignores diagonals, slow drags and a second finger. |
| `onLongPress(el, fn, opts)` | `useLongPress` | Fires after a hold, cancels on movement, keeps the phone's own menu away, swallows the release click, optional vibration. |
| `onDoubleTap(el, fn, opts)` | `useDoubleTap` | Two quick taps or clicks, in nearly the same place. |
| `onPinch(el, fn, opts)` | `usePinch` | Two fingers, or ctrl + wheel (a trackpad pinch) on desktop, with scale and a per-event factor. |
| `onPullToRefresh(el, fn, opts)` | `usePullToRefresh` | Pull down from the top of a scroll container; progress callback; waits for your promise. |
| `onContext(el, fn, opts)` | `useContextAction` | One handler for right click (desktop) and long press (phone). |
| `onHotkey(combos, fn, opts)` | `useHotkey` | `ctrl+shift+k`, `mod+s`, sequences like `g i`; skips plain keys while typing; works on other layouts. |
| `onOutsideClick(el, fn, opts)` | `useOutsideClick` | Press outside one or more elements: close a menu or popover. |
| `onFileDrop(el, fn, opts)` | `useFileDrop` | Drop zone for desktop files, with an accept filter and a drag state. |
| `listen`, `delegate` | `useEvent` | `addEventListener` that returns its undo, takes an `AbortSignal`, passive by default for scroll and touch; delegation. |
| `debounce`, `throttle` | | With `cancel` and `flush`. |
| `haptic`, `supportsHaptics`, `isTouchDevice` | | Vibration where the browser has it (Android; iOS Safari does not). |

Every `on...` function returns its own undo function. Hooks re-use the latest handler, so an inline arrow function does not re-subscribe on every render. React is an optional peer dependency: you only need it for `@mizumi250/ibento/react`.

## Try it in a browser

The published package does not include the demo; the build folder does (`demo/index.html`). Serve the build folder and open the page, on this computer or on a phone on the same network:

```sh
cd projects/package/ibento/ibento/npm
npx serve .            # then open http://localhost:3000/demo/index.html  (or http://<your-ip>:3000/demo/index.html on a phone)
```

## Limits

- Pointer Events: every current browser has them. Pinch and swipe depend on the browser leaving the touch to you, so ibento sets `touch-action` on the element for swipes.
- iOS Safari has no vibration API: `haptic()` returns false there.
- `onHotkey` cannot override shortcuts the browser reserves (ctrl+t, ctrl+w, cmd+q).
/* @arkzen:pkg:readme:end */
