<!--
  ARKZEN ENGINE — Chart (Vue). Port of web-core Chart: dependency-free SVG
  line / area / bar / donut charts.
    <Chart type="bar" :data="sales" x-key="month" y-key="total" />
    <Chart type="donut" :data="status" label-key="status" value-key="count" />
-->
<script setup lang="ts">
import { computed } from 'vue'
import { motion } from 'motion-v'

type Point = Record<string, string | number>

const props = withDefaults(defineProps<{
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
}>(), {
  xKey: 'x', yKey: 'y', labelKey: 'label', valueKey: 'value',
  color: '#171717', colors: () => ['#171717', '#525252', '#a3a3a3', '#d4d4d4', '#e5e5e5'],
  height: 240, showGrid: true, showLabels: true, showDots: true, className: '',
  formatY: (v: number) => String(Math.round(v)),
})

const W = 500
const PAD = { top: 20, right: 20, bottom: 40, left: 48 }
const innerW = W - PAD.left - PAD.right
const innerH = computed(() => props.height - PAD.top - PAD.bottom)

// ── line / area ──
const line = computed(() => {
  const data = props.data
  if (data.length === 0) return null
  const values = data.map(d => Number(d[props.yKey]))
  const minVal = Math.min(...values)
  const maxVal = Math.max(...values)
  const range = maxVal - minVal || 1
  const toX = (i: number) => PAD.left + (i / (data.length - 1 || 1)) * innerW
  const toY = (v: number) => PAD.top + innerH.value - ((v - minVal) / range) * innerH.value
  const points = data.map((d, i) => ({ x: toX(i), y: toY(Number(d[props.yKey])), label: String(d[props.xKey]).slice(0, 6) }))
  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ')
  const last = points[points.length - 1]
  const areaPath = `${linePath} L${last.x},${PAD.top + innerH.value} L${PAD.left},${PAD.top + innerH.value} Z`
  const grid = Array.from({ length: 5 }, (_, i) => minVal + (range * i) / 4).map(v => ({ y: toY(v), label: props.formatY(v) }))
  return { points, linePath, areaPath, grid }
})

// ── bar ──
const bar = computed(() => {
  const data = props.data
  const values = data.map(d => Number(d[props.yKey]))
  const maxVal = Math.max(...values, 1)
  const gap = innerW / (data.length || 1)
  const barW = gap * 0.6
  const bars = data.map((d, i) => {
    const barH = (Number(d[props.yKey]) / maxVal) * innerH.value
    const x = PAD.left + gap * i + gap / 2 - barW / 2
    return { x, y: PAD.top + innerH.value - barH, h: barH, label: String(d[props.xKey]).slice(0, 6) }
  })
  const grid = [0, 0.25, 0.5, 0.75, 1].map(t => ({ y: PAD.top + innerH.value - t * innerH.value, label: props.formatY(maxVal * t) }))
  return { bars, barW, grid }
})

// ── donut ──
const donut = computed(() => {
  const data = props.data
  const total = data.reduce((s, d) => s + Number(d[props.valueKey]), 0)
  const CX = 120, CY = props.height / 2, R = 80, INNER = 52
  let start = -Math.PI / 2
  const slices = data.map((d, i) => {
    const val = Number(d[props.valueKey])
    const angle = total ? (val / total) * 2 * Math.PI : 0
    const x1 = CX + R * Math.cos(start), y1 = CY + R * Math.sin(start)
    const x2 = CX + R * Math.cos(start + angle), y2 = CY + R * Math.sin(start + angle)
    const large = angle > Math.PI ? 1 : 0
    const ix1 = CX + INNER * Math.cos(start), iy1 = CY + INNER * Math.sin(start)
    const ix2 = CX + INNER * Math.cos(start + angle), iy2 = CY + INNER * Math.sin(start + angle)
    const path = `M${ix1},${iy1} L${x1},${y1} A${R},${R} 0 ${large},1 ${x2},${y2} L${ix2},${iy2} A${INNER},${INNER} 0 ${large},0 ${ix1},${iy1} Z`
    start += angle
    return { path, color: props.colors[i % props.colors.length], label: String(d[props.labelKey]), pct: total ? Math.round((val / total) * 100) : 0 }
  })
  return { total, CX, CY, slices }
})
</script>

