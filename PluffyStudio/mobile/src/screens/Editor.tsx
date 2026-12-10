// The phone's version of Studio's tatemono editor, with the same features: live problems (the engine's own linter),
// a block timeline you tap to jump, Add block, quick fixes, a backend picker, auto-save, file tabs, and a reload
// when the laptop changes the file. The text box stays uncontrolled so a 30 KB file stays smooth while typing.
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { api, ApiError, Block, CatalogBlock, Fix, Plan, Problem } from '../api'
import { applyEdits, lineStart, remoteChanged, saveState, summary } from '../editorLogic'
import { Input } from '../Input'
import { useNav } from '../nav'
import { useStore } from '../store'
import { mono, radius, space, useTheme } from '../theme'
import { Banner, Button, Group, Icon, PageHeader, Row, Segmented, Sheet, T } from '../ui'

type Lint = { errors: number; warnings: number; problems: Problem[] }
const FALLBACK = [{ k: 'auto', label: 'Auto' }, { k: 'php', label: 'php' }, { k: 'ts', label: 'ts' }, { k: 'py', label: 'py' }, { k: 'java', label: 'java' }, { k: 'cs', label: 'cs' }, { k: 'go', label: 'go' }, { k: 'rs', label: 'rs' }]

function Chip({ label, icon, on, onPress }: { label: string; icon?: string; on?: boolean; onPress: () => void }) {
  const { c } = useTheme()
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress}
      style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 6, marginRight: space.sm, backgroundColor: on ? c.primary : pressed ? c.chipPress : c.chip })}>
      {icon ? <Icon name={icon} size={16} color={on ? c.onPrimary : c.ink} /> : null}
      <Text numberOfLines={1} style={{ color: on ? c.onPrimary : c.ink, fontSize: 14, fontWeight: on ? '700' : '500' }}>{label}</Text>
    </Pressable>
  )
}

