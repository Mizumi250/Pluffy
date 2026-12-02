// How chat content is drawn: answer text, code and diff blocks, the typing dots, command cards, approval cards.
import React, { useEffect, useRef, useState } from 'react'
import { Animated, Pressable, ScrollView, Text, View } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import { Approval, ChatMessage } from '../api'
import { parseRich, statusOf } from '../chatState'
import { mono, radius, space, term, useReduceMotion, useTheme } from '../theme'
import { Icon, T } from '../ui'

const lineColor = (line: string) => (line.startsWith('+') && !line.startsWith('+++') ? '#7fd4a8' : line.startsWith('-') && !line.startsWith('---') ? '#ff8a8a' : line.startsWith('@@') ? term.muted : term.ink)

export function Code({ text, diff }: { text: string; diff?: boolean }) {
  const [copied, setCopied] = useState(false)
  async function copy() { try { await Clipboard.setStringAsync(text); setCopied(true); setTimeout(() => setCopied(false), 1200) } catch { /* no clipboard */ } }
  return (
    <View style={{ backgroundColor: term.bg, borderRadius: radius.md, marginVertical: 6, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', backgroundColor: term.bar, minHeight: 36, alignItems: 'center', paddingHorizontal: 6 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={copied ? 'Copied' : 'Copy code'} onPress={copy} style={{ minHeight: 36, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name={copied ? 'check' : 'copy'} size={16} color={term.muted} />
          <Text style={{ color: term.muted, fontSize: 13 }}>{copied ? 'Copied' : 'Copy'}</Text>
        </Pressable>
      </View>
      <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false}>
        <Text selectable style={{ fontFamily: mono, fontSize: 13, lineHeight: 19, padding: 12, color: term.ink }}>
          {diff ? text.split('\n').map((l, i) => <Text key={i} style={{ color: lineColor(l) }}>{l + '\n'}</Text>) : text}
        </Text>
      </ScrollView>
    </View>
  )
}

export function Answer({ text }: { text: string }) {
  return (
    <View>
      {parseRich(text).map((p, i) => p.code
        ? <Code key={i} text={p.text} diff={p.diff} />
        : <T key={i} selectable style={{ fontSize: 16, lineHeight: 24, marginVertical: 2 }}>{p.text}</T>)}
    </View>
  )
}

export function Typing() {
  const { c } = useTheme()
  const reduce = useReduceMotion()
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0.3))).current
  useEffect(() => {
    if (reduce) return
    const loops = dots.map((d, i) => Animated.loop(Animated.sequence([Animated.delay(i * 160), Animated.timing(d, { toValue: 1, duration: 320, useNativeDriver: true }), Animated.timing(d, { toValue: 0.3, duration: 320, useNativeDriver: true }), Animated.delay(320 - i * 160)])))
    loops.forEach((l) => l.start())
    return () => loops.forEach((l) => l.stop())
  }, [reduce])
  return (
    <View accessibilityLabel="Pluffy is typing" accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: 6, paddingVertical: 10 }}>
      {dots.map((d, i) => <Animated.View key={i} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.muted, opacity: reduce ? 0.6 : d }} />)}
    </View>
  )
}

export function Chip({ label, tone }: { label: string; tone: 'run' | 'ok' | 'bad' | 'none' }) {
  const { c } = useTheme()
  const color = tone === 'ok' ? c.ok : tone === 'bad' ? c.err : c.muted
  const icon = tone === 'ok' ? 'circle-check' : tone === 'bad' ? 'circle-x' : tone === 'run' ? 'loader-circle' : 'square'
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: c.chip, borderRadius: 12, paddingHorizontal: 9, minHeight: 24 }}>
      <Icon name={icon} size={13} color={color} />
      <Text style={{ color: c.ink, fontSize: 12, fontWeight: '600' }}>{label}</Text>
    </View>
  )
}

export function CommandCard({ m, onStop }: { m: ChatMessage; onStop: () => void }) {
  const s = statusOf(m.meta)
  const p = m.meta?.progress
  const done = p?.done?.length ?? 0
  return (
    <View style={{ backgroundColor: term.bg, borderRadius: radius.md, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: term.bar, paddingHorizontal: 12, minHeight: 44 }}>
        <Icon name="square-terminal" size={17} color={term.muted} />
        <Text numberOfLines={1} style={{ flex: 1, color: term.muted, fontFamily: mono, fontSize: 13 }}>{m.meta?.cmd || 'command'}</Text>
        <Chip label={s.label} tone={s.tone} />
        {m.meta?.running ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Stop command" onPress={onStop} style={{ minHeight: 36, minWidth: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#ff8a8a', fontSize: 14, fontWeight: '700' }}>Stop</Text>
          </Pressable>
        ) : null}
      </View>
      {p && p.total ? (
        <View style={{ paddingHorizontal: 12, paddingTop: 10 }}>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: term.bar, overflow: 'hidden' }}>
            <View style={{ height: 6, width: `${Math.min(100, Math.round((done / p.total) * 100))}%`, backgroundColor: '#f99e9e' }} />
          </View>
          <Text style={{ color: term.muted, fontSize: 13, marginTop: 6 }}>
            {p.result ? `${p.result.passed} of ${p.result.total} blocks passed. ${p.result.path}` : `${done} of ${p.total} blocks${p.current ? `, writing ${p.current.tag} (try ${p.current.try})` : ''}`}
          </Text>
        </View>
      ) : null}
      <ScrollView nestedScrollEnabled style={{ maxHeight: 240 }} contentContainerStyle={{ padding: 12 }}>
        <Text selectable style={{ color: term.ink, fontFamily: mono, fontSize: 13, lineHeight: 19 }}>{(m.content || '').replace(/\x1b\[[0-9;]*m/g, '') || ' '}</Text>
      </ScrollView>
    </View>
  )
}

export function ApprovalCard({ a, onAnswer }: { a: Approval; onAnswer: (ok: boolean) => void }) {
  const { c } = useTheme()
  const diff = /^---|^@@/m.test(a.detail || '')
  return (
    <View accessibilityRole="alert" style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderWidth: 1.5, borderColor: c.primary, padding: space.md, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="shield-check" size={20} color={c.ink} />
        <T v="strong" style={{ flex: 1 }}>{a.title}</T>
      </View>
      <T style={{ fontSize: 15, lineHeight: 21 }}>{a.message}</T>
      {a.detail ? <Code text={a.detail} diff={diff} /> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Decline" onPress={() => onAnswer(false)} style={({ pressed }) => ({ flex: 1, minHeight: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.chipPress : c.chip })}>
          <Text style={{ color: c.ink, fontSize: 16, fontWeight: '600' }}>Decline</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Approve" onPress={() => onAnswer(true)} style={({ pressed }) => ({ flex: 1.3, minHeight: 48, borderRadius: radius.md, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.primaryPress : c.primary })}>
          <Icon name="check" size={18} color={c.onPrimary} />
          <Text style={{ color: c.onPrimary, fontSize: 16, fontWeight: '700' }}>Approve</Text>
        </Pressable>
      </View>
    </View>
  )
}
