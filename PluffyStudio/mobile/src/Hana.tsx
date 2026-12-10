// Hana's face, drawn like the one on the laptop: a round face and two oval eyes that blink. She is calm when idle,
// thinks with a small tilt and answers with a gentle squish. Her state is always written next to her too, so it
// never depends on motion or colour. Motion stops when the phone is set to reduce motion.
import React, { useEffect, useRef } from 'react'
import { Animated, Easing, Text, View } from 'react-native'
import { space, useReduceMotion, useTheme } from './theme'

export type HanaState = 'idle' | 'thinking' | 'speaking'
export const HANA_TEXT: Record<HanaState, string> = { idle: 'Hana is ready', thinking: 'Hana is thinking', speaking: 'Hana is responding' }

export function Hana({ size = 64, state = 'idle', bob = false }: { size?: number; state?: HanaState; bob?: boolean }) {
  const { c } = useTheme()
  const reduce = useReduceMotion()
  const blink = useRef(new Animated.Value(1)).current
  const loop = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (reduce) { blink.setValue(1); return }
    let timer: ReturnType<typeof setTimeout>
    const tick = () => {
      Animated.sequence([
        Animated.timing(blink, { toValue: 0.12, duration: 70, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 1, duration: 90, useNativeDriver: true }),
      ]).start()
      timer = setTimeout(tick, 2600 + Math.random() * 3400)
    }
    timer = setTimeout(tick, 1800)
    return () => clearTimeout(timer)
  }, [reduce])

  useEffect(() => {
    loop.setValue(0)
    if (reduce || (state === 'idle' && !bob)) return
    const ms = state === 'speaking' ? 280 : state === 'thinking' ? 1100 : 2250
    const a = Animated.loop(Animated.sequence([
      Animated.timing(loop, { toValue: 1, duration: ms, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(loop, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]))
    a.start()
    return () => a.stop()
  }, [state, bob, reduce])

  const transform = state === 'speaking'
    ? [{ scaleX: loop.interpolate({ inputRange: [0, 1], outputRange: [1.025, 0.985] }) }, { scaleY: loop.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1.025] }) }]
    : state === 'thinking'
      ? [{ rotate: loop.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '2deg'] }) }]
      : [{ translateY: loop.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.04] }) }]
  const eye = { position: 'absolute' as const, top: '39%' as const, width: '12%' as const, height: '22%' as const, borderRadius: size, backgroundColor: c.hanaEyes }
  return (
    <Animated.View accessible accessibilityRole="image" accessibilityLabel={`Seol-ah Hana. ${HANA_TEXT[state]}`}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.hanaSkin, transform }}>
      <Animated.View style={[eye, { left: '33%', transform: [{ scaleY: blink }] }]} />
      <Animated.View style={[eye, { left: '57%', transform: [{ scaleY: blink }] }]} />
    </Animated.View>
  )
}

// The word beside her, with a dot shape so the state is never colour alone.
export function HanaStatus({ state, above = false }: { state: HanaState; above?: boolean }) {
  const { c } = useTheme()
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 7, ...(above ? { marginBottom: space.md } : { marginTop: space.sm }) }}>
      <View style={{ width: 8, height: 8, borderRadius: state === 'idle' ? 4 : 2, backgroundColor: state === 'idle' ? c.faint : state === 'thinking' ? c.warn : c.primaryPress }} />
      <Text style={{ color: c.muted, fontSize: 13 }}>{HANA_TEXT[state]}</Text>
    </View>
  )
}
