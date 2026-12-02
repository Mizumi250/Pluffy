// Settings: theme (shared with the laptop) and the AIs. API keys are typed on the laptop only,
// because a key sent over plain Wi-Fi could be read by others on the network.
import React, { useState } from 'react'
import { Pressable, ScrollView, Switch, View } from 'react-native'
import { AiState } from '../api'
import { useChat } from '../chat'
import { Input } from '../Input'
import { useNav } from '../nav'
import { useStore } from '../store'
import { radius, space, useTheme } from '../theme'
import { Banner, Button, Group, Icon, Row, Segmented, Sheet, T, TabScreen } from '../ui'

type Draft = { id: string; name: string; kind: string; baseUrl: string; model: string; keySet?: boolean; trained?: boolean }

function AiEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { c } = useTheme()
  const chat = useChat()
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [msg, setMsg] = useState<Record<string, { ok: boolean; text: string }>>({})
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const kinds: AiState['kinds'] = chat.ais?.kinds ?? {}

  React.useEffect(() => { if (open) { setDrafts((chat.ais?.list ?? []).map((a) => ({ ...a }))); setMsg({}); setErr('') } }, [open])      // eslint-disable-line react-hooks/exhaustive-deps
  const edit = (i: number, patch: Partial<Draft>) => setDrafts((d) => d.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const changeKind = (i: number, kind: string) => {
    const prev = kinds[drafts[i].kind] ?? { url: '', model: '', label: '', needsKey: false }, next = kinds[kind] ?? { url: '', model: '', label: '', needsKey: false }
    const d = drafts[i]
    edit(i, { kind, baseUrl: !d.baseUrl || d.baseUrl === prev.url ? next.url || '' : d.baseUrl, model: !d.model || d.model === prev.model ? next.model || '' : d.model })
  }

  async function save() {
    setBusy(true)
    const e = await chat.saveAis(drafts.map((d) => ({ id: d.id, name: d.name, kind: d.kind, baseUrl: d.baseUrl, model: d.model, key: '', trained: d.trained })))
    setBusy(false)
    if (e) setErr(e); else onClose()
  }
  async function test(d: Draft) {
    setMsg((m) => ({ ...m, [d.id || d.name]: { ok: true, text: 'Testing...' } }))
    const r = await chat.testAi(d)
    setMsg((m) => ({ ...m, [d.id || d.name]: { ok: r.ok, text: r.message } }))
  }

  return (
    <Sheet visible={open} onClose={onClose} title="Your AIs" maxH={0.92}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.md, paddingBottom: space.md, gap: space.md }}>
        <T v="caption">Keys stay on the laptop. Add or change a key in Studio's chat settings. Here you can change the name, provider, server and model.</T>
        {drafts.map((d, i) => {
          const k = kinds[d.kind]
          const m = msg[d.id || d.name]
          return (
            <View key={(d.id || 'new') + i} style={{ backgroundColor: c.bg, borderRadius: radius.md, padding: space.md, gap: 10 }}>
              <Input value={d.name} onChangeText={(v) => edit(i, { name: v })} placeholder="Name" accessibilityLabel="AI name" />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {Object.entries(kinds).map(([key, v]) => {
                  const on = d.kind === key
                  return (
                    <Pressable key={key} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => changeKind(i, key)} style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 20, justifyContent: 'center', backgroundColor: on ? c.primary : c.chip }}>
                      <T style={{ fontSize: 14, color: on ? c.onPrimary : c.ink, fontWeight: on ? '700' : '500' }}>{v.label.split(' ')[0]}</T>
                    </Pressable>
                  )
                })}
              </View>
              {k?.hint ? <T v="caption" style={{ fontSize: 13 }}>{k.hint}</T> : null}
              <Input value={d.baseUrl} onChangeText={(v) => edit(i, { baseUrl: v })} placeholder="Server URL" accessibilityLabel="Server URL" keyboardType="url" code />
              <Input value={d.model} onChangeText={(v) => edit(i, { model: v })} placeholder="Model name" accessibilityLabel="Model name" code />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icon name={d.keySet ? 'circle-check' : 'circle'} size={18} color={d.keySet ? c.ok : c.muted} />
                <T v="caption" style={{ flex: 1, fontSize: 13 }}>{d.keySet ? 'Key saved on the laptop' : k?.needsKey ? 'No key yet. Add it on the laptop.' : 'No key needed'}</T>
              </View>
              {m ? <T style={{ fontSize: 14, color: m.ok ? c.ink : c.err }}>{m.text}</T> : null}
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button label="Test" icon="zap" onPress={() => test(d)} style={{ flex: 1, minHeight: 44 }} />
                <Button label="Remove" kind="danger" onPress={() => { if (drafts.length <= 1) { setErr('Keep at least one AI.'); return } setDrafts((x) => x.filter((_, j) => j !== i)); setErr('') }} style={{ flex: 1, minHeight: 44 }} />
              </View>
            </View>
          )
        })}
        {err ? <T color="err" style={{ fontSize: 14 }}>{err}</T> : null}
        <Button label="Add an AI" icon="plus" onPress={() => setDrafts((d) => [...d, { id: '', name: 'New AI', kind: 'custom', baseUrl: '', model: '' }])} />
        <Button label="Save" kind="primary" busy={busy} onPress={save} />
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
  const active = chat.ais?.list.find((a) => a.id === chat.ais?.active)

  return (
    <TabScreen title="Settings">
      {st.link !== 'online' ? <Banner kind="warn" text={`Can't reach ${st.active?.name ?? 'the laptop'}. Theme still works; AI settings need the laptop.`} action={{ label: 'Retry', onPress: st.refresh }} /> : null}

      <Group title="Appearance" footer={st.studio ? 'Light and dark are shared with Pluffy Studio: change one and the other follows.' : 'Open Pluffy Studio to share the theme with the laptop.'}>
        <View style={{ padding: space.md }}>
          <Segmented value={pref} onChange={st.setTheme} options={[{ v: 'auto', label: 'Match laptop' }, { v: 'light', label: 'Light' }, { v: 'dark', label: 'Dark' }]} />
        </View>
      </Group>

      <Group title="AI" sub={active ? `${active.name}${chat.health ? `, ${chat.health.ok ? 'online' : 'offline'}` : ''}` : undefined}>
        <Row icon="bot" title="Your AIs" sub={chat.ais ? `${chat.ais.list.length} saved` : 'Loading'} disabled={!chat.ais} onPress={() => setEditor(true)} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: space.md }}>
          <Icon name="shield-check" size={22} />
          <View style={{ flex: 1 }}>
            <T v="strong">Let the AI edit tatemonos</T>
            <T v="caption" style={{ fontSize: 13 }}>Only inside tatemonos/. It asks you before every change.</T>
          </View>
          <Switch value={chat.agent} onValueChange={chat.toggleAgent} disabled={!chat.ais} trackColor={{ false: '#8884', true: '#f99e9e' }} thumbColor="#fff" accessibilityLabel="Let the AI edit tatemonos" />
        </View>
      </Group>

      <Group>
        <Row icon="laptop" title="Laptop, repo and phones" sub="Status, push and pull, paired phones" onPress={() => nav.setTab('laptop')} />
      </Group>
      <AiEditor open={editor} onClose={() => setEditor(false)} />
    </TabScreen>
  )
}