export function Editor({ name, path: first }: { name: string; path: string }) {
  const { c } = useTheme()
  const st = useStore()
  const nav = useNav()
  const [path, setPath] = useState(first)
  const [files, setFiles] = useState<{ path: string; size: number }[]>([])
  const [loaded, setLoaded] = useState<{ text: string; key: number } | null>(null)
  const [note, setNote] = useState('')
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [lint, setLint] = useState<Lint | null>(null)
  const [blocks, setBlocks] = useState<Block[]>([])
  const [fixes, setFixes] = useState<Fix[]>([])
  const [remote, setRemote] = useState(false)
  const [autosave, setAutosave] = useState(false)
  const [backend, setBackend] = useState('auto')
  const [backends, setBackends] = useState(FALLBACK)
  const [sheet, setSheet] = useState<'' | 'problems' | 'settings' | 'add'>('')
  const [sel, setSel] = useState<{ start: number; end: number } | undefined>()
  const input = useRef<{ focus: () => void } | null>(null)   // typed loosely so it works across React Native versions
  const text = useRef(''); const base = useRef(''); const mtime = useRef(0); const ignored = useRef(0)
  const dirtyRef = useRef(false); dirtyRef.current = dirty
  const autoRef = useRef(false); autoRef.current = autosave
  const backendRef = useRef('auto'); backendRef.current = backend
  const token = useRef(0); const lintTimer = useRef<any>(0); const saveTimer = useRef<any>(0)
  const core = path === 'core.tsx'

  // preferences, shared in spirit with Studio (pluffy.autosave, pluffy.backend)
  useEffect(() => {
    AsyncStorage.getItem('pluffy.autosave').then((v) => setAutosave(v === '1')).catch(() => {})
    AsyncStorage.getItem('pluffy.backend').then((v) => v && setBackend(v)).catch(() => {})
  }, [])
  useEffect(() => {
    if (!st.conn) return
    api.editorInfo(st.conn).then((r) => r.backends?.length && setBackends(r.backends)).catch(() => {})
    api.files(st.conn, name).then((r) => setFiles(r.files)).catch(() => {})
  }, [st.conn, name])

  const refresh = useCallback(async (t: string) => {
    if (!st.conn) return
    const my = ++token.current
    try {
      const [l, o] = await Promise.all([api.lint(st.conn, name, t, backendRef.current === 'auto' ? null : backendRef.current), api.outline(st.conn, name, t)])
      if (my !== token.current) return
      setLint(l); setBlocks(o.blocks)
      const f = l.problems.length ? (await api.fixes(st.conn, name, t, l.problems)).fixes : []
      if (my === token.current) setFixes(f)
    } catch { /* offline: keep what was shown */ }
  }, [st.conn, name])

  async function load(p = path, quiet = false) {
    if (!st.conn) return
    setNote('')
    try {
      const r = await api.readFile(st.conn, name, p)
      if (r.binary || r.text === undefined) { setLoaded(null); setNote(r.tooBig ? 'This file is too big to edit on the phone.' : 'This is not a text file.'); return }
      text.current = r.text; base.current = r.text; mtime.current = r.mtime; ignored.current = 0
      setDirty(false); setRemote(false); setLoaded({ text: r.text, key: Date.now() })
      if (p === 'core.tsx') refresh(r.text); else { setLint(null); setBlocks([]); setFixes([]) }
      if (quiet) st.say('Reloaded: the laptop changed this file')
    } catch (e: any) { setNote(e.message) }
  }
  useEffect(() => { load() }, [name, st.conn])

  async function save(auto = false, force = false) {
    if (!st.conn || saving) return false
    setSaving(true)
    try {
      const sent = text.current
      const r = await api.writeFile(st.conn, name, path, sent, force ? undefined : mtime.current)
      mtime.current = r.mtime; base.current = sent; setDirty(sent !== text.current)
      if (!auto) st.say('Saved to the laptop')
      return true
    } catch (e: any) {
      if (e instanceof ApiError && e.status === 409) {
        if (auto) setRemote(true)
        else Alert.alert('This file changed on the laptop', 'Someone saved it there after you opened it here.', [
          { text: 'Cancel', style: 'cancel' }, { text: 'Reload (lose my edits)', style: 'destructive', onPress: () => load() }, { text: 'Overwrite', onPress: () => save(false, true) },
        ])
      } else if (!auto) Alert.alert('Could not save', e.message)
      return false
    } finally { setSaving(false) }
  }

  // called after any edit: live problems after a short pause (core.tsx), auto-save after a longer one
  function touched() {
    if (core) { clearTimeout(lintTimer.current); lintTimer.current = setTimeout(() => refresh(text.current), 400) }
    if (autoRef.current) { clearTimeout(saveTimer.current); saveTimer.current = setTimeout(() => { if (dirtyRef.current) save(true) }, 1200) }
  }
  function replaceText(t: string) {
    text.current = t; setDirty(t !== base.current); setLoaded({ text: t, key: Date.now() }); touched()
  }
  useEffect(() => () => { clearTimeout(lintTimer.current); clearTimeout(saveTimer.current) }, [])

  // leaving with unsaved edits
  useEffect(() => {
    nav.setGuard(() => {
      if (!dirty) return true
      Alert.alert('Discard your edits?', 'This file has changes that are not saved to the laptop.', [
        { text: 'Keep editing', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: nav.popForce },
      ])
      return false
    })
    return () => nav.setGuard(null)
  }, [dirty])

  // the laptop (the CLI, an AI, VS Code or Studio) may change the file while it is open here
  useEffect(() => {
    if (!st.conn || !loaded) return
    const id = setInterval(async () => {
      if (saving) return
      try {
        const r = await api.stat(st.conn!, name, path)
        if (!remoteChanged(mtime.current, r.mtime) || r.mtime === ignored.current) return
        if (dirtyRef.current) setRemote(true); else load(path, true)
      } catch { /* offline */ }
    }, 4000)
    return () => clearInterval(id)
  }, [st.conn, name, path, loaded, saving])

  function openFile(p: string) {
    if (p === path) return
    const go = () => { clearTimeout(lintTimer.current); clearTimeout(saveTimer.current); setPath(p); setLoaded(null); setLint(null); setBlocks([]); setFixes([]); load(p) }
    if (!dirty) return go()
    Alert.alert('This file has unsaved edits', undefined, [
      { text: 'Keep editing', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: go },
      { text: 'Save and switch', onPress: async () => { if (await save(false)) go() } },
    ])
  }
  function jump(line: number) {
    const o = lineStart(text.current, line)
    setSel({ start: o, end: o }); input.current?.focus(); setTimeout(() => setSel(undefined), 500)
  }
  function applyFix(f: Fix) { setSheet(''); replaceText(applyEdits(text.current, f.edits)) }
  function applyPlan(p: Plan) {
    setSheet(''); replaceText(text.current.slice(0, p.trimmedLength) + p.insertion)
    setTimeout(() => { const o = text.current.length; setSel({ start: o, end: o }); input.current?.focus(); setTimeout(() => setSel(undefined), 500) }, 350)
  }
  const pick = (k: 'autosave' | 'backend', v: string) => {
    if (k === 'autosave') { setAutosave(v === '1'); AsyncStorage.setItem('pluffy.autosave', v).catch(() => {}); if (v === '1' && dirty) save(true) }
    else { setBackend(v); backendRef.current = v; AsyncStorage.setItem('pluffy.backend', v).catch(() => {}); if (core) refresh(text.current) }
  }

  const sub = lint && core ? `${saveState({ dirty, saving, autosave })}. ${summary(lint)}` : saveState({ dirty, saving, autosave })
  return (
    <View style={{ flex: 1 }}>
      <PageHeader title={path} sub={sub} onBack={nav.pop}
        right={<View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Editor settings" onPress={() => setSheet('settings')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="settings" size={22} /></Pressable>
          <Button label="Save" kind="primary" full={false} onPress={() => save()} busy={saving} disabled={!dirty || st.link !== 'online'} style={{ minHeight: 44, marginRight: 4 }} />
        </View>} />

      {files.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.md, paddingTop: space.sm }} keyboardShouldPersistTaps="handled">
          {files.filter((f) => f.size < 1048576).slice(0, 40).map((f) => <Chip key={f.path} label={f.path} icon={f.path === path && dirty ? 'pencil' : 'file-code'} on={f.path === path} onPress={() => openFile(f.path)} />)}
        </ScrollView>
      ) : null}
      {core ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.md, paddingTop: space.sm }} keyboardShouldPersistTaps="handled" accessibilityLabel="Blocks in this file">
          <Chip label="Add block" icon="plus" onPress={() => setSheet('add')} />
          {blocks.map((b, i) => <Chip key={`${b.tag}${i}`} label={b.tag} onPress={() => jump(b.line)} />)}
        </ScrollView>
      ) : null}

      {remote ? (
        <View style={{ paddingHorizontal: space.md, paddingTop: space.sm, gap: space.sm }}>
          <Banner kind="warn" text="This file changed on the laptop while you were editing." action={{ label: 'Reload', onPress: () => load() }} />
          <Button label="Keep mine" onPress={() => { setRemote(false); api.stat(st.conn!, name, path).then((r) => { ignored.current = r.mtime }).catch(() => {}) }} />
        </View>
      ) : null}
      {note ? <View style={{ padding: space.md }}><Banner kind="warn" text={note} action={{ label: 'Retry', onPress: () => load() }} /></View> : null}
      {!loaded && !note ? <ActivityIndicator color={c.muted} style={{ margin: space.xl }} /> : null}
      {loaded ? (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <TextInput ref={input as any} key={loaded.key} multiline defaultValue={loaded.text} selection={sel}
            onChangeText={(t) => { text.current = t; setDirty(t !== base.current); touched() }}
            autoCapitalize="none" autoCorrect={false} spellCheck={false} scrollEnabled textAlignVertical="top" selectionColor={c.primary} accessibilityLabel={`Contents of ${path}`}
            style={{ flex: 1, margin: space.md, marginBottom: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: c.surface, color: c.ink, fontFamily: mono, fontSize: 14, lineHeight: 21 }} />
          {core && lint ? (
            <View style={{ paddingHorizontal: space.md, paddingBottom: space.md }}>
              <Button label={lint.problems.length ? `${summary(lint)}. Show` : 'No problems'} icon={lint.errors ? 'circle-x' : lint.warnings ? 'triangle-alert' : 'circle-check'} onPress={() => lint.problems.length && setSheet('problems')} />
            </View>
          ) : null}
        </KeyboardAvoidingView>
      ) : null}

      <Sheet visible={sheet === 'problems'} onClose={() => setSheet('')} title="Problems">
        <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ paddingHorizontal: space.md }}>
          <Group>
            {(lint?.problems ?? []).map((p, i) => {
              const fx = fixes.find((f) => f.issue === i)
              return <Row key={i} tile={false} chevron={false} icon={p.level === 'error' ? 'circle-x' : 'triangle-alert'} title={`Line ${p.line}`} sub={p.message} lines={4}
                onPress={() => { setSheet(''); jump(p.line) }} right={fx ? <Button label="Fix" full={false} onPress={() => applyFix(fx)} style={{ minHeight: 44 }} /> : undefined} />
            })}
          </Group>
          {fixes.length ? <T v="caption" style={{ marginTop: space.sm }}>Fix applies: {fixes.map((f) => f.title).join('; ')}.</T> : null}
        </ScrollView>
      </Sheet>

      <Sheet visible={sheet === 'settings'} onClose={() => setSheet('')} title="Editor settings">
        <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ paddingHorizontal: space.md }}>
          <Group title="Auto-save" footer="Saves to the laptop a moment after you stop typing.">
            <View style={{ padding: space.md }}><Segmented options={[{ v: '0', label: 'Off' }, { v: '1', label: 'On' }]} value={autosave ? '1' : '0'} onChange={(v) => pick('autosave', v)} /></View>
          </Group>
          <Group title="Backend to check for" footer="Warns about blocks that have no body for that backend, like the extension setting pluffy.backend. Auto is no backend checks, like mizumi check.">
            {backends.map((b) => <Row key={b.k} tile={false} chevron={false} title={b.label} onPress={() => pick('backend', b.k)} right={backend === b.k ? <Icon name="check" size={20} /> : undefined} />)}
          </Group>
        </ScrollView>
      </Sheet>

      <Sheet visible={sheet === 'add'} onClose={() => setSheet('')} title="Add block" maxH={0.9}>
        {sheet === 'add' && st.conn ? <AddBlock name={name} text={text.current} backend={backend} onApply={applyPlan} /> : <View />}
      </Sheet>
    </View>
  )
}

