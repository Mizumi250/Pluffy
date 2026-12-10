import React, { useState } from 'react'
import { ActivityIndicator, Pressable, View } from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { ChatProvider, useChat } from './src/chat'
import { NavProvider, Page, Tab, useNav } from './src/nav'
import { StoreProvider, useStore } from './src/store'
import { ThemeProvider, space, useTheme } from './src/theme'
import { Icon, Row, Sheet, T } from './src/ui'
import { Blossom } from './src/Blossom'
import { Chat } from './src/screens/Chat'
import { Connect } from './src/screens/Connect'
import { Tasks } from './src/screens/Tasks'
import { TaskView } from './src/screens/TaskView'
import { Terminals, TermView } from './src/screens/Terminals'
import { Commands } from './src/screens/Commands'
import { FormScreen } from './src/screens/FormScreen'
import { Settings } from './src/screens/Settings'
import { Tatemonos } from './src/screens/Tatemonos'
import { Editor, TatemonoView } from './src/screens/TatemonoView'
import { Laptop } from './src/screens/Laptop'

const PRIMARY_TABS: { k: Tab; label: string; icon: string }[] = [
  { k: 'chat', label: 'Home', icon: 'house' },
  { k: 'tatemonos', label: 'Tatemonos', icon: 'building-2' },
  { k: 'commands', label: 'Commands', icon: 'list-tree' },
  { k: 'terminals', label: 'Terminal', icon: 'square-terminal' },
]

const MORE_SCREENS: { k: Tab | 'new'; label: string; icon: string }[] = [
  { k: 'new', label: 'New Tatemono', icon: 'plus' },
  { k: 'tasks', label: 'Tasks', icon: 'list-checks' },
  { k: 'laptop', label: 'Engine', icon: 'laptop' },
  { k: 'settings', label: 'Settings', icon: 'settings' },
]

function BottomNavigation() {
  const { c, mode } = useTheme()
  const st = useStore()
  const nav = useNav()
  const chat = useChat()
  const insets = useSafeAreaInsets()
  const [more, setMore] = useState(false)
  const running = st.tasks.filter((t) => t.status === 'running').length
  const moreItems = MORE_SCREENS.filter((item) => item.k !== 'new' || st.menu?.items.some((menuItem) => menuItem.id === 'new'))
  const moreActive = !PRIMARY_TABS.some((item) => item.k === nav.tab)
  const openItem = (key: Tab | 'new') => {
    setMore(false)
    if (key === 'new') nav.push({ k: 'form', id: 'new' })
    else nav.setTab(key)
  }

  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingTop: 6, paddingBottom: Math.max(insets.bottom, 8), borderTopWidth: 1, borderColor: c.line, backgroundColor: c.surface }}>
        {PRIMARY_TABS.map((item) => {
          const active = nav.tab === item.k
          const badge = item.k === 'chat' && chat.st.approvals.length > 0
          return (
            <Pressable key={item.k} accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{ selected: active }} onPress={() => nav.setTab(item.k)}
              style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: active ? c.primarySoft : pressed ? c.chip : 'transparent' })}>
              <Icon name={item.icon} size={21} color={active ? c.primaryPress : c.ink} />
              <T numberOfLines={1} style={{ fontSize: 11, lineHeight: 15, fontWeight: active ? '700' : '500' }}>{item.label}</T>
              {badge ? <View style={{ position: 'absolute', top: 4, right: 14, width: 9, height: 9, borderRadius: 5, backgroundColor: c.err, borderWidth: 1, borderColor: c.surface }} /> : null}
            </Pressable>
          )
        })}
        <Pressable accessibilityRole="tab" accessibilityLabel="More screens and settings" accessibilityState={{ selected: moreActive }} onPress={() => setMore(true)}
          style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: moreActive ? c.primarySoft : pressed ? c.chip : 'transparent' })}>
          <Icon name="ellipsis" size={21} color={moreActive ? c.primaryPress : c.ink} />
          <T numberOfLines={1} style={{ fontSize: 11, lineHeight: 15, fontWeight: moreActive ? '700' : '500' }}>More</T>
          {running > 0 ? <View style={{ position: 'absolute', top: 4, right: 14, width: 9, height: 9, borderRadius: 5, backgroundColor: c.primary, borderWidth: 1, borderColor: c.surface }} /> : null}
        </Pressable>
      </View>
      <Sheet visible={more} onClose={() => setMore(false)} title="More">
        <View style={{ paddingHorizontal: space.md, paddingBottom: space.md }}>
          {moreItems.map((item) => <Row key={item.k} title={item.label} icon={item.icon} tile={false} onPress={() => openItem(item.k)} />)}
          <View style={{ height: 1, backgroundColor: c.line, marginVertical: space.sm }} />
          <Row title={mode === 'dark' ? 'Light appearance' : 'Dark appearance'} sub="Change the Studio theme" icon={mode === 'dark' ? 'sun' : 'moon'} tile={false}
            onPress={() => st.setTheme(mode === 'dark' ? 'light' : 'dark')} />
        </View>
      </Sheet>
    </>
  )
}

