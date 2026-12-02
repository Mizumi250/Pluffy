// Geometry of the right-edge circle menu. No React in here, so it can be tested from Node (scripts/phone.test.ts).
//
// The handle sits on the right edge. Long-press it and the items appear on a ring around it. While the finger
// stays down, moving it around the handle spins the ring; the item that ends up on the pointer (the left side
// of the ring) is the one that opens when the finger lifts.

export const POINTER = 180            // degrees; 0 = right, 90 = down, 180 = left (screen y points down)
export const DEAD_ZONE = 34           // px around the handle where finger movement does not spin the ring

export const norm = (a: number) => ((a % 360) + 360) % 360
export const diff = (from: number, to: number) => { const d = norm(to - from); return d > 180 ? d - 360 : d }   // shortest signed turn

export const angleOf = (dx: number, dy: number) => norm((Math.atan2(dy, dx) * 180) / Math.PI)

export const step = (n: number) => 360 / n

// where item i sits, in degrees, when the ring is turned by `rotation` and item `start` is on the pointer at rotation 0
export const itemAngle = (i: number, n: number, rotation: number, start: number) => norm(POINTER + (i - start) * step(n) + rotation)

export const point = (cx: number, cy: number, r: number, deg: number) => ({ x: cx + r * Math.cos((deg * Math.PI) / 180), y: cy + r * Math.sin((deg * Math.PI) / 180) })

// which item is closest to the pointer
export function pickIndex(n: number, rotation: number, start: number): number {
  let best = 0, bestD = 1e9
  for (let i = 0; i < n; i++) {
    const d = Math.abs(diff(POINTER, itemAngle(i, n, rotation, start)))
    if (d < bestD) { bestD = d; best = i }
  }
  return best
}

// Turns finger positions into ring rotation. Feed it every move; read .rotation.
export class Spinner {
  rotation = 0
  private last: number | null = null
  constructor(public cx: number, public cy: number) {}

  move(x: number, y: number) {
    const dx = x - this.cx, dy = y - this.cy
    if (Math.hypot(dx, dy) < DEAD_ZONE) { this.last = null; return this.rotation }
    const a = angleOf(dx, dy)
    // the ring follows the finger, so the item under the finger stays under it
    if (this.last !== null) this.rotation += diff(this.last, a)
    this.last = a
    return this.rotation
  }
}

// Where the handle goes: half tucked into the right edge, a little below the middle, clear of the keyboard and the safe areas.
export const handleCenter = (width: number, height: number, size: number, top: number, bottom: number) => ({
  x: width - size / 2 + 12,                       // a quarter of the circle is tucked behind the edge
  y: Math.min(height - bottom - size, Math.max(top + size, height * 0.55)),
})