// Same steps as Studio's Add block dialog and `mizumi block`: pick a block, fill its name, preview, add.
function AddBlock({ name, text, backend, onApply }: { name: string; text: string; backend: string; onApply: (p: Plan) => void }) {
  const st = useStore()
  const [cat, setCat] = useState<CatalogBlock[] | null>(null)
  const [q, setQ] = useState('')
  const [blk, setBlk] = useState<CatalogBlock | null>(null)
  const [variant, setVariant] = useState<string | null>(null)
  const [nm, setNm] = useState('')
  const [extra, setExtra] = useState('')
  const [names, setNames] = useState<string[] | null>(null)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const lv = backend === 'auto' ? null : backend

  useEffect(() => { api.catalog(st.conn!, name, text).then((r) => setCat(r.blocks)).catch((e) => setErr(e.message)) }, [])
  useEffect(() => {
    if (!blk || (blk.variants && !blk.variants.optional && !variant)) return
    if (!blk.name && !blk.composite) return
    api.candidates(st.conn!, name, text, blk.key, variant).then((r) => setNames(r.names)).catch(() => setNames(null))
  }, [blk, variant])

  function choose(b: CatalogBlock) {
    setBlk(b); setPlan(null); setErr(''); setNames(null); setNm(b.name?.def ?? ''); setExtra(b.extra?.def ?? '')
    setVariant(b.variants ? (b.variants.backend && lv && b.variants.list.includes(lv) ? lv : b.variants.optional ? null : b.variants.list.length === 1 ? b.variants.list[0] : null) : null)
  }
  async function preview(all = false) {
    if (!blk) return
    setBusy(true); setErr('')
    try {
      const list = all && names ? names : [blk.name ? nm.trim() || null : null]
      setPlan(await api.plan(st.conn!, name, text, { key: blk.key, variant, names: list, flags: blk.extra && extra.trim() ? { [blk.extra.key]: extra.trim() } : {}, lintVariant: lv }))
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }

  if (err && !cat) return <View style={{ padding: space.md }}><Banner kind="warn" text={err} /></View>
  if (!cat) return <ActivityIndicator style={{ margin: space.xl }} />

  if (plan) return (
    <ScrollView style={{ maxHeight: 520 }} contentContainerStyle={{ padding: space.md, gap: space.md }} keyboardShouldPersistTaps="handled">
      <Group title="Will add" footer={plan.notes.join(' ')}>{plan.written.map((t) => <Row key={t} tile={false} chevron={false} icon="file-code" title={`@arkzen:${t}`} />)}</Group>
      {plan.fresh.length ? <Banner kind="warn" text={`This adds ${plan.fresh.length} new problem${plan.fresh.length === 1 ? '' : 's'}: ${plan.fresh.slice(0, 3).join(' ')}`} /> : <Banner text="No new problems." />}
      <Button label="Add to file" kind="primary" onPress={() => onApply(plan)} />
      <Button label="Back" onPress={() => setPlan(null)} />
    </ScrollView>
  )

  if (blk) return (
    <ScrollView style={{ maxHeight: 520 }} contentContainerStyle={{ padding: space.md, gap: space.md }} keyboardShouldPersistTaps="handled">
      <T v="strong">{blk.key}</T><T v="caption">{blk.sub}</T>
      {blk.variants ? <Group title="Variant">{blk.variants.list.map((v) => <Row key={v} tile={false} chevron={false} title={blk.variants!.labels?.[v] ?? v} onPress={() => setVariant(variant === v && blk.variants!.optional ? null : v)} right={variant === v ? <Icon name="check" size={20} /> : undefined} />)}</Group> : null}
      {blk.name ? (
        <View style={{ gap: space.sm }}>
          <T v="strong">{blk.name.prompt}</T>
          {blk.name.choices ? <Group>{blk.name.choices.map((n) => <Row key={n} tile={false} chevron={false} title={n} onPress={() => setNm(n)} right={nm === n ? <Icon name="check" size={20} /> : undefined} />)}</Group>
            : <>
              {names?.length ? <Group title="Suggested">{names.slice(0, 12).map((n) => <Row key={n} tile={false} chevron={false} title={n} onPress={() => setNm(n)} right={nm === n ? <Icon name="check" size={20} /> : undefined} />)}</Group> : null}
              <Input value={nm} onChangeText={setNm} placeholder={blk.name.def || 'name'} autoCapitalize="none" autoCorrect={false} accessibilityLabel={blk.name.prompt} />
            </>}
        </View>
      ) : null}
      {blk.extra ? <View style={{ gap: space.sm }}><T v="strong">{blk.extra.prompt}</T><Input value={extra} onChangeText={setExtra} placeholder={blk.extra.def} autoCapitalize="none" autoCorrect={false} accessibilityLabel={blk.extra.prompt} /></View> : null}
      {err ? <Banner kind="warn" text={err} /> : null}
      <Button label="Preview" kind="primary" busy={busy} disabled={!!blk.variants && !blk.variants.optional && !variant} onPress={() => preview()} />
      {blk.composite && names && names.length > 1 ? <Button label={`Preview all ${names.length}`} onPress={() => preview(true)} /> : null}
      <Button label="Back" onPress={() => setBlk(null)} />
    </ScrollView>
  )

  const needle = q.trim().toLowerCase()
  const list = cat.filter((b) => !needle || `${b.key} ${b.group} ${b.sub}`.toLowerCase().includes(needle)).slice(0, 60)
  return (
    <View style={{ padding: space.md, gap: space.sm }}>
      <Input value={q} onChangeText={setQ} placeholder={`Search ${cat.length} blocks`} autoCapitalize="none" autoCorrect={false} accessibilityLabel="Search blocks" />
      <ScrollView style={{ maxHeight: 420 }} keyboardShouldPersistTaps="handled">
        <Group>{list.map((b) => <Row key={b.key} tile={false} icon="file-code" title={b.key} sub={b.problem ?? b.sub} disabled={!!b.problem} onPress={() => choose(b)} />)}</Group>
      </ScrollView>
    </View>
  )
}
