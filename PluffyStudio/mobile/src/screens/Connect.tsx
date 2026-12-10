// Entry point: pair this phone with a laptop.
import React, { useEffect, useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { api, normalizeAddress } from '../api'
import { Blossom } from '../Blossom'
import { Input } from '../Input'
import { useStore } from '../store'
import { space, useTheme } from '../theme'
import { Button, Group, Icon, Row, T } from '../ui'

type Probe = { state: 'idle' | 'checking' | 'found' | 'none'; name?: string; msg?: string }

export function Connect() {
  const { c } = useTheme()
  const st = useStore()
  const insets = useSafeAreaInsets()
  const [addr, setAddr] = useState('')
  const [pin, setPin] = useState('')
  const [probe, setProbe] = useState<Probe>({ state: 'idle' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const n = normalizeAddress(addr)

  useEffect(() => {
    if (!n) { setProbe({ state: 'idle' }); return }
    setProbe({ state: 'checking' })
    let dead = false
    const t = setTimeout(async () => {
      try { const r = await api.ping(n.base, 4000); if (!dead) setProbe({ state: 'found', name: r.name }) }
      catch (e: any) { if (!dead) setProbe({ state: 'none', msg: e.message }) }
    }, 600)
    return () => { dead = true; clearTimeout(t) }
  }, [n?.base])

  async function pair() {
    setErr(''); setBusy(true)
    try { await st.pair(addr, pin) } catch (e: any) { setErr(e.message ?? 'Could not pair.') } finally { setBusy(false) }
  }
  const ready = !!n && pin.replace(/\s/g, '').length === 6

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.md, paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.xl }}>
          <View style={{ width: '100%', maxWidth: 480, alignSelf: 'center' }}>
            <View style={{ marginHorizontal: -space.md, marginBottom: space.lg, paddingHorizontal: space.md, paddingTop: space.md, paddingBottom: space.lg, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, backgroundColor: c.surface }}>
              <View style={{ alignItems: 'center' }}>
                <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Blossom size={25} />
                </View>
                <T v="caption" style={{ marginTop: space.sm, fontSize: 11, fontWeight: '700', letterSpacing: 2 }}>PLUFFY STUDIO</T>
                <T v="title" accessibilityRole="header" style={{ marginTop: space.sm, textAlign: 'center', fontSize: 28, lineHeight: 34 }}>
                  Your studio, wherever you are.
                </T>
                <T v="caption" style={{ marginTop: space.sm, maxWidth: 320, textAlign: 'center' }}>
                  Connect your laptop to bring your projects along.
                </T>
                <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'relative', height: 184, width: '100%', alignItems: 'center', overflow: 'hidden', marginTop: space.sm }}>
                  <View style={{ position: 'absolute', top: 20, width: 120, height: 60, borderTopLeftRadius: 60, borderTopRightRadius: 60, backgroundColor: c.primary }} />
                  <View style={{ position: 'absolute', top: 80, left: 0, right: 0, height: 2, backgroundColor: c.surface }} />
                  <View style={{ position: 'absolute', top: 94, width: 160, height: 56, borderRadius: 80, backgroundColor: 'rgba(249,158,158,0.16)' }} />
                  <View style={{ position: 'absolute', top: 106, width: 210, height: 60, borderRadius: 105, backgroundColor: 'rgba(249,158,158,0.09)' }} />
                </View>
              </View>
            </View>

            {st.laptops.length ? (
              <Group title="Saved laptops" sub="Tap one to reconnect." style={{ marginBottom: space.lg }}>
                {st.laptops.map((l) => (
                  <Row key={l.id} icon="laptop" title={l.name} sub={l.display} subMono onPress={() => st.select(l.id)}
                    right={<Button label="Forget" kind="plain" full={false} onPress={() => st.forget(l.id)} style={{ minHeight: 44 }} />} chevron={false} />
                ))}
              </Group>
            ) : null}

            <Group title="1  Start the bridge" sub="In a terminal opened in the Pluffy folder.">
              <Row icon="square-terminal" title="Run this command" sub="node mizumi.js bridge" subMono lines={1} />
            </Group>

            <Group title="2  Pair this phone" sub="Enter the address and one-time PIN printed by the bridge.">
              <View style={{ padding: space.md }}>
                <T v="strong" style={{ marginBottom: space.sm }}>Laptop address</T>
                <Input value={addr} onChangeText={setAddr} placeholder="192.168.1.20:7471" keyboardType="url" code accessibilityLabel="Laptop address" />
                <View style={{ minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: space.sm }}>
                  {probe.state === 'checking' ? <><ActivityIndicator size="small" color={c.muted} /><T v="caption">Checking laptop...</T></> : null}
                  {probe.state === 'found' ? <><Icon name="circle-check" size={18} color={c.ok} /><T v="caption" color="ok">Found {probe.name || 'your laptop'}</T></> : null}
                  {probe.state === 'none' ? <><Icon name="triangle-alert" size={18} color={c.warn} /><T v="caption" color="warn" style={{ flex: 1 }} numberOfLines={2}>{probe.msg}</T></> : null}
                </View>
                <T v="caption" style={{ marginTop: 2 }}>Use the same Wi-Fi, or connect both devices to a private network such as Tailscale.</T>

                <T v="strong" style={{ marginTop: space.md, marginBottom: space.sm }}>Pairing PIN</T>
                <Input value={pin} onChangeText={(t) => setPin(t.replace(/[^0-9 ]/g, '').slice(0, 7))} placeholder="000 000" keyboardType="number-pad" code maxLength={7}
                  accessibilityLabel="Six digit pairing PIN" style={{ letterSpacing: 4, fontSize: 20 }} />
                <T v="caption" style={{ marginTop: space.sm }}>One-time PIN. It expires after 10 minutes.</T>

                {err ? (
                  <View accessibilityRole="alert" style={{ flexDirection: 'row', gap: 8, marginTop: space.md, alignItems: 'flex-start' }}>
                    <Icon name="triangle-alert" size={20} color={c.err} /><T color="err" style={{ flex: 1 }}>{err}</T>
                  </View>
                ) : null}
                <Button label="Pair with laptop" kind="primary" onPress={pair} disabled={!ready} busy={busy} style={{ marginTop: space.lg }} />
                {st.active ? <Button label="Cancel" kind="plain" onPress={st.closeConnect} style={{ marginTop: space.sm }} /> : null}
              </View>
            </Group>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  )
}
