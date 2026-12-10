// Settings: theme (shared with the laptop) and Hana, the one AI. Hana needs a server URL and a model name and no key,
// like Studio's Engine page, so nothing secret ever crosses the Wi-Fi.
import React, { useState } from 'react'
import { ScrollView, Switch, View } from 'react-native'
import { useChat } from '../chat'
import { Input } from '../Input'
import { useNav } from '../nav'
import { useStore } from '../store'
import { space, useTheme } from '../theme'
import { Banner, Button, Group, Icon, Row, Segmented, Sheet, T, TabScreen } from '../ui'

function HanaEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const chat = useChat()
  const [server, setServer] = useState('')
  const [model, setModel] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  React.useEffect(() => { if (open) { setServer(chat.hana?.server ?? ''); setModel(chat.hana?.model ?? 'hana-v1'); setMsg(null) } }, [open])      // eslint-disable-line react-hooks/exhaustive-deps

  async function test() {
    setMsg({ ok: true, text: 'Testing...' })
    const r = await chat.testAi({ id: chat.hana?.id ?? 'hana', kind: 'pluffy', baseUrl: server, model })
    setMsg({ ok: r.ok, text: r.message })
  }
  async function save() {
    setBusy(true)
    const e = await chat.saveHana(server, model)
    setBusy(false)
    if (e) setMsg({ ok: false, text: e }); else onClose()
  }
  return (
    <Sheet visible={open} onClose={onClose} title="Hana's server" maxH={0.92}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.md, paddingBottom: space.md, gap: space.md }}>
        <T v="caption">Hana runs on your Colab server or a local Ollama. Nothing secret is stored: there are no API keys.</T>
        <Input value={server} onChangeText={setServer} placeholder="https://your-colab-server.example" accessibilityLabel="Hana server URL" keyboardType="url" autoCapitalize="none" autoCorrect={false} code />
        <Input value={model} onChangeText={setModel} placeholder="hana-v1" accessibilityLabel="Model name" autoCapitalize="none" autoCorrect={false} code />
        {msg ? <T style={{ fontSize: 14 }} color={msg.ok ? undefined : 'err'}>{msg.text}</T> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label="Test" icon="zap" onPress={test} style={{ flex: 1, minHeight: 44 }} />
          <Button label="Save" kind="primary" busy={busy} onPress={save} style={{ flex: 1, minHeight: 44 }} />
        </View>
      </ScrollView>
    </Sheet>
  )
}

export function Settings() {
  const { pref } = useTheme()
  const st = useStore()
  const chat = useChat()
  const nav = useNav()
  const [editor, setEditor] = useState(false)

  return (
    <TabScreen title="Settings">
      {st.link !== 'online' ? <Banner kind="warn" text={`Can't reach ${st.active?.name ?? 'the laptop'}. Theme still works; AI settings need the laptop.`} action={{ label: 'Retry', onPress: st.refresh }} /> : null}

      <Group title="Appearance" footer={st.studio ? 'Light and dark are shared with Pluffy Studio: change one and the other follows.' : 'Open Pluffy Studio to share the theme with the laptop.'}>
        <View style={{ padding: space.md }}>
          <Segmented value={pref} onChange={st.setTheme} options={[{ v: 'auto', label: 'Match laptop' }, { v: 'light', label: 'Light' }, { v: 'dark', label: 'Dark' }]} />
        </View>
      </Group>

      <Group title="Hana" sub={chat.health ? (chat.health.ok ? 'Online' : 'Offline') : undefined}>
        <Row icon="bot" title="Hana's server" sub={chat.hana ? chat.hana.server : 'Loading'} disabled={!chat.ais} onPress={() => setEditor(true)} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: space.md }}>
          <Icon name="shield-check" size={22} />
          <View style={{ flex: 1 }}>
            <T v="strong">Let Hana edit tatemonos</T>
            <T v="caption" style={{ fontSize: 13 }}>Only inside tatemonos/. It asks you before every change.</T>
          </View>
          <Switch value={chat.agent} onValueChange={chat.toggleAgent} disabled={!chat.ais} trackColor={{ false: '#8884', true: '#f99e9e' }} thumbColor="#fff" accessibilityLabel="Let Hana edit tatemonos" />
        </View>
      </Group>

      <Group>
        <Row icon="laptop" title="Laptop, repo and phones" sub="Status, push and pull, paired phones" onPress={() => nav.setTab('laptop')} />
      </Group>
      <HanaEditor open={editor} onClose={() => setEditor(false)} />
    </TabScreen>
  )
}
