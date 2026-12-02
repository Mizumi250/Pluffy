// The circle menu on the right edge. Long-press the circle, the screens appear on a ring around it, keep the
// finger down and move it around the circle to spin the ring, lift to open the one on the pointer.
// A quick tap opens the same ring and you tap an item instead (for people who cannot hold and spin).
import React, { useMemo, useRef, useState } from 'react'
import { Animated, PanResponder, Pressable, StyleSheet, Text, Vibration, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Blossom } from './Blossom'
import { Spinner, handleCenter, itemAngle, pickIndex, point } from './ringMath'
import { radius, useReduceMotion, useTheme } from './theme'
import { Icon } from './ui'

export type RadialItem = { k: string; label: string; icon: string; badge?: boolean }

const HANDLE = 52, ITEM = 54, RING = 124, HOLD_MS = 260

export function Radial({ items, current, onSelect, alert }: { items: RadialItem[]; current: string; onSelect: (k: string) => void; alert?: boolean }) {
  const { c } = useTheme()
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const reduce = useReduceMotion()
  const n = items.length
  const start = Math.max(0, items.findIndex((i) => i.k === current))
  const ctr = handleCenter(width, height, HANDLE, insets.top + 64, insets.bottom + 120)

  const [mode, setMode] = useState<'closed' | 'hold' | 'tap'>('closed')
  const [rot, setRot] = useState(0)
  const fade = useRef(new Animated.Value(0)).current
  const live = useRef({ mode: 'closed' as 'closed' | 'hold' | 'tap', spin: new Spinner(ctr.x, ctr.y), timer: null as ReturnType<typeof setTimeout> | null, last: -1, start, n, items, onSelect })
  live.current.start = start; live.current.n = n; live.current.items = items; live.current.onSelect = onSelect

  const open = (m: 'hold' | 'tap') => {
    const L = live.current
    L.mode = m; L.spin = new Spinner(ctr.x, ctr.y); L.last = L.start
    setRot(0); setMode(m)
    Animated.timing(fade, { toValue: 1, duration: reduce ? 0 : 140, useNativeDriver: true }).start()
    Vibration.vibrate(10)
  }
  const close = () => {
    live.current.mode = 'closed'; setMode('closed'); fade.setValue(0)
  }

  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => {
      const L = live.current
      if (L.mode === 'tap') return
      L.timer = setTimeout(() => { L.timer = null; open('hold') }, HOLD_MS)
    },
    onPanResponderMove: (_e, g) => {
      const L = live.current
      if (L.mode !== 'hold') return
      const r = L.spin.move(g.moveX, g.moveY)
      setRot(r)
      const i = pickIndex(L.n, r, L.start)
      if (i !== L.last) { L.last = i; Vibration.vibrate(6) }
    },
    onPanResponderRelease: (_e, g) => {
      const L = live.current
      if (L.timer) {                                  // let go before the hold time: a tap
        clearTimeout(L.timer); L.timer = null
        if (Math.abs(g.dx) < 10 && Math.abs(g.dy) < 10) { if (L.mode === 'tap') close(); else open('tap') }
        return
      }
      if (L.mode === 'hold') {
        const k = L.items[pickIndex(L.n, L.spin.rotation, L.start)].k
        close()
        if (k !== L.items[L.start]?.k) L.onSelect(k)
      }
    },
    onPanResponderTerminate: () => {
      const L = live.current
      if (L.timer) { clearTimeout(L.timer); L.timer = null }
      if (L.mode === 'hold') close()
    },
  }), [ctr.x, ctr.y])      // eslint-disable-line react-hooks/exhaustive-deps

  const sel = pickIndex(n, rot, start)
  const shown = mode !== 'closed'
  return (
    <>
      {shown ? (
        <Animated.View pointerEvents={mode === 'tap' ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, { opacity: fade }]} accessibilityViewIsModal={mode === 'tap'}>
          <Pressable accessibilityLabel="Close menu" onPress={close} style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }]} />
          {/* the ring */}
          <View pointerEvents="none" style={{ position: 'absolute', left: ctr.x - RING, top: ctr.y - RING, width: RING * 2, height: RING * 2, borderRadius: RING, borderWidth: 2, borderColor: c.primary, opacity: 0.35 }} />
          {items.map((it, i) => {
            const a = itemAngle(i, n, rot, start)
            const p = point(ctr.x, ctr.y, RING, a)
            const on = mode === 'hold' ? i === sel : it.k === current
            const size = on && mode === 'hold' ? ITEM + 10 : ITEM
            return (
              <React.Fragment key={it.k}>
              {on && mode === 'hold' ? <View pointerEvents="none" style={{ position: 'absolute', left: p.x - (size + 18) / 2, top: p.y - (size + 18) / 2, width: size + 18, height: size + 18, borderRadius: (size + 18) / 2, backgroundColor: c.primarySoft, opacity: 0.85 }} /> : null}
              <Pressable accessibilityRole="button" accessibilityLabel={it.label} accessibilityState={{ selected: it.k === current }} disabled={mode !== 'tap'}
                onPress={() => { close(); if (it.k !== current) onSelect(it.k) }}
                style={{ position: 'absolute', left: p.x - size / 2, top: p.y - size / 2, width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center',
                  backgroundColor: on ? c.primary : c.surface, borderWidth: on ? 0 : 1, borderColor: c.line }}>
                <Icon name={it.icon} size={24} color={on ? c.onPrimary : c.ink} />
                {it.badge ? <View style={{ position: 'absolute', top: 6, right: 6, width: 10, height: 10, borderRadius: 5, backgroundColor: c.primary, borderWidth: 2, borderColor: c.surface }} /> : null}
              </Pressable>
              </React.Fragment>
            )
          })}
          {/* the name of the item on the pointer */}
          <View pointerEvents="none" style={{ position: 'absolute', top: ctr.y - 20, left: 0, right: width - ctr.x + RING + ITEM / 2 + 18, alignItems: 'flex-end' }}>
            <View style={{ backgroundColor: c.ink, borderRadius: radius.lg, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' }}>
              <Text style={{ color: c.bg, fontSize: 16, fontWeight: '700' }}>{items[mode === 'hold' ? sel : start].label}</Text>
            </View>
          </View>
        </Animated.View>
      ) : null}

      {/* the handle, always there, half tucked into the edge */}
      <View {...pan.panHandlers} accessible accessibilityRole="button" accessibilityLabel="Menu. Press and hold, then spin to choose a screen. Tap to open the list."
        accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={() => (mode === 'closed' ? open('tap') : close())}
        style={{ position: 'absolute', left: ctr.x - HANDLE / 2, top: ctr.y - HANDLE / 2, width: HANDLE, height: HANDLE, borderRadius: HANDLE / 2, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center', zIndex: 10, opacity: shown ? 0 : 0.96 }}>
        <View style={{ marginRight: 16 }}><Blossom size={26} center={c.surface} /></View>
        {alert ? <View style={{ position: 'absolute', top: 6, left: 6, width: 12, height: 12, borderRadius: 6, backgroundColor: c.primary, borderWidth: 2, borderColor: c.surface }} /> : null}
      </View>
      {/* while the ring is open the finger still belongs to the handle's gesture, so keep it mounted but invisible */}
    </>
  )
}
