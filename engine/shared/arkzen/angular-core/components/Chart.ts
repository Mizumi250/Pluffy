// ============================================================
// ARKZEN ENGINE — Chart (Angular). Port of web-core Chart: dependency-free SVG
// line / area / bar / donut charts.
//   <ark-chart type="bar" [data]="sales" xKey="month" yKey="total" />
//   <ark-chart type="donut" [data]="status" labelKey="status" valueKey="count" />
// ============================================================

import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, effect, inject, input, untracked } from '@angular/core'
import { animate } from 'motion'

type Point = Record<string, string | number>

const W = 500
const PAD = { top: 20, right: 20, bottom: 40, left: 48 }
const innerW = W - PAD.left - PAD.right

@Component({
  selector: 'ark-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="className()">
      @if (title()) { <p class="text-sm font-semibold text-neutral-700 dark:text-neutral-300 mb-3">{{ title() }}</p> }

      @if ((type() === 'line' || type() === 'area') && line(); as ln) {
        <svg [attr.viewBox]="'0 0 ' + W + ' ' + height()" class="w-full" [style.height.px]="height()">
          @if (showGrid()) {
            @for (g of ln.grid; track $index) {
              <g>
                <line [attr.x1]="PAD.left" [attr.y1]="g.y" [attr.x2]="PAD.left + innerW" [attr.y2]="g.y" stroke="#e5e5e5" stroke-width="1" />
                <text [attr.x]="PAD.left - 6" [attr.y]="g.y + 4" text-anchor="end" font-size="10" fill="#a3a3a3">{{ g.label }}</text>
              </g>
            }
          }
          @if (type() === 'area') { <path class="ark-fade" [attr.d]="ln.areaPath" [attr.fill]="color()" fill-opacity="0.08" /> }
          <path class="ark-draw" pathLength="1" [attr.d]="ln.linePath" fill="none" [attr.stroke]="color()" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          @if (showDots()) {
            @for (p of ln.points; track $index) {
              <circle class="ark-fade" [attr.cx]="p.x" [attr.cy]="p.y" r="3.5" fill="white" [attr.stroke]="color()" stroke-width="2" />
            }
          }
          @if (showLabels()) {
            @for (p of ln.points; track $index) {
              <text [attr.x]="p.x" [attr.y]="height() - 8" text-anchor="middle" font-size="10" fill="#a3a3a3">{{ p.label }}</text>
            }
          }
        </svg>
      } @else if (type() === 'bar') {
        @let br = bar();
        <svg [attr.viewBox]="'0 0 ' + W + ' ' + height()" class="w-full" [style.height.px]="height()">
          @if (showGrid()) {
            @for (g of br.grid; track $index) {
              <g>
                <line [attr.x1]="PAD.left" [attr.y1]="g.y" [attr.x2]="PAD.left + innerW" [attr.y2]="g.y" stroke="#e5e5e5" stroke-width="1" />
                <text [attr.x]="PAD.left - 6" [attr.y]="g.y + 4" text-anchor="end" font-size="10" fill="#a3a3a3">{{ g.label }}</text>
              </g>
            }
          }
          @for (b of br.bars; track $index) {
            <g>
              <rect class="ark-grow" [attr.x]="b.x" [attr.y]="b.y" [attr.width]="br.barW" [attr.height]="b.h" [attr.fill]="color()" rx="4" ry="4" />
              @if (showLabels()) { <text [attr.x]="b.x + br.barW / 2" [attr.y]="height() - 8" text-anchor="middle" font-size="10" fill="#a3a3a3">{{ b.label }}</text> }
            </g>
          }
        </svg>
      } @else if (type() === 'donut') {
        @let dn = donut();
        <svg [attr.viewBox]="'0 0 500 ' + height()" class="w-full" [style.height.px]="height()">
          @for (s of dn.slices; track $index) {
            <path class="ark-fade" [attr.d]="s.path" [attr.fill]="s.color" />
          }
          <text [attr.x]="dn.CX" [attr.y]="dn.CY - 4" text-anchor="middle" font-size="18" font-weight="700" fill="#171717">{{ dn.total }}</text>
          <text [attr.x]="dn.CX" [attr.y]="dn.CY + 14" text-anchor="middle" font-size="10" fill="#a3a3a3">total</text>
          @for (s of dn.slices; track $index) {
            <g [attr.transform]="'translate(260, ' + (20 + $index * 28) + ')'">
              <rect width="10" height="10" rx="2" [attr.fill]="s.color" />
              <text x="16" y="9" font-size="11" fill="#525252">{{ s.label }}</text>
              <text x="200" y="9" text-anchor="end" font-size="11" font-weight="600" fill="#171717">{{ s.pct }}%</text>
            </g>
          }
        </svg>
      }
    </div>
  `,
})
export class Chart {
  readonly type       = input.required<'line' | 'bar' | 'area' | 'donut'>()
  readonly data       = input.required<Point[]>()
  readonly xKey       = input('x')
  readonly yKey       = input('y')
  readonly labelKey   = input('label')
  readonly valueKey   = input('value')
  readonly color      = input('#171717')
  readonly colors     = input<string[]>(['#171717', '#525252', '#a3a3a3', '#d4d4d4', '#e5e5e5'])
  readonly height     = input(240)
  readonly showGrid   = input(true)
  readonly showLabels = input(true)
  readonly showDots   = input(true)
  readonly className  = input('')
  readonly title      = input<string>()
  readonly formatY    = input<(v: number) => string>((v: number) => String(Math.round(v)))

  protected readonly W = W
  protected readonly PAD = PAD
  protected readonly innerW = innerW
  private readonly innerH = computed(() => this.height() - PAD.top - PAD.bottom)
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef)

  protected readonly line = computed(() => {
    const data = this.data(), yKey = this.yKey(), xKey = this.xKey(), innerH = this.innerH(), fmt = this.formatY()
    if (data.length === 0) return null
    const values = data.map(d => Number(d[yKey]))
    const minVal = Math.min(...values)
    const maxVal = Math.max(...values)
    const range = maxVal - minVal || 1
    const toX = (i: number) => PAD.left + (i / (data.length - 1 || 1)) * innerW
    const toY = (v: number) => PAD.top + innerH - ((v - minVal) / range) * innerH
    const points = data.map((d, i) => ({ x: toX(i), y: toY(Number(d[yKey])), label: String(d[xKey]).slice(0, 6) }))
    const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ')
    const last = points[points.length - 1]
    const areaPath = `${linePath} L${last.x},${PAD.top + innerH} L${PAD.left},${PAD.top + innerH} Z`
    const grid = Array.from({ length: 5 }, (_, i) => minVal + (range * i) / 4).map(v => ({ y: toY(v), label: fmt(v) }))
    return { points, linePath, areaPath, grid }
  })

  protected readonly bar = computed(() => {
    const data = this.data(), yKey = this.yKey(), xKey = this.xKey(), innerH = this.innerH(), fmt = this.formatY()
    const values = data.map(d => Number(d[yKey]))
    const maxVal = Math.max(...values, 1)
    const gap = innerW / (data.length || 1)
    const barW = gap * 0.6
    const bars = data.map((d, i) => {
      const barH = (Number(d[yKey]) / maxVal) * innerH
      const x = PAD.left + gap * i + gap / 2 - barW / 2
      return { x, y: PAD.top + innerH - barH, h: barH, label: String(d[xKey]).slice(0, 6) }
    })
    const grid = [0, 0.25, 0.5, 0.75, 1].map(t => ({ y: PAD.top + innerH - t * innerH, label: fmt(maxVal * t) }))
    return { bars, barW, grid }
  })

  protected readonly donut = computed(() => {
    const data = this.data(), valueKey = this.valueKey(), labelKey = this.labelKey(), colors = this.colors(), height = this.height()
    const total = data.reduce((s, d) => s + Number(d[valueKey]), 0)
    const CX = 120, CY = height / 2, R = 80, INNER = 52
    let start = -Math.PI / 2
    const slices = data.map((d, i) => {
      const val = Number(d[valueKey])
      const angle = total ? (val / total) * 2 * Math.PI : 0
      const x1 = CX + R * Math.cos(start), y1 = CY + R * Math.sin(start)
      const x2 = CX + R * Math.cos(start + angle), y2 = CY + R * Math.sin(start + angle)
      const large = angle > Math.PI ? 1 : 0
      const ix1 = CX + INNER * Math.cos(start), iy1 = CY + INNER * Math.sin(start)
      const ix2 = CX + INNER * Math.cos(start + angle), iy2 = CY + INNER * Math.sin(start + angle)
      const path = `M${ix1},${iy1} L${x1},${y1} A${R},${R} 0 ${large},1 ${x2},${y2} L${ix2},${iy2} A${INNER},${INNER} 0 ${large},0 ${ix1},${iy1} Z`
      start += angle
      return { path, color: colors[i % colors.length], label: String(d[labelKey]), pct: total ? Math.round((val / total) * 100) : 0 }
    })
    return { total, CX, CY, slices }
  })

  constructor() {
    const injector = inject(Injector)
    // Entrance animation whenever the chart type or the data change
    effect(() => {
      this.type(); this.data()
      untracked(() => afterNextRender(() => this.playIn(), { injector }))
    })
  }

  private playIn(): void {
    const root = this.host.nativeElement
    const h = this.height()
    root.querySelectorAll<SVGPathElement>('.ark-draw').forEach(el => {
      el.style.strokeDasharray = '1'
      void animate(el, { strokeDashoffset: [1, 0] } as never, { duration: 0.8, ease: 'easeOut' })
    })
    root.querySelectorAll<SVGElement>('.ark-fade').forEach((el, i) => {
      void animate(el, { opacity: [0, 1] }, { duration: 0.3, delay: i * 0.03 })
    })
    root.querySelectorAll<SVGRectElement>('.ark-grow').forEach((el, i) => {
      el.style.transformOrigin = `0 ${PAD.top + (h - PAD.top - PAD.bottom)}px`
      el.style.transformBox = 'view-box'
      el.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 400, delay: i * 50, easing: 'ease-out', fill: 'backwards' })
    })
  }
}
