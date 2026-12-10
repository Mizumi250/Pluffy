// Home: one conversation with Hana, like Studio's Home. Hana's face leads (large on a fresh chat, small once you
// are talking), the same chat service answers (same approvals, same history), and answers are plain text with your
// words in a grey bubble. There is one conversation, as on the laptop: Clear chat in the Hana sheet empties it.
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Alert, FlatList, Keyboard, KeyboardAvoidingView, NativeScrollEvent, NativeSyntheticEvent, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ApprovalCard, Answer, CommandCard, Typing } from '../chat/Rich'
import { useChat } from '../chat'
import { greeting, hanaMood } from '../chatState'
import { Hana, HanaStatus } from '../Hana'
import { useNav } from '../nav'
import { useStore } from '../store'
import { radius, space, useTheme } from '../theme'
import { Banner, Button, Icon, Sheet, T } from '../ui'

const IDEAS = ['Make me a clinic booking app', 'List my tatemonos', 'Check my newest tatemono']

function Bubble({ text }: { text: string }) {
  const { c } = useTheme()
  return (
    <View style={{ alignSelf: 'flex-end', maxWidth: '82%', backgroundColor: c.chip, borderRadius: 22, borderBottomRightRadius: 8, paddingHorizontal: 16, paddingVertical: 11 }}>
      <T selectable style={{ fontSize: 16, lineHeight: 23 }}>{text}</T>
    </View>
  )
}

function HanaSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { c } = useTheme()
  const chat = useChat()
  const nav = useNav()
  return (
    <Sheet visible={open} onClose={onClose} title="Seol-ah Hana">
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.md, paddingBottom: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 12 }}>
          <Icon name={chat.health?.ok ? 'circle-check' : 'circle-x'} size={22} color={chat.health ? (chat.health.ok ? c.ok : c.err) : c.muted} />
          <View style={{ flex: 1 }}>
            <T v="strong">{chat.health ? (chat.health.ok ? 'Online' : 'Offline') : 'Checking'}</T>
            <T v="caption" numberOfLines={1} style={{ fontSize: 13 }}>{chat.hana ? `${chat.hana.server}, ${chat.hana.model}` : 'No server saved yet'}</T>
          </View>
        </View>
        <View style={{ height: 1, backgroundColor: c.line, marginVertical: space.sm }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 12 }}>
          <Icon name="shield-check" size={22} />
          <View style={{ flex: 1 }}>
            <T v="strong">Let Hana edit tatemonos</T>
            <T v="caption" style={{ fontSize: 13 }}>She only touches tatemonos/ and always asks first.</T>
          </View>
          <Switch value={chat.agent} onValueChange={chat.toggleAgent} trackColor={{ false: c.chip, true: c.primary }} thumbColor={c.surface} accessibilityLabel="Let Hana edit tatemonos" />
        </View>
        <Button label="Hana settings" icon="settings" onPress={() => { onClose(); nav.setTab('settings') }} style={{ marginTop: space.sm }} />
        <Button label="Clear chat" icon="trash-2" kind="danger" style={{ marginTop: space.sm }}
          onPress={() => Alert.alert('Clear this chat?', 'This removes every message in the conversation.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Clear', style: 'destructive', onPress: () => { onClose(); chat.clear() } }])} />
      </ScrollView>
    </Sheet>
  )
}

function CommandSheet({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (name: string) => void }) {
  const { c } = useTheme()
  const chat = useChat()
  return (
    <Sheet visible={open} onClose={onClose} title="Commands">
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.md, paddingBottom: space.md }}>
        {chat.commands.map((cm) => (
          <Pressable key={cm.name} accessibilityRole="button" onPress={() => onPick(cm.name)} style={({ pressed }) => ({ minHeight: 56, justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: pressed ? c.chip : 'transparent' })}>
            <T v="strong" style={{ fontFamily: undefined }}>/{cm.name}</T>
            <T v="caption" numberOfLines={2} style={{ fontSize: 13 }}>{cm.desc}</T>
          </Pressable>
        ))}
      </ScrollView>
    </Sheet>
  )
}

// While you type, Hana makes room: the stage shrinks so the conversation keeps the screen.
function useKeyboardOpen() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const ios = Platform.OS === 'ios'
    const a = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true))
    const b = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false))
    return () => { a.remove(); b.remove() }
  }, [])
  return open
}

