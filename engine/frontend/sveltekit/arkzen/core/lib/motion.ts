// ============================================================
// ARKZEN ENGINE — variants transitions (Svelte stack)
// Svelte transitions driven by framer-motion style variants, so the
// tatemono's `pageVariants` (web:animation) work on this stack:
//   <div in:variantsIn={pageVariants} out:variantsOut={pageVariants}>
// Supported keys: opacity, x, y, scale, rotate (numbers; x/y may be
// '100%' style strings). Durations come from `animate.transition` and
// `exit.transition` (seconds), like Motion.
//
// `motion` re-exports `animate` from the Motion library for imperative
// animations (the React `motion.div` maps to these transitions).
// ============================================================

import { cubicOut } from 'svelte/easing'
import type { TransitionConfig } from 'svelte/transition'

type Pose = { opacity?: number; x?: number | string; y?: number | string; scale?: number; rotate?: number; transition?: { duration?: number; delay?: number } }
export interface Variants { initial?: Pose; animate?: Pose; exit?: Pose; [k: string]: Pose | undefined }

const DEFAULT_IN: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.35 } },
  exit:    { opacity: 0, y: -8, transition: { duration: 0.2 } },
}

function num(v: number | string | undefined, fallback: number): { n: number; unit: string } {
  if (v === undefined) return { n: fallback, unit: 'px' }
  if (typeof v === 'number') return { n: v, unit: 'px' }
  const m = String(v).match(/^(-?[\d.]+)(%|px|vw|vh|rem|em)?$/)
  return m ? { n: Number(m[1]), unit: m[2] ?? 'px' } : { n: fallback, unit: 'px' }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

// CSS at progress t between pose `from` (t = 0) and pose `to` (t = 1).
function poseCss(from: Pose, to: Pose, t: number): string {
  const op = lerp(from.opacity ?? 1, to.opacity ?? 1, t)
  const x0 = num(from.x, 0), x1 = num(to.x, 0)
  const y0 = num(from.y, 0), y1 = num(to.y, 0)
  const sc = lerp(from.scale ?? 1, to.scale ?? 1, t)
  const rt = lerp(from.rotate ?? 0, to.rotate ?? 0, t)
  const xu = x0.n !== 0 ? x0.unit : x1.unit
  const yu = y0.n !== 0 ? y0.unit : y1.unit
  return `opacity: ${op}; transform: translate(${lerp(x0.n, x1.n, t)}${xu}, ${lerp(y0.n, y1.n, t)}${yu}) scale(${sc}) rotate(${rt}deg);`
}

/** Enter transition: variants.initial → variants.animate */
export function variantsIn(_node: Element, variants: Variants | null | undefined): TransitionConfig {
  const v = variants && (variants.initial || variants.animate) ? variants : DEFAULT_IN
  const from = v.initial ?? {}
  const to = v.animate ?? {}
  return {
    duration: (to.transition?.duration ?? 0.35) * 1000,
    delay: (to.transition?.delay ?? 0) * 1000,
    easing: cubicOut,
    css: (t) => poseCss(from, to, t),
  }
}

/**
 * Enter transition that starts after the page it replaces finished leaving (Motion's
 * AnimatePresence mode="wait"). SvelteKit mounts the new route while the old one plays its
 * out transition, so the wrapper passes how long to wait. The initial pose holds meanwhile.
 */
export function variantsInAfter(node: Element, params: { variants: Variants | null | undefined; wait: number }): TransitionConfig {
  const base = variantsIn(node, params.variants)
  return { ...base, delay: (base.delay ?? 0) + (params.wait ?? 0) }
}

/** Exit transition: variants.animate → variants.exit */
export function variantsOut(_node: Element, variants: Variants | null | undefined): TransitionConfig {
  const v = variants && (variants.exit || variants.animate) ? variants : DEFAULT_IN
  const rest = v.animate ?? {}
  const to = v.exit ?? {}
  return {
    duration: (to.transition?.duration ?? 0.2) * 1000,
    delay: (to.transition?.delay ?? 0) * 1000,
    easing: cubicOut,
    // Svelte runs out-transitions from t = 1 down to 0
    css: (t) => poseCss(to, rest, t),
  }
}

/** One pose to another, as a transition (used by components for in/out). */
export function pose(_node: Element, params: { from: Pose; to?: Pose; duration?: number; delay?: number }): TransitionConfig {
  return {
    duration: params.duration ?? 200,
    delay: params.delay ?? 0,
    easing: cubicOut,
    css: (t) => poseCss(params.from, params.to ?? {}, t),
  }
}

export { animate } from 'motion'
