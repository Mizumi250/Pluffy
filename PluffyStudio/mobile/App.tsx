import React from 'react'
import { Pressable, View } from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { ChatProvider, useChat } from './src/chat'
import { NavProvider, Page, Tab, useNav } from './src/nav'
import { Radial, RadialItem } from './src/Radial'
import { StoreProvider, useStore } from './src/store'
import { ThemeProvider, space, useTheme } from './src/theme'
import { Icon, T } from './src/ui'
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

// Same order and icons as Studio's rail beside Hana: Mizumi commands, Tatemonos, New tatemono, Home, Terminal,
// Engine. The phone's own pages (Tasks, Laptop, Settings) follow. Studio's Phone and Extensions pages are laptop-only.
const SCREENS: { k: Tab | 'new'; label: string; icon: string }[] = [
  { k: 'commands', label: 'Mizumi commands', icon: 'list-tree' },
  { k: 'tatemonos', label: 'Tatemonos', icon: 'building-2' },
  { k: 'new', label: 'New tatemono', icon: 'plus' },
  { k: 'chat', label: 'Home', icon: 'house' },
  { k: 'terminals', label: 'Terminal', icon: 'square-terminal' },
  { k: 'tasks', label: 'Tasks', icon: 'list-checks' },
  { k: 'laptop', label: 'Engine', icon: 'laptop' },
  { k: 'settings', label: 'Settings', icon: 'settings' },
]

// The circle menu on the right edge replaces the bottom tab bar.
function Menu() {
  const { mode } = useTheme()
  const st = useStore()
  const nav = useNav()
  const chat = useChat()
  const running = st.tasks.filter((t) => t.status === 'running').length
  const items: RadialItem[] = [
    ...SCREENS.filter((s) => s.k !== 'new' || st.menu?.items.some((i: any) => i.id === 'new')).map((s) => ({ ...s, badge: (s.k === 'chat' && chat.st.approvals.length > 0) || (s.k === 'tasks' && running > 0) })),
    { k: 'theme', label: mode === 'dark' ? 'Light mode' : 'Dark mode', icon: mode === 'dark' ? 'sun' : 'moon' },
  ]
  return <Radial items={items} current={nav.tab} alert={chat.st.approvals.length > 0 && nav.tab !== 'chat'}
    onSelect={(k) => { if (k === 'theme') st.setTheme(mode === 'dark' ? 'light' : 'dark'); else if (k === 'new') nav.push({ k: 'form', id: 'new' }); else nav.setTab(k as Tab) }} />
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
    <View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', left: space.md, right: space.md + 40, bottom: insets.bottom + 150, alignItems: 'center' }}>
      <View style={{ backgroundColor: c.ink, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12, maxWidth: 480 }}>
        <T style={{ color: c.bg }}>{toast}</T>
      </View>
    </View>
  )
}

function Shell() {
  const { c } = useTheme()
  const st = useStore()
  const nav = useNav()
  if (!st.ready) return <View style={{ flex: 1, backgroundColor: c.bg }} />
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
      <Menu />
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
