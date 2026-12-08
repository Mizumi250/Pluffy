<!--
  ARKZEN ENGINE — Chart (Svelte). Port of web-core Chart: dependency-free SVG
  line / area / bar / donut charts.
    <Chart type="bar" data={sales} xKey="month" yKey="total" />
    <Chart type="donut" data={status} labelKey="status" valueKey="count" />
-->
<script lang="ts">
  import { fade } from 'svelte/transition'
  import { draw } from 'svelte/transition'

  type Point = Record<string, string | number>
  interface Props {
    type:        'line' | 'bar' | 'area' | 'donut'
    data:        Point[]
    xKey?:       string
    yKey?:       string
    labelKey?:   string
    valueKey?:   string
    color?:      string
    colors?:     string[]
    height?:     number
    showGrid?:   boolean
    showLabels?: boolean
    showDots?:   boolean
    className?:  string
    title?:      string
    formatY?:    (v: number) => string
  }
  let {
    type, data, xKey = 'x', yKey = 'y', labelKey = 'label', valueKey = 'value',
    color = '#171717', colors = ['#171717', '#525252', '#a3a3a3', '#d4d4d4', '#e5e5e5'],
    height = 240, showGrid = true, showLabels = true, showDots = true, className = '', title,
    formatY = (v: number) => String(Math.round(v)),
  }: Props = $props()

  const W = 500
  const PAD = { top: 20, right: 20, bottom: 40, left: 48 }
  const innerW = W - PAD.left - PAD.right
  const innerH = $derived(height - PAD.top - PAD.bottom)

  // ── line / area ──
  const line = $derived.by(() => {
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
    const grid = Array.from({ length: 5 }, (_, i) => minVal + (range * i) / 4).map(v => ({ y: toY(v), label: formatY(v) }))
    return { points, linePath, areaPath, grid }
  })

  // ── bar ──
  const bar = $derived.by(() => {
    const values = data.map(d => Number(d[yKey]))
    const maxVal = Math.max(...values, 1)
    const gap = innerW / (data.length || 1)
    const barW = gap * 0.6
    const bars = data.map((d, i) => {
      const barH = (Number(d[yKey]) / maxVal) * innerH
      const x = PAD.left + gap * i + gap / 2 - barW / 2
      return { x, y: PAD.top + innerH - barH, h: barH, label: String(d[xKey]).slice(0, 6) }
    })
    const grid = [0, 0.25, 0.5, 0.75, 1].map(t => ({ y: PAD.top + innerH - t * innerH, label: formatY(maxVal * t) }))
    return { bars, barW, grid }
  })

  // ── donut ──
  const donut = $derived.by(() => {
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

  // Bars grow from the baseline (CSS keyframes, no extra library)
  function growBar(node: SVGRectElement, i: number) {
    node.style.transformOrigin = `0 ${PAD.top + innerH}px`
    node.style.transformBox = 'view-box'
    node.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 400, delay: i * 50, easing: 'ease-out', fill: 'backwards' })
  }
</script>

<div class={className}>
  {#if title}<p class="text-sm font-semibold text-neutral-700 dark:text-neutral-300 mb-3">{title}</p>{/if}

  {#if (type === 'line' || type === 'area') && line}
    <svg viewBox={`0 0 ${W} ${height}`} class="w-full" style={`height: ${height}px`}>
      {#if showGrid}
        {#each line.grid as g, i (i)}
          <g>
            <line x1={PAD.left} y1={g.y} x2={PAD.left + innerW} y2={g.y} stroke="#e5e5e5" stroke-width={1} />
            <text x={PAD.left - 6} y={g.y + 4} text-anchor="end" font-size={10} fill="#a3a3a3">{g.label}</text>
          </g>
        {/each}
      {/if}
      {#if type === 'area'}<path d={line.areaPath} fill={color} fill-opacity={0.08} in:fade={{ duration: 600 }} />{/if}
      <path d={line.linePath} fill="none" stroke={color} stroke-width={2} stroke-linecap="round" stroke-linejoin="round" in:draw={{ duration: 800 }} />
      {#if showDots}
        {#each line.points as p, i (`d${i}`)}
          <circle cx={p.x} cy={p.y} r={3.5} fill="white" stroke={color} stroke-width={2} in:fade={{ delay: 600 + i * 20, duration: 200 }} />
        {/each}
      {/if}
      {#if showLabels}
        {#each line.points as p, i (`l${i}`)}
          <text x={p.x} y={height - 8} text-anchor="middle" font-size={10} fill="#a3a3a3">{p.label}</text>
        {/each}
      {/if}
    </svg>
  {:else if type === 'bar'}
    <svg viewBox={`0 0 ${W} ${height}`} class="w-full" style={`height: ${height}px`}>
      {#if showGrid}
        {#each bar.grid as g, i (i)}
          <g>
            <line x1={PAD.left} y1={g.y} x2={PAD.left + innerW} y2={g.y} stroke="#e5e5e5" stroke-width={1} />
            <text x={PAD.left - 6} y={g.y + 4} text-anchor="end" font-size={10} fill="#a3a3a3">{g.label}</text>
          </g>
        {/each}
      {/if}
      {#each bar.bars as b, i (i)}
        <g>
          <rect x={b.x} y={b.y} width={bar.barW} height={b.h} fill={color} rx={4} ry={4} use:growBar={i} />
          {#if showLabels}<text x={b.x + bar.barW / 2} y={height - 8} text-anchor="middle" font-size={10} fill="#a3a3a3">{b.label}</text>{/if}
        </g>
      {/each}
    </svg>
  {:else if type === 'donut'}
    <svg viewBox={`0 0 500 ${height}`} class="w-full" style={`height: ${height}px`}>
      {#each donut.slices as s, i (`s${i}`)}
        <path d={s.path} fill={s.color} in:fade={{ delay: i * 80, duration: 300 }} />
      {/each}
      <text x={donut.CX} y={donut.CY - 4} text-anchor="middle" font-size={18} font-weight="700" fill="#171717">{donut.total}</text>
      <text x={donut.CX} y={donut.CY + 14} text-anchor="middle" font-size={10} fill="#a3a3a3">total</text>
      {#each donut.slices as s, i (`g${i}`)}
        <g transform={`translate(260, ${20 + i * 28})`}>
          <rect width={10} height={10} rx={2} fill={s.color} />
          <text x={16} y={9} font-size={11} fill="#525252">{s.label}</text>
          <text x={200} y={9} text-anchor="end" font-size={11} font-weight="600" fill="#171717">{s.pct}%</text>
        </g>
      {/each}
    </svg>
  {/if}
</div>