function ApprovalPill() {
  const { c } = useTheme()
  const nav = useNav()
  const chat = useChat()
  const insets = useSafeAreaInsets()
  const n = chat.st.approvals.length
  if (!n || nav.tab === 'chat') return null
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: insets.top + 8, alignItems: 'center' }} pointerEvents="box-none">
      <Pressable accessibilityRole="button" accessibilityLabel="The AI is waiting for your approval. Open chat" onPress={() => nav.setTab('chat')}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: c.primary }}>
        <Icon name="shield-check" size={18} color={c.onPrimary} />
        <T style={{ color: c.onPrimary, fontWeight: '700', fontSize: 15 }}>{n === 1 ? 'The AI needs your approval' : `${n} approvals waiting`}</T>
      </Pressable>
    </View>
  )
}

function Toast() {
  const { c } = useTheme()
  const { toast } = useStore()
  const insets = useSafeAreaInsets()
  if (!toast) return null
  return (
    <View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', left: space.md, right: space.md, bottom: insets.bottom + 150, alignItems: 'center' }}>
      <View style={{ backgroundColor: c.ink, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12, maxWidth: 480 }}>
        <T style={{ color: c.bg }}>{toast}</T>
      </View>
    </View>
  )
}

function StartupScreen() {
  const { c } = useTheme()
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, backgroundColor: c.surface }}>
      <View style={{ width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primarySoft }}>
        <Blossom size={30} />
      </View>
      <T v="caption" style={{ marginTop: space.md, fontSize: 11, fontWeight: '700', letterSpacing: 2 }}>PLUFFY STUDIO</T>
      <T v="h2" style={{ marginTop: space.md, textAlign: 'center' }}>Getting your studio ready</T>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'relative', height: 112, width: 190, alignItems: 'center', overflow: 'hidden', marginTop: space.md }}>
        <View style={{ position: 'absolute', top: 10, width: 84, height: 42, borderTopLeftRadius: 42, borderTopRightRadius: 42, backgroundColor: c.primary }} />
        <View style={{ position: 'absolute', top: 52, left: 0, right: 0, height: 2, backgroundColor: c.surface }} />
        <View style={{ position: 'absolute', top: 62, width: 130, height: 36, borderRadius: 65, backgroundColor: 'rgba(249,158,158,0.14)' }} />
        <View style={{ position: 'absolute', top: 70, width: 180, height: 38, borderRadius: 90, backgroundColor: 'rgba(249,158,158,0.08)' }} />
      </View>
      <ActivityIndicator size="small" color={c.primaryPress} style={{ marginTop: space.sm }} />
      <T v="caption" accessibilityLiveRegion="polite" style={{ marginTop: space.sm }}>Restoring your saved connections…</T>
    </View>
  )
}

function Shell() {
  const { c } = useTheme()
  const st = useStore()
  const nav = useNav()
  if (!st.ready) return <StartupScreen />
  if (st.connecting) return <Connect />
  const body = { chat: <Chat />, terminals: <Terminals />, tasks: <Tasks />, commands: <Commands />, tatemonos: <Tatemonos />, laptop: <Laptop />, settings: <Settings /> }[nav.tab]
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flex: 1 }}>
        {body}
        {nav.stack.map((r, i) => (
          <Page key={i}>
            {r.k === 'task' ? <TaskView id={r.id} />
              : r.k === 'term' ? <TermView id={r.id} />
              : r.k === 'form' ? <FormScreen id={r.id} preset={r.preset} />
              : r.k === 'tatemono' ? <TatemonoView name={r.name} />
              : <Editor name={r.name} path={r.path} />}
          </Page>
        ))}
      </View>
      <BottomNavigation />
      <ApprovalPill />
      <Toast />
    </View>
  )
}

function Bar() { const { mode } = useTheme(); return <StatusBar style={mode === 'dark' ? 'light' : 'dark'} /> }

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <StoreProvider>
          <NavProvider>
            <ChatProvider>
              <Bar />
              <Shell />
            </ChatProvider>
          </NavProvider>
        </StoreProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  )
}
