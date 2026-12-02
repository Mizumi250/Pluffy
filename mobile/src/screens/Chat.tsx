// Home: chat with Pluffy. Same chat as Studio (same sessions, same approvals), laid out like a phone chat app:
// menu button, a pill with the AI, a greeting, answers as plain text, your words in a grey bubble, one composer.
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Alert, Animated, FlatList, KeyboardAvoidingView, NativeScrollEvent, NativeSyntheticEvent, PanResponder, Platform, Pressable, ScrollView, Switch, Text, TextInput, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ApprovalCard, Answer, CommandCard, Typing } from '../chat/Rich'
import { useChat } from '../chat'
import { greeting } from '../chatState'
import { Blossom } from '../Blossom'
import { useNav } from '../nav'
import { useStore } from '../store'
import { radius, space, useReduceMotion, useTheme } from '../theme'
import { Banner, Button, Icon, IconButton, Sheet, T } from '../ui'
import { Input } from '../Input'
import { ago } from '../util'

const IDEAS = ['Make me a clinic booking app', 'List my tatemonos', 'Check my newest tatemono']

function Bubble({ text }: { text: string }) {
  const { c } = useTheme()
  return (
    <View style={{ alignSelf: 'flex-end', maxWidth: '82%', backgroundColor: c.chip, borderRadius: 22, borderBottomRightRadius: 8, paddingHorizontal: 16, paddingVertical: 11 }}>
      <T selectable style={{ fontSize: 16, lineHeight: 23 }}>{text}</T>
    </View>
  )
}

function Drawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { c } = useTheme()
  const chat = useChat()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const reduce = useReduceMotion()
  const w = Math.min(330, Math.round(width * 0.86))
  const x = useRef(new Animated.Value(-w)).current
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    if (open) { setMounted(true); Animated.timing(x, { toValue: 0, duration: reduce ? 0 : 200, useNativeDriver: true }).start() }
    else Animated.timing(x, { toValue: -w, duration: reduce ? 0 : 160, useNativeDriver: true }).start(() => setMounted(false))
  }, [open])
  if (!mounted) return null
  const pick = async (id: number) => { onClose(); await chat.select(id) }
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 20 }} pointerEvents="box-none">
      <Pressable accessibilityLabel="Close chats" onPress={onClose} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: c.scrim }} />
      <Animated.View accessibilityViewIsModal style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: w, backgroundColor: c.bg, paddingTop: insets.top + 8, paddingBottom: insets.bottom, transform: [{ translateX: x }], borderRightWidth: 1, borderRightColor: c.line }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md, minHeight: 52 }}>
          <T v="h2" style={{ flex: 1 }}>Chats</T>
          <IconButton name="square-pen" label="New chat" onPress={async () => { onClose(); await chat.create() }} />
        </View>
        <View style={{ paddingHorizontal: space.md, paddingBottom: space.sm }}>
          <Input value={chat.query} onChangeText={chat.setQuery} placeholder="Search chats" accessibilityLabel="Search chats" returnKeyType="search" style={{ minHeight: 44, borderRadius: 22 }} />
        </View>
        <FlatList data={chat.st.sessions} keyExtractor={(s) => String(s.id)} contentContainerStyle={{ paddingHorizontal: space.sm, paddingBottom: space.lg }}
          ListEmptyComponent={<T v="caption" style={{ padding: space.md }}>{chat.query ? 'No matches' : 'No chats yet'}</T>}
          renderItem={({ item }) => {
            const on = item.id === chat.st.currentId
            return (
              <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: radius.md, backgroundColor: on ? c.primarySoft : 'transparent' }}>
                <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => pick(item.id)} style={{ flex: 1, minHeight: 60, paddingVertical: 10, paddingHorizontal: 12 }}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <T v="strong" numberOfLines={1} style={{ flex: 1 }}>{item.title}</T>
                    <T v="caption" style={{ fontSize: 13 }}>{ago(item.updated_at)}</T>
                  </View>
                  {item.preview ? <T v="caption" numberOfLines={1} style={{ fontSize: 13 }}>{item.preview.replace(/\s+/g, ' ')}</T> : null}
                </Pressable>
                <IconButton name="trash-2" label={`Delete chat ${item.title}`} color={c.muted}
                  onPress={() => Alert.alert(`Delete "${item.title}"?`, 'This removes its messages.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => chat.remove(item.id) }])} />
              </View>
            )
          }} />
      </Animated.View>
    </View>
  )
}

function AiSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { c } = useTheme()
  const chat = useChat()
  const nav = useNav()
  return (
    <Sheet visible={open} onClose={onClose} title="Who answers">
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.md, paddingBottom: space.md }}>
        {(chat.ais?.list ?? []).map((a) => {
          const on = a.id === chat.ais?.active
          return (
            <Pressable key={a.id} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={async () => { await chat.pickAi(a.id) }}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: on ? c.primarySoft : pressed ? c.chip : 'transparent' })}>
              <Icon name={on ? 'circle-check' : 'circle'} size={22} color={on ? c.ink : c.muted} />
              <View style={{ flex: 1 }}>
                <T v="strong" numberOfLines={1}>{a.name}</T>
                <T v="caption" numberOfLines={1} style={{ fontSize: 13 }}>{chat.ais?.kinds[a.kind]?.label ?? a.kind}{a.model ? `, ${a.model}` : ''}</T>
              </View>
            </Pressable>
          )
        })}
        <View style={{ height: 1, backgroundColor: c.line, marginVertical: space.sm }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 12 }}>
          <Icon name="shield-check" size={22} />
          <View style={{ flex: 1 }}>
            <T v="strong">Let the AI edit tatemonos</T>
            <T v="caption" style={{ fontSize: 13 }}>It only touches tatemonos/ and always asks first.</T>
          </View>
          <Switch value={chat.agent} onValueChange={chat.toggleAgent} trackColor={{ false: c.chip, true: c.primary }} thumbColor={c.surface} accessibilityLabel="Let the AI edit tatemonos" />
        </View>
        <Button label="AI settings" icon="settings" onPress={() => { onClose(); nav.setTab('settings') }} style={{ marginTop: space.sm }} />
      </ScrollView>
    </Sheet>
  )
}

function CommandSheet({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (name: string) => void }) {
  const chat = useChat()
  return (
    <Sheet visible={open} onClose={onClose} title="Commands">
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.md, paddingBottom: space.md }}>
        {chat.commands.map((cm) => (
          <Pressable key={cm.name} accessibilityRole="button" onPress={() => onPick(cm.name)} style={({ pressed }) => ({ minHeight: 56, justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: pressed ? 'rgba(128,128,128,0.12)' : 'transparent' })}>
            <T v="strong" style={{ fontFamily: undefined }}>/{cm.name}</T>
            <T v="caption" numberOfLines={2} style={{ fontSize: 13 }}>{cm.desc}</T>
          </Pressable>
        ))}
      </ScrollView>
    </Sheet>
  )
}

