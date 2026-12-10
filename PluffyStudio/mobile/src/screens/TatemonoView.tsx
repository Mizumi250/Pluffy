// One tatemono: quick actions (the same cards Studio offers for it), lint, and its files. Editing is a plain text editor.
import React, { useEffect, useState } from 'react'
import { ActivityIndicator, ScrollView, View } from 'react-native'
import { api, Problem } from '../api'
import { exportTarget, summary } from '../editorLogic'
import { useNav } from '../nav'
import { useStore } from '../store'
import { space } from '../theme'
import { Banner, Button, Group, PageHeader, Row } from '../ui'
import { bytes } from '../util'

type Lint = { errors: number; warnings: number; problems: Problem[] }

function ProblemRows({ problems }: { problems: Problem[] }) {
  return <>{problems.map((p, i) => (
    <Row key={i} tile={false} chevron={false} icon={p.level === 'error' ? 'circle-x' : 'triangle-alert'} title={`Line ${p.line}`} sub={p.message} lines={4} />
  ))}</>
}

export function TatemonoView({ name }: { name: string }) {
  const st = useStore()
  const nav = useNav()
  const [files, setFiles] = useState<{ path: string; size: number }[] | null>(null)
  const [lint, setLint] = useState<Lint | null>(null)
  const [linting, setLinting] = useState(false)
  const [err, setErr] = useState('')
  const [target, setTarget] = useState<string | null>(null)
  const items = st.menu?.items ?? []
  const quick = [['check', 'Check', 'square-check'], ['export', 'Export', 'package'], ['screenshot', 'Screenshot', 'camera'], ['openapi', 'OpenAPI docs', 'book-open']]
    .filter(([id]) => items.some((i) => i.id === id))

  // like Studio: Export starts on Godot, Unity, Unreal or Extension for those kinds of tatemono
  useEffect(() => { if (st.conn) api.readFile(st.conn, name, 'core.tsx').then((r) => setTarget(r.text ? exportTarget(r.text) : null)).catch(() => {}) }, [name, st.conn])
  useEffect(() => { if (st.conn) api.files(st.conn, name).then((r) => setFiles(r.files)).catch((e) => setErr(e.message)) }, [name, st.conn])

  async function runLint() {
    if (!st.conn) return
    setLinting(true); setErr('')
    try { setLint(await api.check(st.conn, name)) } catch (e: any) { setErr(e.message) } finally { setLinting(false) }
  }

  return (
    <View style={{ flex: 1 }}>
      <PageHeader title={name} sub="tatemono" onBack={nav.pop} />
      <ScrollView contentContainerStyle={{ padding: space.md, paddingBottom: space.xl }}>
        {err ? <Banner kind="warn" text={err} /> : null}
        {quick.length ? (
          <Group title="Run on the laptop">
            {quick.map(([id, label, icon]) => <Row key={id} icon={icon} title={label} sub={id === 'export' && target ? `Starts on ${target}` : undefined} onPress={() => nav.push({ k: 'form', id, preset: { t: name, ...(id === 'export' && target ? { target } : {}) } })} />)}
          </Group>
        ) : null}

        <Group title="Problems" sub="The same check as mizumi check, for this tatemono.">
          <Row icon={lint ? (lint.errors ? 'circle-x' : 'circle-check') : 'square-check'} title={lint ? summary(lint) : 'Not checked yet'} tile={false} chevron={false}
            right={linting ? <ActivityIndicator /> : <Button label={lint ? 'Check again' : 'Check now'} full={false} onPress={runLint} style={{ minHeight: 44 }} />} />
          {lint ? <ProblemRows problems={lint.problems} /> : null}
        </Group>

        <Group title="Files">
          {files === null ? <Row title="Loading" tile={false} chevron={false} right={<ActivityIndicator />} />
            : files.map((f) => <Row key={f.path} icon="file-code" tile={false} title={f.path} sub={bytes(f.size)} onPress={() => nav.push({ k: 'editor', name, path: f.path })} />)}
        </Group>
      </ScrollView>
    </View>
  )
}

export { Editor } from './Editor'
