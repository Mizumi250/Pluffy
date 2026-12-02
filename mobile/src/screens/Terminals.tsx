// Terminals of the laptop. When Pluffy Studio is open, its terminal tabs show here live and you can type into them.
// A terminal you open here also opens as a tab in Studio.
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { FlatList, KeyboardAvoidingView, Platform, Pressable, RefreshControl, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { api, ApiError, StudioTerm } from '../api'
import { DEFAULT, parseAnsi, termLines } from '../ansi'
import { useNav } from '../nav'
import { LaptopChip } from '../status'
import { useStore } from '../store'
import { mono, radius, space, term, useTheme } from '../theme'
import { Banner, Button, Empty, Group, Icon, IconButton, PageHeader, Row, T, TabScreen } from '../ui'

export function Terminals() {
  const { c } = useTheme()
  const st = useStore()
  const nav = useNav()
  const [list, setList] = useState<StudioTerm[] | null>(null)
  const [busy, setBusy] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const conn = st.conn

  const load = async () => {
    if (!conn || !st.studio) { setList([]); return }
    try { setList((await api.terms(conn)).terms) } catch { /* keep the list */ }
  }
  useEffect(() => { load() }, [conn, st.studio, st.epoch])        // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => st.subscribe((e) => {
    if (e.type !== 'term:data' && e.type !== 'term:exit' && e.type !== 'term:new') return
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(load, 400)
  }), [st.subscribe, conn, st.studio])                           // eslint-disable-line react-hooks/exhaustive-deps

  async function open() {
    if (!conn) return
    setBusy(true)
    try { const r = await api.termNew(conn); await load(); nav.push({ k: 'term', id: r.id }) } catch (e: any) { st.say(e.message) }
    setBusy(false)
  }

  return (
    <TabScreen title="Terminals" right={<LaptopChip onPress={() => nav.setTab('laptop')} />}
      refresh={<RefreshControl refreshing={false} tintColor={c.muted} onRefresh={load} />}>
      {st.link !== 'online' ? <Banner kind="warn" text={`Can't reach ${st.active?.name ?? 'the laptop'}.`} action={{ label: 'Retry', onPress: st.refresh }} /> : null}
      {!st.studio && st.link === 'online' ? (
        <Empty title="Open Pluffy Studio to mirror its terminals" text="Studio's terminal tabs show here, and a terminal you open here opens in Studio. Commands you start from this phone stay under Tasks." action={{ label: 'Open Tasks', onPress: () => nav.setTab('tasks') }} />
      ) : (
        <>
          <Button label="New terminal" icon="plus" kind="primary" busy={busy} onPress={open} />
          <View style={{ height: space.lg }} />
          {list && list.length === 0 ? <Empty title="No terminals yet" text="Open one here or in Studio and it shows on both." /> : (
            <Group>
              {(list ?? []).map((t) => (
                <Row key={t.id} icon="square-terminal" title={t.title} sub={t.alive ? 'Open' : 'Closed'} onPress={() => nav.push({ k: 'term', id: t.id })} />
              ))}
            </Group>
          )}
        </>
      )}
    </TabScreen>
  )
}

const Line = React.memo(({ text }: { text: string }) => (
  <Text selectable style={{ fontFamily: mono, fontSize: 13, lineHeight: 19, color: DEFAULT }}>
    {parseAnsi(text).map((s, i) => <Text key={i} style={{ color: s.color, fontWeight: s.bold ? '700' : '400' }}>{s.text}</Text>)}
    {text === '' ? ' ' : ''}
  </Text>
))

const KEYS: { label: string; data: string }[] = [
  { label: 'Ctrl+C', data: '\x03' }, { label: 'Tab', data: '\t' }, { label: 'Esc', data: '\x1b' }, { label: '↑', data: '\x1b[A' }, { label: '↓', data: '\x1b[B' },
]

