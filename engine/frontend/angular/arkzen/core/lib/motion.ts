// ============================================================
// ARKZEN ENGINE — variants animation (Angular stack)
// Drives the tatemono's `pageVariants` (web:animation) with the Motion
// library, so the same initial / animate / exit poses work here:
//   await playVariants(el, variants, 'enter')   // initial → animate
//   await playVariants(el, variants, 'exit')    // animate → exit
// Supported keys: opacity, x, y, scale, rotate (numbers; x/y may be
// '100%' style strings). Durations come from `animate.transition` and
// `exit.transition` (seconds), like Motion.
//
// `motion` re-exports `animate` from the Motion library for imperative
// animations (the React `motion.div` maps to these helpers).
// ============================================================

import { animate } from 'motion'

type Pose = { opacity?: number; x?: number | string; y?: number | string; scale?: number; rotate?: number; transition?: { duration?: number; delay?: number } }
export interface Variants { initial?: Pose; animate?: Pose; exit?: Pose; [k: string]: Pose | undefined }

const DEFAULT_VARIANTS: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.35 } },
  exit:    { opacity: 0, y: -8, transition: { duration: 0.2 } },
}

function px(v: number | string | undefined): string {
  if (v === undefined) return '0px'
  return typeof v === 'number' ? `${v}px` : v
}

function poseStyle(p: Pose): Record<string, string | number> {
  return {
    opacity: p.opacity ?? 1,
    transform: `translate(${px(p.x)}, ${px(p.y)}) scale(${p.scale ?? 1}) rotate(${p.rotate ?? 0}deg)`,
  }
}

export function resolveVariants(v: Variants | null | undefined): Variants {
  return v && (v.initial || v.animate || v.exit) ? v : DEFAULT_VARIANTS
}

/** Apply a pose instantly (no animation). */
export function setPose(el: HTMLElement, pose: Pose | undefined): void {
  const s = poseStyle(pose ?? {})
  el.style.opacity = String(s['opacity'])
  el.style.transform = String(s['transform'])
}

/**
 * Play the enter (initial → animate) or exit (animate → exit) transition.
 * Resolves when it finishes. Never rejects: an interrupted animation resolves.
 */
export async function playVariants(el: HTMLElement, variants: Variants | null | undefined, phase: 'enter' | 'exit'): Promise<void> {
  const v = resolveVariants(variants)
  const from = phase === 'enter' ? (v.initial ?? {}) : (v.animate ?? {})
  const to   = phase === 'enter' ? (v.animate ?? {}) : (v.exit ?? {})
  const dur  = to.transition?.duration ?? (phase === 'enter' ? 0.35 : 0.2)
  const delay = to.transition?.delay ?? 0
  setPose(el, from)
  try {
    await animate(el, poseStyle(to) as never, { duration: dur, delay, ease: 'easeOut' }).finished
  } catch {
    /* interrupted */
  }
  setPose(el, to)
}

/** Tween an element from one pose to another. Never rejects. */
export async function tween(el: HTMLElement, from: Pose, to: Pose, durationMs = 200): Promise<void> {
  setPose(el, from)
  try {
    await animate(el, poseStyle(to) as never, { duration: durationMs / 1000, ease: 'easeOut' }).finished
  } catch {
    /* interrupted */
  }
  setPose(el, to)
}

/**
 * Resolves true once `el` is attached to the document (a page element projected
 * into a guard layout is detached until the guard finishes), false if
 * `isAlive()` turns false first.
 */
export function whenConnected(el: HTMLElement, isAlive: () => boolean): Promise<boolean> {
  if (el.isConnected) return Promise.resolve(true)
  return new Promise(resolve => {
    const obs = new MutationObserver(() => {
      if (!isAlive()) { obs.disconnect(); resolve(false); return }
      if (el.isConnected) { obs.disconnect(); resolve(true) }
    })
    obs.observe(document.body, { childList: true, subtree: true })
  })
}

export type { Pose }
export { animate }
