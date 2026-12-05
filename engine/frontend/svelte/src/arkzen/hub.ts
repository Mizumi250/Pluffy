// ============================================================
// ARKZEN Svelte+Vite — Hub adapter
// The engine hub (engine/shared/arkzen/hub/Hub.js) is written against a
// tiny React surface: createElement, useState, useEffect, useRef. Svelte
// has no virtual DOM, so the hub renders through Preact (3 kB, same API)
// into an element that src/arkzen/Hub.svelte owns. Development only: the
// export removes the hub.
// ============================================================

import { h, render } from 'preact'
import { useState, useEffect, useRef } from 'preact/hooks'
// Plain JS module shared by all web stacks
import { createArkzenHub } from '../../../../shared/arkzen/hub/Hub.js'

// React → DOM prop names Preact does not translate on its own
function createElement(type: unknown, props: Record<string, unknown> | null, ...children: unknown[]) {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined) continue
    if (k === 'htmlFor') out.for = v
    // React's onChange fires on every keystroke for text fields
    else if (k === 'onChange' && (type === 'input' || type === 'textarea')) out.onInput = v
    else out[k] = v
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return h(type as any, out, ...(children as any[]))
}

const ReactShim = { createElement, useState, useEffect, useRef }

export function mountHub(target: HTMLElement, options: { platform: string; registryPath?: string }): () => void {
  const HubFn = createArkzenHub(ReactShim, options) as () => unknown
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  render(h(HubFn as any, null), target)
  return () => render(null, target)
}