<template>
  <div :class="className">
    <p v-if="title" class="text-sm font-semibold text-neutral-700 dark:text-neutral-300 mb-3">{{ title }}</p>

    <svg v-if="(type === 'line' || type === 'area') && line" :viewBox="`0 0 ${W} ${height}`" class="w-full" :style="{ height: `${height}px` }">
      <template v-if="showGrid">
        <g v-for="(g, i) in line.grid" :key="i">
          <line :x1="PAD.left" :y1="g.y" :x2="PAD.left + innerW" :y2="g.y" stroke="#e5e5e5" :stroke-width="1" />
          <text :x="PAD.left - 6" :y="g.y + 4" text-anchor="end" :font-size="10" fill="#a3a3a3">{{ g.label }}</text>
        </g>
      </template>
      <motion.path v-if="type === 'area'" :d="line.areaPath" :fill="color" :fill-opacity="0.08" :initial="{ opacity: 0 }" :animate="{ opacity: 1 }" :transition="{ duration: 0.6 }" />
      <motion.path :d="line.linePath" fill="none" :stroke="color" :stroke-width="2" stroke-linecap="round" stroke-linejoin="round" :initial="{ pathLength: 0 }" :animate="{ pathLength: 1 }" :transition="{ duration: 0.8, ease: 'easeInOut' }" />
      <template v-if="showDots">
        <motion.circle v-for="(p, i) in line.points" :key="`d${i}`" :cx="p.x" :cy="p.y" :r="3.5" fill="white" :stroke="color" :stroke-width="2" :initial="{ scale: 0 }" :animate="{ scale: 1 }" :transition="{ delay: 0.6 + i * 0.02 }" />
      </template>
      <template v-if="showLabels">
        <text v-for="(p, i) in line.points" :key="`l${i}`" :x="p.x" :y="height - 8" text-anchor="middle" :font-size="10" fill="#a3a3a3">{{ p.label }}</text>
      </template>
    </svg>

    <svg v-else-if="type === 'bar'" :viewBox="`0 0 ${W} ${height}`" class="w-full" :style="{ height: `${height}px` }">
      <template v-if="showGrid">
        <g v-for="(g, i) in bar.grid" :key="i">
          <line :x1="PAD.left" :y1="g.y" :x2="PAD.left + innerW" :y2="g.y" stroke="#e5e5e5" :stroke-width="1" />
          <text :x="PAD.left - 6" :y="g.y + 4" text-anchor="end" :font-size="10" fill="#a3a3a3">{{ g.label }}</text>
        </g>
      </template>
      <g v-for="(b, i) in bar.bars" :key="i">
        <motion.rect
          :x="b.x" :y="b.y" :width="bar.barW" :height="b.h" :fill="color" :rx="4" :ry="4"
          :initial="{ scaleY: 0 }" :animate="{ scaleY: 1 }" :transition="{ delay: i * 0.05, duration: 0.4, ease: 'easeOut' }"
          :style="{ transformOrigin: `0 ${PAD.top + innerH}px`, transformBox: 'view-box' }"
        />
        <text v-if="showLabels" :x="b.x + bar.barW / 2" :y="height - 8" text-anchor="middle" :font-size="10" fill="#a3a3a3">{{ b.label }}</text>
      </g>
    </svg>

    <svg v-else-if="type === 'donut'" :viewBox="`0 0 500 ${height}`" class="w-full" :style="{ height: `${height}px` }">
      <motion.path v-for="(s, i) in donut.slices" :key="`s${i}`" :d="s.path" :fill="s.color" :initial="{ opacity: 0 }" :animate="{ opacity: 1 }" :transition="{ delay: i * 0.08 }" />
      <text :x="donut.CX" :y="donut.CY - 4" text-anchor="middle" :font-size="18" font-weight="700" fill="#171717">{{ donut.total }}</text>
      <text :x="donut.CX" :y="donut.CY + 14" text-anchor="middle" :font-size="10" fill="#a3a3a3">total</text>
      <g v-for="(s, i) in donut.slices" :key="`g${i}`" :transform="`translate(260, ${20 + i * 28})`">
        <rect :width="10" :height="10" :rx="2" :fill="s.color" />
        <text :x="16" :y="9" :font-size="11" fill="#525252">{{ s.label }}</text>
        <text :x="200" :y="9" text-anchor="end" :font-size="11" font-weight="600" fill="#171717">{{ s.pct }}%</text>
      </g>
    </svg>
  </div>
</template>
