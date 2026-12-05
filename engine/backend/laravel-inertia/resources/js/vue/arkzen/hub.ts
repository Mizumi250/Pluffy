// ============================================================
// ARKZEN Vue+Inertia — Hub adapter (same shim as engine/frontend/vue/src/arkzen/hub.ts)
// The engine hub (engine/shared/arkzen/hub/Hub.js) is written against a
// tiny React surface: createElement, useState, useEffect, useRef. This
// file provides that surface on top of Vue so every stack shows the same
// hub. The hub component function runs inside a Vue render function; the
// hooks keep their state per component instance, in call order, exactly
// like React hooks.
// ============================================================

import { defineComponent, h, shallowRef, onMounted, onUpdated, onBeforeUnmount, type VNode } from 'vue'
// Plain JS module shared by all web stacks
import { createArkzenHub } from '../../../../../../shared/arkzen/hub/Hub.js'

type Deps = unknown[] | undefined
interface EffectSlot { deps: Deps; cleanup?: void | (() => void); pending?: () => void | (() => void) }
interface HookState { slots: unknown[]; index: number; effects: EffectSlot[]; effectIndex: number; rerender: () => void }

let current: HookState | null = null

function depsChanged(a: Deps, b: Deps): boolean {
  if (!a || !b) return true
  return a.length !== b.length || a.some((v, i) => !Object.is(v, b[i]))
}

const ReactShim = {
  useState<T>(initial: T | (() => T)): [T, (v: T | ((p: T) => T)) => void] {
    const s = current!
    const i = s.index++
    if (!(i in s.slots)) s.slots[i] = typeof initial === 'function' ? (initial as () => T)() : initial
    const slots = s.slots
    const rerender = s.rerender
    const set = (v: T | ((p: T) => T)) => {
      const next = typeof v === 'function' ? (v as (p: T) => T)(slots[i] as T) : v
      if (Object.is(next, slots[i])) return
      slots[i] = next
      rerender()
    }
    return [slots[i] as T, set]
  },
  useRef<T>(initial: T): { current: T } {
    const s = current!
    const i = s.index++
    if (!(i in s.slots)) s.slots[i] = { current: initial }
    return s.slots[i] as { current: T }
  },
  useEffect(fn: () => void | (() => void), deps?: unknown[]): void {
    const s = current!
    const i = s.effectIndex++
    const slot = s.effects[i]
    if (!slot) { s.effects[i] = { deps, pending: fn }; return }
    if (deps === undefined || depsChanged(slot.deps, deps)) {
      slot.deps = deps
      slot.pending = fn
    }
  },
  createElement(type: string | ((p: unknown) => unknown), props: Record<string, any> | null, ...children: unknown[]): VNode {
    const out: Record<string, any> = {}
    for (const [k, v] of Object.entries(props ?? {})) {
      if (v === undefined) continue
      if (k === 'className') out.class = v
      else if (k === 'htmlFor') out.for = v
      else if (k === 'tabIndex') out.tabindex = v
      else if (k === 'ref' && v && typeof v === 'object') out.ref = (el: unknown) => { v.current = el }
      else if (k === 'onChange' && (type === 'input' || type === 'textarea')) out.onInput = v
      else if (k === 'dangerouslySetInnerHTML') out.innerHTML = v?.__html
      else out[k] = v
    }
    const kids = children.flat(Infinity).filter(c => c !== null && c !== undefined && c !== false && c !== true)
      .map(c => (typeof c === 'number' ? String(c) : c)) as (VNode | string)[]
    return h(type as string, out, kids.length ? kids : undefined)
  },
}

export function createVueHub(options: { platform: string; registryPath?: string }) {
  const HubFn = createArkzenHub(ReactShim, options) as () => VNode

  return defineComponent({
    name: 'ArkzenHub',
    setup() {
      const tick = shallowRef(0)
      const state: HookState = { slots: [], index: 0, effects: [], effectIndex: 0, rerender: () => { tick.value++ } }

      const flush = () => {
        for (const slot of state.effects) {
          if (!slot.pending) continue
          if (typeof slot.cleanup === 'function') slot.cleanup()
          slot.cleanup = slot.pending()
          slot.pending = undefined
        }
      }
      onMounted(flush)
      onUpdated(flush)
      onBeforeUnmount(() => {
        for (const slot of state.effects) if (typeof slot.cleanup === 'function') slot.cleanup()
      })

      return () => {
        void tick.value
        current = state
        state.index = 0
        state.effectIndex = 0
        try {
          return HubFn()
        } finally {
          current = null
        }
      }
    },
  })
}