export function Chat() {
  const { c } = useTheme()
  const chat = useChat()
  const st = useStore()
  const insets = useSafeAreaInsets()
  const [sheet, setSheet] = useState(false)
  const [cmdSheet, setCmdSheet] = useState(false)
  const [text, setText] = useState('')
  const list = useRef<FlatList<any>>(null)
  const follow = useRef(true)
  const mood = hanaMood(chat.st)
  const typing = useKeyboardOpen()

  const data = useMemo(() => [
    ...chat.st.messages.map((m) => ({ k: 'm' as const, id: 'm' + m.id, m })),
    ...chat.st.approvals.map((a) => ({ k: 'a' as const, id: 'a' + a.id, a })),
  ], [chat.st.messages, chat.st.approvals])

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
  const fresh = chat.ready && data.length === 0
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
  ) : fresh ? (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: space.lg, paddingRight: space.lg + 24 }}>
      <T v="title" style={{ textAlign: 'center', fontSize: 26, lineHeight: 32 }}>{greeting()}, Master Mizumi</T>
      <T v="caption" style={{ textAlign: 'center', marginTop: 6, maxWidth: 320 }}>Describe an app and I will write the tatemono. I only touch tatemonos/ and I ask before every change.</T>
      <View style={{ marginTop: space.lg, gap: 10, alignSelf: 'stretch' }}>
        {IDEAS.map((t) => (
          <Pressable key={t} accessibilityRole="button" onPress={() => submit(t)} style={({ pressed }) => ({ minHeight: 52, borderRadius: 26, paddingHorizontal: 20, justifyContent: 'center', backgroundColor: pressed ? c.chipPress : c.surface })}>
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
        if (m.kind === 'notice') return <View style={{ alignSelf: 'center', maxWidth: '92%', backgroundColor: c.surface, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 }}><T color={m.meta?.error ? 'err' : 'muted'} style={{ fontSize: 14 }}>{m.content}</T></View>
        if (m.role === 'user') return <Bubble text={m.content} />
        if (!m.content) return <Typing />
        return <Answer text={m.content} />
      }} />
  )

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      {/* the stage: Hana stays large and centred, as on Home in Studio, with her state written above her */}
      <View style={{ paddingTop: insets.top + 8, paddingRight: 24, height: typing ? insets.top + 92 : insets.top + 236, alignItems: 'center', justifyContent: 'center' }}>
        {typing ? null : <HanaStatus state={mood} above />}
        <Hana size={typing ? 56 : 148} state={mood} bob={!typing} />
        <Pressable accessibilityRole="button" accessibilityLabel={`Hana. ${chat.health?.text ?? ''}. ${chat.agent ? 'Edit on' : 'Edit off'}. Open settings`} onPress={() => setSheet(true)}
          style={({ pressed }) => ({ position: 'absolute', top: insets.top + 8, right: space.md, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: pressed ? c.chipPress : c.surface })}>
          <Icon name={chat.health ? (chat.health.ok ? 'circle-check' : 'circle-x') : 'circle'} size={16} color={chat.health ? (chat.health.ok ? c.ok : c.err) : c.muted} />
          <T v="strong" style={{ fontSize: 14 }}>{chat.agent ? 'Edit on' : 'Edit off'}</T>
          <Icon name="chevron-down" size={16} color={c.muted} />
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

      <View style={{ marginHorizontal: space.md, marginBottom: Math.max(insets.bottom, 10), marginRight: space.md + 24, backgroundColor: c.surface, borderRadius: 28, borderWidth: 1, borderColor: c.line, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 10 }}>
        <TextInput value={text} onChangeText={setText} multiline placeholder="Talk to Hana" placeholderTextColor={c.muted} selectionColor={c.primary}
          accessibilityLabel="Message" editable={chat.ready} onSubmitEditing={() => submit()} blurOnSubmit={false}
          style={{ color: c.ink, fontSize: 16, lineHeight: 22, minHeight: 44, maxHeight: 140, paddingTop: 10, paddingBottom: 6, textAlignVertical: 'top' }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Commands" onPress={() => setCmdSheet(true)} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.chipPress : c.chip })}>
            <Icon name="plus" size={22} />
          </Pressable>
          <View style={{ flex: 1 }} />
          {chat.busy ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Stop" onPress={chat.stop} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.primaryPress : c.primary })}>
              <Icon name="square" size={18} color={c.onPrimary} />
            </Pressable>
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{ disabled: !canSend }} disabled={!canSend} onPress={() => submit()} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: !canSend ? c.chip : pressed ? c.primaryPress : c.primary })}>
              <Icon name="arrow-up" size={22} color={canSend ? c.onPrimary : c.muted} />
            </Pressable>
          )}
        </View>
      </View>

      <HanaSheet open={sheet} onClose={() => setSheet(false)} />
      <CommandSheet open={cmdSheet} onClose={() => setCmdSheet(false)} onPick={(n) => { setCmdSheet(false); setText('/' + n + ' ') }} />
    </KeyboardAvoidingView>
  )
}