export function TermView({ id }: { id: string }) {
  const { c } = useTheme()
  const st = useStore()
  const nav = useNav()
  const insets = useSafeAreaInsets()
  const conn = st.conn
  const [raw, setRaw] = useState('')
  const [info, setInfo] = useState<{ title: string; alive: boolean } | null>(null)
  const [gone, setGone] = useState(false)
  const [text, setText] = useState('')
  const list = useRef<FlatList<string>>(null)
  const follow = useRef(true)
  const kick = useRef<() => void>(() => {})

  useEffect(() => {
    if (!conn) return
    let stop = false, since = 0
    ;(async () => {
      while (!stop) {
        try {
          const r = await api.term(conn, id, since)
          if (stop) return
          if (r.from > since && since > 0) setRaw('')            // older output was trimmed, start from what we have
          if (r.text) setRaw((p) => { const next = (r.from > since ? '' : p) + r.text; return next.length > 200000 ? next.slice(-200000) : next })
          since = r.next; setInfo({ title: r.title, alive: r.alive })
        } catch (e: any) {
          if (stop) return
          if (e instanceof ApiError && e.status === 404) { setGone(true); return }
        }
        await new Promise<void>((res) => { const t = setTimeout(res, 700); kick.current = () => { clearTimeout(t); res() } })
      }
    })()
    return () => { stop = true }
  }, [id, conn])

  const lines = useMemo(() => termLines(raw), [raw])
  const send = async (data: string) => {
    if (!conn) return
    try { await api.termWrite(conn, id, data); kick.current() } catch (e: any) { st.say(e.message) }
  }
  const submit = () => { const v = text; setText(''); follow.current = true; send(v + '\r') }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <PageHeader title={info?.title ?? 'Terminal'} sub={info ? (info.alive ? 'Live, same as Studio' : 'Closed') : undefined} onBack={nav.pop}
        right={info?.alive ? <IconButton name="x" label="Close this terminal" onPress={async () => { if (conn) await api.termClose(conn, id).catch(() => {}); nav.pop() }} /> : null} />
      <View style={{ flex: 1, marginHorizontal: space.md, borderRadius: radius.md, backgroundColor: term.bg, overflow: 'hidden' }}>
        {gone ? (
          <View style={{ padding: space.md }}><Text style={{ color: term.ink, fontSize: 15, lineHeight: 21 }}>This terminal was closed on the laptop.</Text></View>
        ) : (
          <FlatList ref={list} data={lines} keyExtractor={(_, i) => String(i)} renderItem={({ item }) => <Line text={item} />} contentContainerStyle={{ padding: space.md }}
            onScroll={(e) => { const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent; follow.current = contentSize.height - (contentOffset.y + layoutMeasurement.height) < 60 }} scrollEventThrottle={64}
            onContentSizeChange={() => { if (follow.current) list.current?.scrollToEnd({ animated: false }) }} />
        )}
      </View>
      {!gone && info?.alive ? (
        <View style={{ paddingHorizontal: space.md, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 10), gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {KEYS.map((k) => (
              <Pressable key={k.label} accessibilityRole="button" accessibilityLabel={k.label} onPress={() => send(k.data)} style={({ pressed }) => ({ flex: 1, minHeight: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.chipPress : c.chip })}>
                <Text style={{ color: c.ink, fontSize: 14, fontWeight: '600' }}>{k.label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <TextInput value={text} onChangeText={setText} onSubmitEditing={submit} blurOnSubmit={false} placeholder="Type a command" placeholderTextColor={c.muted} autoCapitalize="none" autoCorrect={false} spellCheck={false} accessibilityLabel="Terminal input" returnKeyType="send"
              style={{ flex: 1, minHeight: 48, borderRadius: 24, paddingHorizontal: 18, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, color: c.ink, fontSize: 16, fontFamily: mono }} />
            <Pressable accessibilityRole="button" accessibilityLabel="Send" onPress={submit} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.primaryPress : c.primary })}>
              <Icon name="arrow-up" size={22} color={c.onPrimary} />
            </Pressable>
          </View>
        </View>
      ) : <View style={{ height: Math.max(insets.bottom, 10) }} />}
    </KeyboardAvoidingView>
  )
}