export function Chat() {
  const { c } = useTheme()
  const chat = useChat()
  const st = useStore()
  const insets = useSafeAreaInsets()
  const [drawer, setDrawer] = useState(false)
  const [aiSheet, setAiSheet] = useState(false)
  const [cmdSheet, setCmdSheet] = useState(false)
  const [text, setText] = useState('')
  const list = useRef<FlatList<any>>(null)
  const follow = useRef(true)
  const aiName = chat.ais?.list.find((a) => a.id === chat.ais?.active)?.name ?? 'Pluffy'

  const data = useMemo(() => [
    ...chat.st.messages.map((m) => ({ k: 'm' as const, id: 'm' + m.id, m })),
    ...chat.st.approvals.map((a) => ({ k: 'a' as const, id: 'a' + a.id, a })),
  ], [chat.st.messages, chat.st.approvals])

  // swipe from the left edge opens the chat list
  const edge = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => g.x0 < 22 && g.dx > 16 && Math.abs(g.dy) < Math.abs(g.dx),
    onPanResponderRelease: (_e, g) => { if (g.dx > 50) setDrawer(true) },
  }), [])

  useEffect(() => { follow.current = true }, [chat.st.currentId])
  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent
    follow.current = contentSize.height - (contentOffset.y + layoutMeasurement.height) < 120
  }

  const slash = text.startsWith('/') && !/\s/.test(text) ? chat.commands.filter((x) => x.name.startsWith(text.slice(1).toLowerCase())).slice(0, 5) : []
  const canSend = text.trim().length > 0

  async function submit(t = text) {
    const v = t.trim()
    if (!v) return
    setText(''); follow.current = true
    await chat.send(v)
  }

  const offline = st.link !== 'online'
  const body = !chat.ready ? (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.lg, gap: space.md }}>
      {offline ? (
        <Banner kind={st.link === 'auth' ? 'err' : 'warn'} text={st.link === 'auth' ? 'This laptop no longer knows this phone. Pair it again.' : `Can't reach ${st.active?.name ?? 'the laptop'} right now.`} action={{ label: 'Retry', onPress: st.refresh }} />
      ) : chat.error ? (
        <>
          <T v="h2" style={{ textAlign: 'center' }}>Chat could not start</T>
          <T v="caption" style={{ textAlign: 'center' }}>{chat.error}</T>
          <Button label="Try again" onPress={chat.reload} full={false} />
        </>
      ) : <><ActivityIndicator color={c.muted} /><T v="caption">Opening your chat</T></>}
    </View>
  ) : data.length === 0 ? (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: space.lg, paddingRight: space.lg + 24 }}>
      <Blossom size={64} />
      <T v="title" style={{ textAlign: 'center', marginTop: space.md, fontSize: 28, lineHeight: 34 }}>{greeting()}, Master Mizumi</T>
      <T v="caption" style={{ textAlign: 'center', marginTop: 6, maxWidth: 320 }}>Describe an app and I will write the tatemono. I only touch tatemonos/ and I ask before every change.</T>
      <View style={{ marginTop: space.lg, gap: 10, alignSelf: 'stretch' }}>
        {IDEAS.map((t) => (
          <Pressable key={t} accessibilityRole="button" onPress={() => submit(t)} style={({ pressed }) => ({ minHeight: 52, borderRadius: 26, paddingHorizontal: 20, justifyContent: 'center', backgroundColor: pressed ? c.chipPress : c.surface, borderWidth: 1, borderColor: c.line })}>
            <T v="strong" numberOfLines={1}>{t}</T>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  ) : (
    <FlatList ref={list} data={data} keyExtractor={(i) => i.id} onScroll={onScroll} scrollEventThrottle={64} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingLeft: space.md, paddingRight: space.md + 24, paddingTop: space.sm, paddingBottom: space.md, gap: 14 }}
      onContentSizeChange={() => { if (follow.current) list.current?.scrollToEnd({ animated: false }) }}
      renderItem={({ item }) => {
        if (item.k === 'a') return <ApprovalCard a={item.a} onAnswer={(ok) => chat.answer(item.a.id, ok)} />
        const m = item.m
        if (m.kind === 'terminal') return <CommandCard m={m} onStop={() => st.conn && chat.stop()} />
        if (m.kind === 'notice') return <View style={{ alignSelf: 'center', maxWidth: '92%', backgroundColor: c.surface, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 }}><T color={m.meta?.error ? 'err' : 'muted'} style={{ fontSize: 14, lineHeight: 20, textAlign: 'center' }}>{m.content}</T></View>
        if (m.role === 'user') return <Bubble text={m.content} />
        if (!m.content) return <Typing />
        return <Answer text={m.content} />
      }} />
  )

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }} {...edge.panHandlers}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: space.md, paddingBottom: space.sm, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Chats" onPress={() => setDrawer(true)} style={({ pressed }) => ({ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.chipPress : c.surface, borderWidth: 1, borderColor: c.line })}>
          <Icon name="menu" size={22} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${aiName}. ${chat.health?.text ?? ''}. Change the AI`} onPress={() => setAiSheet(true)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, maxWidth: '100%', paddingHorizontal: 16, borderRadius: 22, backgroundColor: pressed ? c.chipPress : c.surface, borderWidth: 1, borderColor: c.line })}>
            <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: chat.health ? (chat.health.ok ? c.ok : c.err) : c.faint }} />
            <T v="strong" numberOfLines={1} style={{ flexShrink: 1, fontSize: 15 }}>{aiName}</T>
            <Text style={{ color: c.muted, fontSize: 14 }}>·</Text>
            <T v="caption" style={{ fontSize: 14 }}>{chat.agent ? 'Edit on' : 'Edit off'}</T>
            <Icon name="chevron-down" size={16} color={c.muted} />
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="New chat" onPress={chat.create} style={({ pressed }) => ({ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.chipPress : c.surface, borderWidth: 1, borderColor: c.line })}>
          <Icon name="square-pen" size={20} />
        </Pressable>
      </View>

      <View style={{ flex: 1 }}>{body}</View>

      {slash.length ? (
        <View style={{ marginHorizontal: space.md, marginBottom: 6, backgroundColor: c.surface, borderRadius: radius.md, borderWidth: 1, borderColor: c.line, overflow: 'hidden' }}>
          {slash.map((cm) => (
            <Pressable key={cm.name} accessibilityRole="button" onPress={() => setText('/' + cm.name + ' ')} style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: pressed ? c.chip : 'transparent' })}>
              <T numberOfLines={1}><Text style={{ fontWeight: '700' }}>/{cm.name}</Text>  <Text style={{ color: c.muted, fontSize: 14 }}>{cm.desc}</Text></T>
            </Pressable>
          ))}
        </View>
      ) : null}

      <View style={{ marginHorizontal: space.md, marginBottom: Math.max(insets.bottom, 10), backgroundColor: c.surface, borderRadius: 28, borderWidth: 1, borderColor: c.line, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 10 }}>
        <TextInput value={text} onChangeText={setText} multiline placeholder="How can I help you today?" placeholderTextColor={c.muted} selectionColor={c.primary}
          accessibilityLabel="Message" editable={chat.ready} onSubmitEditing={() => submit()} blurOnSubmit={false}
          style={{ color: c.ink, fontSize: 16, lineHeight: 22, minHeight: 44, maxHeight: 140, paddingTop: 10, paddingBottom: 6, textAlignVertical: 'top' }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Commands" onPress={() => setCmdSheet(true)} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.chipPress : c.chip })}>
            <Icon name="plus" size={22} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`${aiName}. Change the AI`} onPress={() => setAiSheet(true)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, flexShrink: 1, paddingHorizontal: 14, borderRadius: 22, backgroundColor: pressed ? c.chipPress : c.chip })}>
            <T v="strong" numberOfLines={1} style={{ fontSize: 14, flexShrink: 1 }}>{aiName}</T>
            <Icon name="chevron-down" size={15} color={c.muted} />
          </Pressable>
          <View style={{ flex: 1 }} />
          {chat.busy ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Stop" onPress={chat.stop} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.primaryPress : c.primary })}>
              <Icon name="square" size={18} color={c.onPrimary} />
            </Pressable>
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{ disabled: !canSend }} disabled={!canSend} onPress={() => submit()} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.primaryPress : c.primary, opacity: canSend ? 1 : 0.45 })}>
              <Icon name="arrow-up" size={22} color={c.onPrimary} />
            </Pressable>
          )}
        </View>
      </View>

      <Drawer open={drawer} onClose={() => setDrawer(false)} />
      <AiSheet open={aiSheet} onClose={() => setAiSheet(false)} />
      <CommandSheet open={cmdSheet} onClose={() => setCmdSheet(false)} onPick={(n) => { setCmdSheet(false); setText('/' + n + ' ') }} />
    </KeyboardAvoidingView>
  )
}
