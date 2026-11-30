// Generated support code: sizes the panes of a screen.
export interface Rect { x: number; y: number; width: number; height: number }

/**
 * Splits a length by weights. Every part gets at least min, and the parts add up to the total
 * whenever the total can hold them all.
 */
export function split(total: number, weights: number[], min = 3): number[] {
  const sum = weights.reduce((a, b) => a + b, 0) || 1
  const sizes = weights.map(w => Math.floor((total * w) / sum))
  sizes[sizes.length - 1] += total - sizes.reduce((a, b) => a + b, 0)
  for (let i = 0; i < sizes.length; i++) {
    while (sizes[i] < min) {
      // take one cell from the largest part that can spare it
      let donor = -1
      for (let j = 0; j < sizes.length; j++) if (j !== i && sizes[j] > min && (donor < 0 || sizes[j] > sizes[donor])) donor = j
      sizes[i]++
      if (donor >= 0) sizes[donor]--
      else break
    }
  }
  return sizes
}

export type Layout = 'rows' | 'columns' | 'split' | 'stack'

/** The rectangle of each pane inside an area. In a stack only the focused pane has one. */
export function arrange(layout: Layout, area: Rect, count: number, weights: number[] | null, focused: number): (Rect | null)[] {
  const w = weights && weights.length === count ? weights : Array(count).fill(1)
  if (layout === 'stack') return Array.from({ length: count }, (_, i) => (i === focused ? { ...area } : null))
  if (layout === 'rows') {
    let y = area.y
    return split(area.height, w).map(height => { const r = { x: area.x, y, width: area.width, height }; y += height; return r })
  }
  let x = area.x
  return split(area.width, w).map(width => { const r = { x, y: area.y, width, height: area.height }; x += width; return r })
}

/** A line cut or padded to exactly width characters. */
export function fit(text: string, width: number): string {
  if (width <= 0) return ''
  if (text.length > width) return width === 1 ? '…' : text.slice(0, width - 1) + '…'
  return text.padEnd(width)
}
