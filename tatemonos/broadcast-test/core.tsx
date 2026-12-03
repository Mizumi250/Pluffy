/* @arkzen:meta
name: broadcast-test
version: 2.0.0
description: Tests all three realtime channel types end-to-end. Public channel (no auth), private channel (user-scoped), and presence channel (member roster). Each panel is independently testable.
auth: true
*/

/* @arkzen:web:config
toast:
  position: top-right
  duration: 3000
layout:
  guest:
    className: "min-h-screen bg-neutral-50"
  auth:
    className: "min-h-screen bg-neutral-50"
*/

/* @arkzen:database:messages
table: messages
timestamps: true
softDeletes: false
columns:
  id:
    type: integer
    primary: true
    autoIncrement: true
  user_id:
    type: integer
    nullable: true
  content:
    type: string
    length: 500
    nullable: false
  channel_type:
    type: string
    length: 50
    nullable: true
*/

/* @arkzen:api:messages
model: Message
controller: MessageController
prefix: /api/broadcast-test/messages
middleware: []
endpoints:
  index:
    method: GET
    route: /
    description: Get recent messages
    response:
      type: paginated
  store:
    method: POST
    route: /
    description: Send a message and broadcast it on the selected channel type
    type: broadcast
    validation:
      content: required|string|max:500
      channel_type: sometimes|string|max:50
    response:
      type: single
  destroy:
    method: DELETE
    route: /{id}
    description: Delete a message
    response:
      type: message
      value: Message deleted
*/

/* @arkzen:realtime:broadcast-test-public
type: public
*/
/* @arkzen:realtime:broadcast-test-public:end */

/* @arkzen:realtime:message-sent-public
channel: broadcast-test-public
type: public
*/
/* @arkzen:realtime:message-sent-public:end */

/* @arkzen:realtime:broadcast-test.{id}
type: private
*/
/* @arkzen:realtime:broadcast-test.{id}:end */

/* @arkzen:realtime:message-sent-private
channel: broadcast-test.{id}
type: private
*/
/* @arkzen:realtime:message-sent-private:end */

/* @arkzen:realtime:broadcast-test-presence
type: presence
*/
/* @arkzen:realtime:broadcast-test-presence:end */

/* @arkzen:realtime:message-sent-presence
channel: broadcast-test-presence
type: presence
*/
/* @arkzen:realtime:message-sent-presence:end */

/* @arkzen:web:components:shared */

'use client'

import React, { useState, useEffect, useRef, useCallback, memo } from 'react'
import { useRouter } from 'next/navigation'
import { Radio } from 'lucide-react'
import { useAuthStore, setActiveTatemono, arkzenFetch } from '@/arkzen/core/stores/authStore'

if (typeof window !== 'undefined') {
  setActiveTatemono('broadcast-test')
}

const REVERB_HOST   = process.env.NEXT_PUBLIC_REVERB_HOST    ?? 'localhost'
const REVERB_PORT   = process.env.NEXT_PUBLIC_REVERB_PORT    ?? '8080'
const REVERB_SCHEME = process.env.NEXT_PUBLIC_REVERB_SCHEME  ?? 'ws'
const APP_KEY       = process.env.NEXT_PUBLIC_REVERB_APP_KEY ?? 'arkzen-key'

// ── ChannelPanel — top-level memo so it never remounts on parent re-render.
// Defined outside DashboardPage to preserve input focus on mobile (Android keyboard
// dismisses when a component is unmounted/remounted, which happens if Panel is an
// inline const inside a parent that re-renders on every keystroke).
type WsStatus = 'connecting' | 'connected' | 'error'

interface Message {
  id:           number
  content:      string
  channel_type: string | null
  created_at:   string
}

const dot = (s: WsStatus) => ({
  connecting: 'bg-yellow-400',
  connected:  'bg-green-400',
  error:      'bg-red-400',
}[s])

const ChannelPanel = memo(({
  title, badge, badgeColor, description, status, count, msgs, onSend, footer,
}: {
  title: string; badge: string; badgeColor: string; description: string
  status: WsStatus; count: number; msgs: Message[]
  onSend: (value: string) => void
  footer?: React.ReactNode
}) => {
  // Uncontrolled input with ref — keystrokes never bubble up to parent state,
  // so the parent doesn't re-render and the mobile keyboard stays open.
  const inputRef = useRef<HTMLInputElement>(null)

  const handleSend = () => {
    const val = inputRef.current?.value?.trim()
    if (!val) return
    onSend(val)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="bg-white rounded-2xl border border-neutral-100 overflow-hidden">
      <div className="px-5 py-4 border-b border-neutral-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full text-white ${badgeColor}`}>{badge}</span>
            <h2 className="font-semibold text-sm">{title}</h2>
          </div>
          <div className="flex items-center gap-2 text-xs text-neutral-400">
            <div className={`w-1.5 h-1.5 rounded-full ${dot(status)}`} />
            <span>{status}</span>
            <span className="text-neutral-300">·</span>
            <span>{count} received</span>
          </div>
        </div>
        <p className="text-xs text-neutral-400 mt-1">{description}</p>
      </div>

      <div className="px-5 py-3 border-b border-neutral-50 flex gap-2">
        <input
          ref={inputRef}
          className="arkzen-input flex-1 text-sm"
          onKeyDown={e => e.key === 'Enter' && handleSend()}
          placeholder="Type and press Enter..."
        />
        <button className="arkzen-btn text-sm" onClick={handleSend}>Send</button>
      </div>

      {footer && <div className="px-5 py-2 border-b border-neutral-50">{footer}</div>}

      <div className="max-h-48 overflow-y-auto">
        {msgs.length === 0 ? (
          <div className="p-6 text-center text-xs text-neutral-300">No messages yet</div>
        ) : (
          <div className="divide-y divide-neutral-50">
            {msgs.map((m, i) => (
              <div key={i} className="px-5 py-2.5 flex items-start gap-2">
                <p className="text-sm text-neutral-700 flex-1">{m.content}</p>
                <span className="text-xs text-neutral-300 shrink-0">{m.created_at?.slice(11, 19)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
})
ChannelPanel.displayName = 'ChannelPanel' 

/* @arkzen:web:components:shared:end */
/* @arkzen:web:page:login */
/* @arkzen:web:page:layout:guest */
const LoginPage = () => {
  const { login, isLoading } = useAuthStore()
  const [email, setEmail]     = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]     = useState<string | null>(null)

  const handleLogin = async () => {
    setError(null)
    try { await login(email, password) }
    catch (e) { setError(e instanceof Error ? e.message : 'Login failed') }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl border border-neutral-100 shadow-sm p-8 w-full max-w-sm space-y-5">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2"><Radio size={18} /> Broadcast Test</h1>
          <p className="text-sm text-neutral-500 mt-1">Sign in to test all channel types</p>
        </div>
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-sm">{error}</div>
        )}
        <div className="space-y-3">
          <input className="arkzen-input w-full" type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
          <input className="arkzen-input w-full" type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleLogin()} />
        </div>
        <button className="arkzen-btn w-full" onClick={handleLogin} disabled={isLoading}>
          {isLoading ? 'Signing in...' : 'Sign in'}
        </button>
        <p className="text-xs text-center text-neutral-400">
          No account?{' '}
          <a href="/broadcast-test/register" className="text-neutral-700 underline underline-offset-2">Register</a>
        </p>
      </div>
    </div>
  )
}
/* @arkzen:web:page:login:end */

/* @arkzen:web:page:register */
/* @arkzen:web:page:layout:guest */
const RegisterPage = () => {
  const { register, isLoading } = useAuthStore()
  const [name, setName]       = useState('')
  const [email, setEmail]     = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError]     = useState<string | null>(null)

  const handleRegister = async () => {
    setError(null)
    if (password !== confirm) { setError('Passwords do not match'); return }
    try { await register(name, email, password, confirm) }
    catch (e) { setError(e instanceof Error ? e.message : 'Registration failed') }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl border border-neutral-100 shadow-sm p-8 w-full max-w-sm space-y-5">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2"><Radio size={18} /> Broadcast Test</h1>
          <p className="text-sm text-neutral-500 mt-1">Create an account to test private + presence channels</p>
        </div>
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-sm">{error}</div>
        )}
        <div className="space-y-3">
          <input className="arkzen-input w-full" placeholder="Name" value={name} onChange={e => setName(e.target.value)} />
          <input className="arkzen-input w-full" type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
          <input className="arkzen-input w-full" type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} />
          <input className="arkzen-input w-full" type="password" placeholder="Confirm password" value={confirm} onChange={e => setConfirm(e.target.value)} />
        </div>
        <button className="arkzen-btn w-full" onClick={handleRegister} disabled={isLoading}>
          {isLoading ? 'Creating account...' : 'Create account'}
        </button>
        <p className="text-xs text-center text-neutral-400">
          Already have an account?{' '}
          <a href="/broadcast-test/login" className="text-neutral-700 underline underline-offset-2">Sign in</a>
        </p>
      </div>
    </div>
  )
}
/* @arkzen:web:page:register:end */

/* @arkzen:web:page:dashboard */
/* @arkzen:web:page:layout:auth */
const DashboardPage = () => {
  const router = useRouter()
  const { user, logout } = useAuthStore()

  // ── per-channel state ──────────────────────────────────────
  const [publicMsgs,   setPublicMsgs]   = useState<Message[]>([])
  const [privateMsgs,  setPrivateMsgs]  = useState<Message[]>([])
  const [presenceMsgs, setPresenceMsgs] = useState<Message[]>([])
  const [members,      setMembers]      = useState<{id:number;name:string}[]>([])

  const [publicStatus,   setPublicStatus]   = useState<WsStatus>('connecting')
  const [privateStatus,  setPrivateStatus]  = useState<WsStatus>('connecting')
  const [presenceStatus, setPresenceStatus] = useState<WsStatus>('connecting')

  // Input state removed — ChannelPanel uses uncontrolled refs to prevent
  // keyboard dismiss on Android when parent re-renders on keystroke.

  const [publicCount,   setPublicCount]   = useState(0)
  const [privateCount,  setPrivateCount]  = useState(0)
  const [presenceCount, setPresenceCount] = useState(0)

  // one shared raw WS — all three channels multiplexed over a single Reverb connection
  const wsRef            = useRef<WebSocket | null>(null)
  const mountedRef       = useRef(true)
  const reconnectTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  // ── helpers ───────────────────────────────────────────────
  const addMsg = (setter: React.Dispatch<React.SetStateAction<Message[]>>, msg: Message) =>
    setter(prev => [msg, ...prev].slice(0, 50))

  const send = async (channelType: string, content: string, clearFn: () => void) => {
    if (!content.trim()) return
    try {
      await arkzenFetch('/api/broadcast-test/messages', {
        method: 'POST',
        body:   JSON.stringify({ content, channel_type: channelType }),
      })
      clearFn()
    } catch (e) { console.error(e) }
  }

  // ── WebSocket — single connection, three subscriptions ────
  const connectReverb = async (userId: number) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    setPublicStatus('connecting')
    setPrivateStatus('connecting')
    setPresenceStatus('connecting')

    const ws = new WebSocket(`${REVERB_SCHEME}://${REVERB_HOST}:${REVERB_PORT}/app/${APP_KEY}`)
    wsRef.current = ws

    ws.onopen = () => { /* wait for connection_established */ }

    ws.onmessage = async (event) => {
      if (!mountedRef.current) return
      let msg: { event: string; data: unknown; channel?: string }
      try { msg = JSON.parse(event.data) } catch { return }

      // ── connection established → subscribe to all three channels ──
      if (msg.event === 'pusher:connection_established') {
        const connData  = typeof msg.data === 'string' ? JSON.parse(msg.data as string) : msg.data
        const socketId  = (connData as any).socket_id as string

        // 1. public — no auth needed
        ws.send(JSON.stringify({
          event: 'pusher:subscribe',
          data:  { channel: 'broadcast-test-public' },
        }))

        // 2. private — needs HMAC auth
        try {
          const privateAuth = await arkzenFetch('/api/broadcast-test/auth/broadcasting/auth', {
            method: 'POST',
            body:   JSON.stringify({ socket_id: socketId, channel_name: `private-broadcast-test.${userId}` }),
          })
          if (privateAuth.ok) {
            const { auth } = await privateAuth.json()
            ws.send(JSON.stringify({
              event: 'pusher:subscribe',
              data:  { channel: `private-broadcast-test.${userId}`, auth },
            }))
          } else {
            setPrivateStatus('error')
          }
        } catch { setPrivateStatus('error') }

        // 3. presence — needs HMAC auth (same endpoint, different channel name)
        // The backend signs socketId:channelName:channelData and returns both
        // auth + channel_data. We must use the server's channel_data in the
        // subscribe message so Reverb can verify the signature matches.
        try {
          const presenceAuth = await arkzenFetch('/api/broadcast-test/auth/broadcasting/auth', {
            method: 'POST',
            body:   JSON.stringify({
              socket_id:    socketId,
              channel_name: 'presence-broadcast-test-presence',
            }),
          })
          if (presenceAuth.ok) {
            const { auth, channel_data } = await presenceAuth.json()
            ws.send(JSON.stringify({
              event: 'pusher:subscribe',
              data:  {
                channel:      'presence-broadcast-test-presence',
                auth,
                channel_data, // use server-issued channel_data — must match what was signed
              },
            }))
          } else {
            setPresenceStatus('error')
          }
        } catch { setPresenceStatus('error') }
      }

      // ── debug — log every message ─────────────────────────
      console.log('[Reverb RX]', msg.event, msg.channel, msg.data)

      if (msg.event === 'pusher_internal:subscription_succeeded') {
        if (msg.channel === 'broadcast-test-public') setPublicStatus('connected')
        else if (msg.channel?.startsWith('private-broadcast-test.')) setPrivateStatus('connected')
        else if (msg.channel === 'presence-broadcast-test-presence') setPresenceStatus('connected')
      }
      if (msg.event === 'pusher:error') {
        if (msg.channel?.startsWith('private-broadcast-test.')) setPrivateStatus('error')
        else if (msg.channel === 'presence-broadcast-test-presence') setPresenceStatus('error')
      }

      // ── public message ──────────────────────────────────────
      if (msg.event === 'broadcast-test.message-sent-public' || msg.channel === 'broadcast-test-public') {
        const payload = typeof msg.data === 'string' ? JSON.parse(msg.data as string) : msg.data
        addMsg(setPublicMsgs, payload as Message)
        setPublicCount(c => c + 1)
      }

      // ── private message ─────────────────────────────────────
      if (msg.event === 'broadcast-test.message-sent-private') {
        const payload = typeof msg.data === 'string' ? JSON.parse(msg.data as string) : msg.data
        addMsg(setPrivateMsgs, payload as Message)
        setPrivateCount(c => c + 1)
      }

      // ── presence message ────────────────────────────────────
      if (msg.event === 'broadcast-test.message-sent-presence') {
        const payload = typeof msg.data === 'string' ? JSON.parse(msg.data as string) : msg.data
        addMsg(setPresenceMsgs, payload as Message)
        setPresenceCount(c => c + 1)
      }

      // ── presence member joined ──────────────────────────────
      if (msg.event === 'pusher_internal:member_added') {
        const d = typeof msg.data === 'string' ? JSON.parse(msg.data as string) : msg.data
        setMembers(prev => [...prev.filter(m => m.id !== (d as any).user_id), { id: (d as any).user_id, name: (d as any).user_info?.name ?? 'Unknown' }])
      }

      // ── presence member left ────────────────────────────────
      if (msg.event === 'pusher_internal:member_removed') {
        const d = typeof msg.data === 'string' ? JSON.parse(msg.data as string) : msg.data
        setMembers(prev => prev.filter(m => m.id !== (d as any).user_id))
      }

      // ── presence subscription succeeded (initial member list) ──
      if (msg.event === 'pusher_internal:subscription_succeeded' && msg.channel === 'presence-broadcast-test-presence') {
        const d = typeof msg.data === 'string' ? JSON.parse(msg.data as string) : msg.data
        const hash = (d as any).presence?.hash ?? {}
        setMembers(Object.entries(hash).map(([id, info]: [string, any]) => ({ id: Number(id), name: info?.name ?? 'Unknown' })))
      }
    }

    ws.onerror = () => ws.close()

    ws.onclose = () => {
      if (!mountedRef.current) return
      setPublicStatus('error')
      setPrivateStatus('error')
      setPresenceStatus('error')
      reconnectTimeout.current = setTimeout(() => {
        if (mountedRef.current) connectReverb(userId)
      }, 3000)
    }
  }

  useEffect(() => {
    mountedRef.current = true
    if (user?.id) {
      const t = setTimeout(() => { if (mountedRef.current) connectReverb(user.id) }, 50)
      return () => clearTimeout(t)
    }
    return () => {
      mountedRef.current = false
      if (reconnectTimeout.current) clearTimeout(reconnectTimeout.current)
      wsRef.current?.close()
    }
  }, [user?.id])

  const handleLogout = async () => {
    wsRef.current?.close()
    await logout()
    router.refresh()
    router.replace('/broadcast-test/login')
  }

  // ── useCallback send handlers — stable references, won't cause ChannelPanel to re-render
  const sendPublic   = useCallback((val: string) => send('public',   val, () => {}), [user?.id])
  const sendPrivate  = useCallback((val: string) => send('private',  val, () => {}), [user?.id])
  const sendPresence = useCallback((val: string) => send('presence', val, () => {}), [user?.id])

  return (
    <div className="min-h-screen p-8">
      <div className="max-w-2xl mx-auto space-y-6">

        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2"><Radio size={20} /> Broadcast Test</h1>
            <p className="text-sm text-neutral-500 mt-1">
              Signed in as <span className="font-medium">{user?.name}</span>
            </p>
          </div>
          <button className="text-xs text-neutral-400 hover:text-neutral-700" onClick={handleLogout}>
            Sign out
          </button>
        </div>

        {/* ── Public channel ───────────────────────────────── */}
        <ChannelPanel
          title="Public channel"
          badge="public"
          badgeColor="bg-blue-500"
          description="broadcast-test-public · No auth required. All visitors receive these messages."
          status={publicStatus}
          count={publicCount}
          msgs={publicMsgs}
          onSend={sendPublic}
        />

        {/* ── Private channel ──────────────────────────────── */}
        <ChannelPanel
          title="Private channel"
          badge="private"
          badgeColor="bg-purple-500"
          description={`private-broadcast-test.${user?.id} · Only you receive these — HMAC-signed per user.`}
          status={privateStatus}
          count={privateCount}
          msgs={privateMsgs}
          onSend={sendPrivate}
        />

        {/* ── Presence channel ─────────────────────────────── */}
        <ChannelPanel
          title="Presence channel"
          badge="presence"
          badgeColor="bg-green-500"
          description="presence-broadcast-test-presence · Auth + member roster. Open two tabs to see both members."
          status={presenceStatus}
          count={presenceCount}
          msgs={presenceMsgs}
          onSend={sendPresence}
          footer={
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-neutral-400">Online:</span>
              {members.length === 0
                ? <span className="text-xs text-neutral-300">No members yet</span>
                : members.map(m => (
                    <span key={m.id} className="text-xs bg-green-50 text-green-700 px-2 py-0.5 rounded-full border border-green-100">
                      {m.name}
                    </span>
                  ))
              }
            </div>
          }
        />

        <div className="text-xs text-neutral-400 bg-neutral-50 rounded-xl p-4 space-y-1">
          <p><strong>How each type works:</strong></p>
          <p><strong>Public</strong> — open channel, any WebSocket client subscribes freely, no auth handshake.</p>
          <p><strong>Private</strong> — channel name is scoped to your user ID. The backend verifies ownership before subscribing.</p>
          <p><strong>Presence</strong> — like private but also tracks a live member roster, firing member_added / member_removed events.</p>
          <p className="pt-1 text-neutral-300">Make sure the selected backend's realtime service is running. Queued work also requires its queue worker.</p>
        </div>

      </div>
    </div>
  )
}
/* @arkzen:web:page:dashboard:end */

/* @arkzen:native:components:shared */

/* @arkzen:import:expo */
import React, { useState, useEffect, useRef, useCallback } from 'react'
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native'
import { useRouter } from 'expo-router'
import { useAuthStore, setActiveTatemono, arkzenFetch } from '@/arkzen/core/stores/authStore'
import AsyncStorage from '@react-native-async-storage/async-storage'

setActiveTatemono('broadcast-test')

const BACKEND_URL   = process.env.EXPO_PUBLIC_ARKZEN_BACKEND_URL   ?? 'http://localhost:8000'
const REVERB_HOST   = process.env.EXPO_PUBLIC_REVERB_HOST          ?? new URL(BACKEND_URL).hostname
const REVERB_PORT   = process.env.EXPO_PUBLIC_REVERB_PORT          ?? '8080'
const REVERB_SCHEME = process.env.EXPO_PUBLIC_REVERB_SCHEME        ?? 'ws'
const APP_KEY       = process.env.EXPO_PUBLIC_REVERB_APP_KEY       ?? 'arkzen-key'
/* @arkzen:import:expo:end */

/* @arkzen:import:rn */
import React, { useState, useEffect, useRef, useCallback } from 'react'
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native'
import { useAuthStore, setActiveTatemono, arkzenFetch } from '@/arkzen/core/stores/authStore'
import AsyncStorage from '@react-native-async-storage/async-storage'

setActiveTatemono('broadcast-test')

const BACKEND_URL   = process.env.ARKZEN_BACKEND_URL   ?? 'http://localhost:8000'
const REVERB_HOST   = process.env.REVERB_HOST          ?? 'localhost'
const REVERB_PORT   = process.env.REVERB_PORT          ?? '8080'
const REVERB_SCHEME = process.env.REVERB_SCHEME        ?? 'ws'
const APP_KEY       = process.env.REVERB_APP_KEY       ?? 'arkzen-key'
/* @arkzen:import:rn:end */

type WsStatus = 'connecting' | 'connected' | 'error'

interface NativeMessage {
  id:           number
  content:      string
  channel_type: string | null
  created_at:   string
}

const StatusDot = ({ status }: { status: WsStatus }) => {
  const color = status === 'connected' ? '#4ade80' : status === 'connecting' ? '#facc15' : '#f87171'
  return <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }} />
}

const ChannelCard = ({
  title, badge, badgeColor, description, status, count, msgs, onSend, footer,
}: {
  title:       string
  badge:       string
  badgeColor:  string
  description: string
  status:      WsStatus
  count:       number
  msgs:        NativeMessage[]
  onSend:      (val: string) => void
  footer?:     React.ReactNode
}) => {
  const [input, setInput] = useState('')

  const handleSend = () => {
    const val = input.trim()
    if (!val) return
    onSend(val)
    setInput('')
  }

  return (
    <View className="bg-white rounded-2xl border border-neutral-100 overflow-hidden mb-4">
      <View className="px-4 py-3.5 border-b border-neutral-100">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <View className={`px-2 py-0.5 rounded-full ${badgeColor}`}>
              <Text className="text-white text-xs font-semibold">{badge}</Text>
            </View>
            <Text className="text-sm font-semibold text-neutral-800">{title}</Text>
          </View>
          <View className="flex-row items-center gap-1.5">
            <StatusDot status={status} />
            <Text className="text-xs text-neutral-400">{status}</Text>
            <Text className="text-xs text-neutral-300"> · </Text>
            <Text className="text-xs text-neutral-400">{count} rx</Text>
          </View>
        </View>
        <Text className="text-xs text-neutral-400 mt-1" numberOfLines={2}>{description}</Text>
      </View>

      <View className="px-4 py-2.5 border-b border-neutral-50 flex-row gap-2 items-center">
        <TextInput
          className="flex-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2.5 text-sm text-neutral-900"
          placeholder="Type and send…"
          placeholderTextColor="#a3a3a3"
          value={input}
          onChangeText={setInput}
          onSubmitEditing={handleSend}
          returnKeyType="send"
          autoCorrect={false}
          autoCapitalize="none"
        />
        <TouchableOpacity onPress={handleSend} activeOpacity={0.8} className="bg-neutral-900 px-4 py-2.5 rounded-xl">
          <Text className="text-white text-xs font-semibold">Send</Text>
        </TouchableOpacity>
      </View>

      {footer && <View className="px-4 py-2.5 border-b border-neutral-50">{footer}</View>}

      {msgs.length === 0 ? (
        <View className="py-8 items-center">
          <Text className="text-xs text-neutral-300">No messages yet</Text>
        </View>
      ) : (
        msgs.slice(0, 20).map((m, i) => (
          <View key={i} className="px-4 py-2.5 border-b border-neutral-50 flex-row items-start gap-2">
            <Text className="flex-1 text-sm text-neutral-700">{m.content}</Text>
            <Text className="text-xs text-neutral-300 shrink-0">{m.created_at?.slice(11, 19)}</Text>
          </View>
        ))
      )}
    </View>
  )
}

/* @arkzen:native:components:shared:end */

/* @arkzen:native:page:login */
/* @arkzen:native:page:layout:guest */

const LoginScreen = () => {
  const router               = useRouter()
  const { login, isLoading } = useAuthStore()
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [error,    setError]    = useState<string | null>(null)

  const handleLogin = async () => {
    setError(null)
    try {
      await login(email, password)
      // No navigation here — GuestLayout handles redirect on isAuthenticated change
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Login failed')
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1 bg-neutral-50" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled" className="px-6">
        <View className="mb-8">
          <View className="w-12 h-12 rounded-2xl bg-neutral-900 items-center justify-center mb-4">
            <Text className="text-white text-lg">📡</Text>
          </View>
          <Text className="text-2xl font-bold text-neutral-900">Broadcast Test</Text>
          <Text className="text-sm text-neutral-500 mt-1">Sign in to test all channel types</Text>
        </View>

        <View className="gap-y-3">
          {error && (
            <View className="p-3 bg-red-50 border border-red-100 rounded-xl">
              <Text className="text-xs text-red-600">{error}</Text>
            </View>
          )}
          <TextInput
            className="bg-white border border-neutral-200 rounded-xl px-4 py-3 text-sm text-neutral-900"
            placeholder="Email" placeholderTextColor="#a3a3a3"
            value={email} onChangeText={setEmail}
            keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
          />
          <TextInput
            className="bg-white border border-neutral-200 rounded-xl px-4 py-3 text-sm text-neutral-900"
            placeholder="Password" placeholderTextColor="#a3a3a3"
            value={password} onChangeText={setPassword}
            secureTextEntry
          />
          <TouchableOpacity
            onPress={handleLogin} disabled={isLoading} activeOpacity={0.8}
            className={`py-3.5 rounded-2xl items-center ${isLoading ? 'bg-neutral-300' : 'bg-neutral-900'}`}
          >
            {isLoading
              ? <ActivityIndicator size="small" color="#fff" />
              : <Text className="text-white text-sm font-semibold">Sign in</Text>
            }
          </TouchableOpacity>
        </View>

        <View className="mt-6 items-center">
          <TouchableOpacity onPress={() => router.push('/broadcast-test/register' as any)}>
            <Text className="text-xs text-neutral-400">
              No account?{' '}<Text className="text-neutral-700 font-medium">Register</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

/* @arkzen:native:page:login:end */

/* @arkzen:native:page:register */
/* @arkzen:native:page:layout:guest */

const RegisterScreen = () => {
  const router                  = useRouter()
  const { register, isLoading } = useAuthStore()
  const [name,     setName]     = useState('')
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [confirm,  setConfirm]  = useState('')
  const [error,    setError]    = useState<string | null>(null)

  const handleRegister = async () => {
    setError(null)
    if (password !== confirm) { setError('Passwords do not match'); return }
    try {
      await register(name, email, password, confirm)
      // No navigation here — GuestLayout handles redirect on isAuthenticated change
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Registration failed')
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1 bg-neutral-50" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled" className="px-6">
        <View className="mb-8">
          <View className="w-12 h-12 rounded-2xl bg-neutral-900 items-center justify-center mb-4">
            <Text className="text-white text-lg">📡</Text>
          </View>
          <Text className="text-2xl font-bold text-neutral-900">Broadcast Test</Text>
          <Text className="text-sm text-neutral-500 mt-1">Create an account to test private + presence channels</Text>
        </View>

        <View className="gap-y-3">
          {error && (
            <View className="p-3 bg-red-50 border border-red-100 rounded-xl">
              <Text className="text-xs text-red-600">{error}</Text>
            </View>
          )}
          {([
            { ph: 'Name',             val: name,     set: setName,     secure: false, kb: 'default'        },
            { ph: 'Email',            val: email,    set: setEmail,    secure: false, kb: 'email-address'  },
            { ph: 'Password',         val: password, set: setPassword, secure: true,  kb: 'default'        },
            { ph: 'Confirm password', val: confirm,  set: setConfirm,  secure: true,  kb: 'default'        },
          ] as const).map(f => (
            <TextInput
              key={f.ph}
              className="bg-white border border-neutral-200 rounded-xl px-4 py-3 text-sm text-neutral-900"
              placeholder={f.ph} placeholderTextColor="#a3a3a3"
              value={f.val} onChangeText={f.set}
              secureTextEntry={f.secure} keyboardType={f.kb as any}
              autoCapitalize="none" autoCorrect={false}
            />
          ))}
          <TouchableOpacity
            onPress={handleRegister} disabled={isLoading} activeOpacity={0.8}
            className={`py-3.5 rounded-2xl items-center ${isLoading ? 'bg-neutral-300' : 'bg-neutral-900'}`}
          >
            {isLoading
              ? <ActivityIndicator size="small" color="#fff" />
              : <Text className="text-white text-sm font-semibold">Create account</Text>
            }
          </TouchableOpacity>
        </View>

        <View className="mt-6 items-center">
          <TouchableOpacity onPress={() => router.push('/broadcast-test/login' as any)}>
            <Text className="text-xs text-neutral-400">
              Already have an account?{' '}<Text className="text-neutral-700 font-medium">Sign in</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

/* @arkzen:native:page:register:end */

/* @arkzen:native:page:dashboard */
/* @arkzen:native:page:layout:auth */

const DashboardScreen = () => {
  const router                          = useRouter()
  const { user, logout }                = useAuthStore()
  console.log('[broadcast-test] user:', user?.id, user?.email)

  const [publicMsgs,   setPublicMsgs]   = useState<NativeMessage[]>([])
  const [privateMsgs,  setPrivateMsgs]  = useState<NativeMessage[]>([])
  const [presenceMsgs, setPresenceMsgs] = useState<NativeMessage[]>([])
  const [members,      setMembers]      = useState<{ id: number; name: string }[]>([])

  const [publicStatus,   setPublicStatus]   = useState<WsStatus>('connecting')
  const [privateStatus,  setPrivateStatus]  = useState<WsStatus>('connecting')
  const [presenceStatus, setPresenceStatus] = useState<WsStatus>('connecting')

  const [publicCount,   setPublicCount]   = useState(0)
  const [privateCount,  setPrivateCount]  = useState(0)
  const [presenceCount, setPresenceCount] = useState(0)

  const wsRef            = useRef<WebSocket | null>(null)
  const mountedRef       = useRef(true)
  const reconnectTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  const heartbeatInterval = useRef<ReturnType<typeof setInterval> | null>(null)

  const addMsg = (setter: React.Dispatch<React.SetStateAction<NativeMessage[]>>, msg: NativeMessage) =>
    setter(prev => [msg, ...prev].slice(0, 50))

  const send = useCallback(async (channelType: string, content: string) => {
    if (!content.trim()) return
    try {
      await arkzenFetch(`${BACKEND_URL}/api/broadcast-test/messages`, {
        method: 'POST',
        body:   JSON.stringify({ content, channel_type: channelType }),
      })
    } catch (e) { console.error(e) }
  }, [])

  const connectReverb = useCallback(async (userId: number, authToken: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    setPublicStatus('connecting')
    setPrivateStatus('connecting')
    setPresenceStatus('connecting')

    const ws = new WebSocket(`${REVERB_SCHEME}://${REVERB_HOST}:${REVERB_PORT}/app/${APP_KEY}`)
    wsRef.current = ws

    ws.onopen = () => { /* wait for pusher:connection_established */ }

    ws.onmessage = async (event) => {
      if (!mountedRef.current) return
      let msg: { event: string; data: unknown; channel?: string }
      try { msg = JSON.parse(event.data) } catch { return }

      if (msg.event === 'pusher:connection_established') {
        const connData = typeof msg.data === 'string' ? JSON.parse(msg.data as string) : msg.data
        const socketId = (connData as any).socket_id as string

        if (heartbeatInterval.current) clearInterval(heartbeatInterval.current)
        heartbeatInterval.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ event: 'pusher:ping', data: {} }))
          }
        }, 25000)

        // 1. public — no auth needed
        ws.send(JSON.stringify({ event: 'pusher:subscribe', data: { channel: 'broadcast-test-public' } }))

        // 2. private — use arkzenFetch, handles auth token automatically from map
        try {
          const res = await arkzenFetch(`${BACKEND_URL}/api/broadcast-test/auth/broadcasting/auth`, {
            method: 'POST',
            body:   JSON.stringify({ socket_id: socketId, channel_name: `private-broadcast-test.${userId}` }),
          })
          if (res.ok) {
            const { auth } = await res.json()
            ws.send(JSON.stringify({ event: 'pusher:subscribe', data: { channel: `private-broadcast-test.${userId}`, auth } }))
          } else { setPrivateStatus('error') }
        } catch (e) { console.error('[broadcast-test] private auth error:', e); setPrivateStatus('error') }

        // 3. presence — use arkzenFetch, handles auth token automatically from map
        try {
          const res = await arkzenFetch(`${BACKEND_URL}/api/broadcast-test/auth/broadcasting/auth`, {
            method: 'POST',
            body:   JSON.stringify({ socket_id: socketId, channel_name: 'presence-broadcast-test-presence' }),
          })
          if (res.ok) {
            const { auth, channel_data } = await res.json()
            ws.send(JSON.stringify({ event: 'pusher:subscribe', data: { channel: 'presence-broadcast-test-presence', auth, channel_data } }))
          } else { setPresenceStatus('error') }
        } catch (e) { console.error('[broadcast-test] presence auth error:', e); setPresenceStatus('error') }
      }

      if (msg.event === 'pusher_internal:subscription_succeeded') {
        if (msg.channel === 'broadcast-test-public') setPublicStatus('connected')
        else if (msg.channel?.startsWith('private-broadcast-test.')) setPrivateStatus('connected')
        else if (msg.channel === 'presence-broadcast-test-presence') setPresenceStatus('connected')
      }
      if (msg.event === 'pusher:error') {
        if (msg.channel?.startsWith('private-broadcast-test.')) setPrivateStatus('error')
        else if (msg.channel === 'presence-broadcast-test-presence') setPresenceStatus('error')
      }

      if (msg.event === 'broadcast-test.message-sent-public' || msg.channel === 'broadcast-test-public') {
        const p = typeof msg.data === 'string' ? JSON.parse(msg.data as string) : msg.data
        addMsg(setPublicMsgs, p as NativeMessage); setPublicCount(c => c + 1)
      }
      if (msg.event === 'broadcast-test.message-sent-private') {
        const p = typeof msg.data === 'string' ? JSON.parse(msg.data as string) : msg.data
        addMsg(setPrivateMsgs, p as NativeMessage); setPrivateCount(c => c + 1)
      }
      if (msg.event === 'broadcast-test.message-sent-presence') {
        const p = typeof msg.data === 'string' ? JSON.parse(msg.data as string) : msg.data
        addMsg(setPresenceMsgs, p as NativeMessage); setPresenceCount(c => c + 1)
      }
      if (msg.event === 'pusher_internal:member_added') {
        const d = typeof msg.data === 'string' ? JSON.parse(msg.data as string) : msg.data
        setMembers(prev => [...prev.filter(m => m.id !== (d as any).user_id), { id: (d as any).user_id, name: (d as any).user_info?.name ?? 'Unknown' }])
      }
      if (msg.event === 'pusher_internal:member_removed') {
        const d = typeof msg.data === 'string' ? JSON.parse(msg.data as string) : msg.data
        setMembers(prev => prev.filter(m => m.id !== (d as any).user_id))
      }
      if (msg.event === 'pusher_internal:subscription_succeeded' && msg.channel === 'presence-broadcast-test-presence') {
        const d    = typeof msg.data === 'string' ? JSON.parse(msg.data as string) : msg.data
        const hash = (d as any).presence?.hash ?? {}
        setMembers(Object.entries(hash).map(([id, info]: [string, any]) => ({ id: Number(id), name: info?.name ?? 'Unknown' })))
      }
    }

    ws.onerror = (e) => { console.error('[broadcast-test] ws error:', e); ws.close() }

    ws.onclose = () => {
      if (heartbeatInterval.current) {
        clearInterval(heartbeatInterval.current)
        heartbeatInterval.current = null
      }
      if (!mountedRef.current) return
      setPublicStatus('error'); setPrivateStatus('error'); setPresenceStatus('error')
      reconnectTimeout.current = setTimeout(() => {
        if (mountedRef.current) connectReverb(userId, authToken)
      }, 3000)
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    if (user?.id) {
      // Read token fresh from AsyncStorage map — store.token is not
      // persisted and may be null even when the user is authenticated.
      const run = async () => {
        const raw = await AsyncStorage.getItem('arkzen-auth-tokens')
        const map: Record<string, string> = raw ? JSON.parse(raw) : {}
        const authToken = map['broadcast-test'] ?? null
        if (authToken && mountedRef.current) connectReverb(user.id, authToken)
      }
      const t = setTimeout(run, 50)
      return () => clearTimeout(t)
    }
    return () => {
      mountedRef.current = false
      if (reconnectTimeout.current) clearTimeout(reconnectTimeout.current)
      if (heartbeatInterval.current) clearInterval(heartbeatInterval.current)
      heartbeatInterval.current = null
      wsRef.current?.close()
    }
  }, [user?.id])

  const handleLogout = async () => {
    wsRef.current?.close()
    await logout()
    router.replace('/broadcast-test/login' as any)
  }

  const sendPublic   = useCallback((val: string) => send('public',   val), [send])
  const sendPrivate  = useCallback((val: string) => send('private',  val), [send])
  const sendPresence = useCallback((val: string) => send('presence', val), [send])

  return (
    <View className="flex-1 bg-neutral-50">
      <View className="bg-white border-b border-neutral-100 px-5 py-4 flex-row items-center justify-between">
        <View>
          <Text className="text-base font-semibold text-neutral-900">📡 Broadcast Test</Text>
          <Text className="text-xs text-neutral-400 mt-0.5">{user?.name}</Text>
        </View>
        <TouchableOpacity onPress={handleLogout}>
          <Text className="text-xs text-neutral-400">Sign out</Text>
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ padding: 16, paddingBottom: 32 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        <ChannelCard
          title="Public channel" badge="public" badgeColor="bg-blue-500"
          description="broadcast-test-public · No auth required."
          status={publicStatus} count={publicCount} msgs={publicMsgs} onSend={sendPublic}
        />

        <ChannelCard
          title="Private channel" badge="private" badgeColor="bg-purple-500"
          description={`private-broadcast-test.${user?.id} · HMAC-signed per user.`}
          status={privateStatus} count={privateCount} msgs={privateMsgs} onSend={sendPrivate}
        />

        <ChannelCard
          title="Presence channel" badge="presence" badgeColor="bg-green-500"
          description="presence-broadcast-test-presence · Auth + member roster."
          status={presenceStatus} count={presenceCount} msgs={presenceMsgs} onSend={sendPresence}
          footer={
            <View className="flex-row flex-wrap items-center gap-1.5">
              <Text className="text-xs text-neutral-400">Online:</Text>
              {members.length === 0
                ? <Text className="text-xs text-neutral-300">No members yet</Text>
                : members.map(m => (
                    <View key={m.id} className="bg-green-50 border border-green-100 px-2 py-0.5 rounded-full">
                      <Text className="text-xs text-green-700">{m.name}</Text>
                    </View>
                  ))
              }
            </View>
          }
        />

        <View className="bg-neutral-100 rounded-2xl px-4 py-3 mt-2">
          <Text className="text-xs text-neutral-500 font-semibold mb-1.5">How each type works</Text>
          <Text className="text-xs text-neutral-500 leading-5">
            <Text className="font-semibold">Public</Text> — open channel, no auth handshake.{'\n'}
            <Text className="font-semibold">Private</Text> — scoped to your user ID, HMAC-verified.{'\n'}
            <Text className="font-semibold">Presence</Text> — like private + live member roster.
          </Text>
          <Text className="text-xs text-neutral-400 mt-2">
            Start the selected backend's realtime service. Queued work also requires its queue worker.
          </Text>
        </View>

      </ScrollView>
    </View>
  )
}

/* @arkzen:native:page:dashboard:end */

/* @arkzen:native:components:lynx:shared */

import { useState, useEffect, useRef, useCallback } from '@lynx-js/react'
import { useAuthStore, setActiveTatemono, arkzenFetch } from '@/arkzen/core/stores/authStore'

setActiveTatemono('broadcast-test')

const BACKEND_URL   = process.env.ARKZEN_BACKEND_URL   ?? 'http://localhost:8000'


type WsStatus = 'connecting' | 'connected' | 'error'

interface LynxMessage {
  id:           number
  content:      string
  channel_type: string | null
  created_at:   string
}

// ── Status dot — dynamic bg color can't be a static Tailwind class, use inline
const StatusDot = ({ status }: { status: WsStatus }) => {
  const color = status === 'connected' ? '#4ade80' : status === 'connecting' ? '#facc15' : '#f87171'
  return <view style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }} />
}

// ── Channel card ──────────────────────────────────────────────
const ChannelCard = ({
  title, badge, badgeColor, description, status, count, msgs, onSend, footer,
}: {
  title:       string
  badge:       string
  badgeColor:  string  // passed as Tailwind bg class e.g. "bg-blue-500"
  description: string
  status:      WsStatus
  count:       number
  msgs:        LynxMessage[]
  onSend:      (val: string) => void
  footer?:     any
}) => {
  const [input, setInput] = useState('')

  const handleSend = () => {
    const val = input.trim()
    if (!val) return
    onSend(val)
    setInput('')
  }

  return (
    <view className="bg-white rounded-2xl border border-neutral-100 overflow-hidden mb-4">
      {/* Header */}
      <view className="px-4 py-3.5 border-b border-neutral-100">
        <view className="flex-row items-center justify-between">
          <view className="flex-row items-center gap-2">
            <view className={`px-2 py-0.5 rounded-full ${badgeColor}`}>
              <text className="text-white text-xs font-semibold">{badge}</text>
            </view>
            <text className="text-sm font-semibold text-neutral-800">{title}</text>
          </view>
          <view className="flex-row items-center gap-1.5">
            <StatusDot status={status} />
            <text className="text-xs text-neutral-400">{status}</text>
            <text className="text-xs text-neutral-300"> · </text>
            <text className="text-xs text-neutral-400">{count} rx</text>
          </view>
        </view>
        <text className="text-xs text-neutral-400 mt-1">{description}</text>
      </view>

      {/* Input row */}
      <view className="px-4 py-2.5 border-b border-neutral-50 flex-row gap-2 items-center">
        <input
          className="flex-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2.5 text-sm text-neutral-900"
          placeholder="Type and send…"
          bindinput={e => setInput(e.detail.value)}
        />
        <view bindtap={handleSend} className="bg-neutral-900 px-4 py-2.5 rounded-xl">
          <text className="text-white text-xs font-semibold">Send</text>
        </view>
      </view>

      {footer && (
        <view className="px-4 py-2.5 border-b border-neutral-50">
          {footer}
        </view>
      )}

      {msgs.length === 0 ? (
        <view className="py-8 items-center">
          <text className="text-xs text-neutral-300">No messages yet</text>
        </view>
      ) : (
        msgs.slice(0, 20).map((m, i) => (
          <view key={i} className="px-4 py-2.5 border-b border-neutral-50 flex-row items-start gap-2">
            <text className="flex-1 text-sm text-neutral-700">{m.content}</text>
            <text className="text-xs text-neutral-300 shrink-0">{m.created_at?.slice(11, 19)}</text>
          </view>
        ))
      )}
    </view>
  )
}

/* @arkzen:native:components:lynx:shared:end */

/* @arkzen:native:page:lynx:login */

const LoginScreen = () => {
  const { login, isLoading } = useAuthStore()
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [error,    setError]    = useState<string | null>(null)

  const handleLogin = async () => {
    setError(null)
    try {
      await login(email, password)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Login failed')
    }
  }

  return (
    <scroll-view className="flex-1 bg-neutral-50">
      <view className="flex-1 justify-center px-6 py-12">

        {/* Header */}
        <view className="mb-8">
          <view className="w-12 h-12 rounded-2xl bg-neutral-900 items-center justify-center mb-4">
            <text className="text-white text-lg">📡</text>
          </view>
          <text className="text-2xl font-bold text-neutral-900">Broadcast Test</text>
          <text className="text-sm text-neutral-500 mt-1">Sign in to test all channel types</text>
        </view>

        {/* Form */}
        <view className="gap-y-3">
          {error && (
            <view className="p-3 bg-red-50 border border-red-100 rounded-xl">
              <text className="text-xs text-red-600">{error}</text>
            </view>
          )}
          <input
            className="bg-white border border-neutral-200 rounded-xl px-4 py-3 text-sm text-neutral-900"
            placeholder="Email"
            bindinput={e => setEmail(e.detail.value)}
            type="email"
          />
          <input
            className="bg-white border border-neutral-200 rounded-xl px-4 py-3 text-sm text-neutral-900"
            placeholder="Password"
            bindinput={e => setPassword(e.detail.value)}
            type="password"
          />
          {/* disabled state changes bg — dynamic value, use inline */}
          <view
            bindtap={isLoading ? undefined : handleLogin}
            className="py-3.5 rounded-2xl items-center"
            style={{ backgroundColor: isLoading ? '#d4d4d4' : '#171717' }}
          >
            <text className="text-white text-sm font-semibold">
              {isLoading ? 'Signing in…' : 'Sign in'}
            </text>
          </view>
        </view>

        {/* Footer */}
        <view className="mt-6 items-center">
          <text className="text-xs text-neutral-400">
            No account?{' '}
            <text className="text-neutral-700 font-medium">Register</text>
          </text>
        </view>
      </view>
    </scroll-view>
  )
}

/* @arkzen:native:page:lynx:login:end */

/* @arkzen:native:page:lynx:register */

const RegisterScreen = () => {
  const { register, isLoading } = useAuthStore()
  const [name,     setName]     = useState('')
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [confirm,  setConfirm]  = useState('')
  const [error,    setError]    = useState<string | null>(null)

  const handleRegister = async () => {
    setError(null)
    if (password !== confirm) { setError('Passwords do not match'); return }
    try {
      await register(name, email, password, confirm)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Registration failed')
    }
  }

  return (
    <scroll-view className="flex-1 bg-neutral-50">
      <view className="flex-1 justify-center px-6 py-12">

        {/* Header */}
        <view className="mb-8">
          <view className="w-12 h-12 rounded-2xl bg-neutral-900 items-center justify-center mb-4">
            <text className="text-white text-lg">📡</text>
          </view>
          <text className="text-2xl font-bold text-neutral-900">Broadcast Test</text>
          <text className="text-sm text-neutral-500 mt-1">Create an account to test private + presence channels</text>
        </view>

        {/* Form */}
        <view className="gap-y-3">
          {error && (
            <view className="p-3 bg-red-50 border border-red-100 rounded-xl">
              <text className="text-xs text-red-600">{error}</text>
            </view>
          )}
          {([
            { ph: 'Name',             val: name,     set: setName,     type: 'text'     },
            { ph: 'Email',            val: email,    set: setEmail,    type: 'email'    },
            { ph: 'Password',         val: password, set: setPassword, type: 'password' },
            { ph: 'Confirm password', val: confirm,  set: setConfirm,  type: 'password' },
          ] as const).map(f => (
            <input
              key={f.ph}
              className="bg-white border border-neutral-200 rounded-xl px-4 py-3 text-sm text-neutral-900"
              placeholder={f.ph}
              bindinput={e => f.set(e.detail.value)}
              type={f.type}
            />
          ))}
          {/* disabled state changes bg — dynamic value, use inline */}
          <view
            bindtap={isLoading ? undefined : handleRegister}
            className="py-3.5 rounded-2xl items-center"
            style={{ backgroundColor: isLoading ? '#d4d4d4' : '#171717' }}
          >
            <text className="text-white text-sm font-semibold">
              {isLoading ? 'Creating account…' : 'Create account'}
            </text>
          </view>
        </view>

        {/* Footer */}
        <view className="mt-6 items-center">
          <text className="text-xs text-neutral-400">
            Already have an account?{' '}
            <text className="text-neutral-700 font-medium">Sign in</text>
          </text>
        </view>
      </view>
    </scroll-view>
  )
}

/* @arkzen:native:page:lynx:register:end */

/* @arkzen:native:page:lynx:dashboard */

declare const TextCodecHelper: { decode(value: Uint8Array): string }

// Lynx fetch streaming is experimental, so presence leases still use polling.
type ChannelType = 'public' | 'private' | 'presence'
const POLL_FALLBACK_INTERVAL_MS = 1500

const DashboardScreen = () => {
  const { user, logout } = useAuthStore()

  const [publicMsgs,   setPublicMsgs]   = useState<LynxMessage[]>([])
  const [privateMsgs,  setPrivateMsgs]  = useState<LynxMessage[]>([])
  const [presenceMsgs, setPresenceMsgs] = useState<LynxMessage[]>([])
  const [members,      setMembers]      = useState<{ id: number; name: string }[]>([])

  const [publicStatus,   setPublicStatus]   = useState<WsStatus>('connecting')
  const [privateStatus,  setPrivateStatus]  = useState<WsStatus>('connecting')
  const [presenceStatus, setPresenceStatus] = useState<WsStatus>('connecting')

  const [publicCount,   setPublicCount]   = useState(0)
  const [privateCount,  setPrivateCount]  = useState(0)
  const [presenceCount, setPresenceCount] = useState(0)

  const pollTimerRef = useRef<any>(null)
  const streamAbortersRef = useRef<AbortController[]>([])
  const cursorRef     = useRef<{ public: number; private: number; presence: number }>({ public: 0, private: 0, presence: 0 })
  const presenceIdRef = useRef(`lynx-${Date.now()}-${Math.random().toString(36).slice(2)}`)
  const mountedRef    = useRef(true)

  const addMsg = (setter: any, msg: LynxMessage) =>
    setter((prev: LynxMessage[]) => [msg, ...prev].slice(0, 50))

  const send = useCallback(async (channelType: string, content: string) => {
    if (!content.trim()) return
    try {
      await arkzenFetch(`${BACKEND_URL}/api/broadcast-test/messages`, {
        method: 'POST',
        body:   JSON.stringify({ content, channel_type: channelType }),
      })
    } catch (e) { console.error(e) }
  }, [])

  const applyIncoming = useCallback((channelType: ChannelType, eventName: string | null, data: any) => {
    if (eventName === 'broadcast-test.message-sent-public' || channelType === 'public') {
      addMsg(setPublicMsgs, data as LynxMessage); setPublicCount((c: number) => c + 1)
    }
    if (eventName === 'broadcast-test.message-sent-private' || channelType === 'private') {
      addMsg(setPrivateMsgs, data as LynxMessage); setPrivateCount((c: number) => c + 1)
    }
    if (eventName === 'broadcast-test.message-sent-presence' || channelType === 'presence') {
      addMsg(setPresenceMsgs, data as LynxMessage); setPresenceCount((c: number) => c + 1)
    }
  }, [])

  const pollChannel = useCallback(async (channelType: ChannelType, setStatus: (s: WsStatus) => void) => {
    try {
      const after = cursorRef.current[channelType]
      const presenceQuery = channelType === 'presence'
        ? `&presence_id=${encodeURIComponent(presenceIdRef.current)}`
        : ''
      const res = await arkzenFetch(`${BACKEND_URL}/api/broadcast-test/sse-poll/${channelType}?after_id=${after}${presenceQuery}`)
      if (!mountedRef.current) return
      if (!res.ok) { setStatus('error'); return }

      const body = await res.json() as {
        messages: { event: string | null; data: any }[]
        last_id: number
        presence?: { ids: string[]; hash: Record<string, { name?: string }> }
      }
      if (!mountedRef.current) return
      const previousCursor = cursorRef.current[channelType]
      for (const item of body.messages) {
        const id = Number(item.data?.id)
        if (!Number.isFinite(id) || id > previousCursor) {
          applyIncoming(channelType, item.event, item.data)
        }
      }
      cursorRef.current[channelType] = Math.max(previousCursor, body.last_id)
      if (channelType === 'presence' && body.presence) {
        setMembers(body.presence.ids.map(id => ({
          id: Number(id),
          name: body.presence?.hash[id]?.name ?? 'Unknown',
        })))
      }
      setStatus('connected')
    } catch (e) {
      console.error(e)
      setStatus('error')
    }
  }, [applyIncoming])

  const pollPresence = useCallback(async () => {
    if (!mountedRef.current) return
    try {
      const presenceQuery = `&presence_id=${encodeURIComponent(presenceIdRef.current)}`
      const res = await arkzenFetch(`${BACKEND_URL}/api/broadcast-test/sse-poll/presence?after_id=0${presenceQuery}`)
      if (!mountedRef.current) return
      if (!res.ok) { setPresenceStatus('error'); return }
      const body = await res.json() as {
        presence?: { ids: string[]; hash: Record<string, { name?: string }> }
      }
      if (!mountedRef.current) return
      if (body.presence) {
        setMembers(body.presence.ids.map(id => ({
          id: Number(id),
          name: body.presence?.hash[id]?.name ?? 'Unknown',
        })))
      }
      setPresenceStatus('connected')
    } catch (e) {
      console.error(e)
      setPresenceStatus('error')
    }
  }, [])

  const streamChannel = useCallback(async (channelType: ChannelType, setStatus: (s: WsStatus) => void) => {
    while (mountedRef.current) {
      let controller: AbortController | undefined
      try {
        controller = new AbortController()
        streamAbortersRef.current.push(controller)
        setStatus('connecting')
        const after = cursorRef.current[channelType]
        const res = await arkzenFetch(
          `${BACKEND_URL}/api/broadcast-test/sse/${channelType}?after_id=${after}`,
          {
            headers: {
              Accept: 'text/event-stream',
              'Last-Event-ID': String(after),
            },
            signal: controller.signal,
            lynxExtension: { enableFetchAPIStandardStreaming: true },
          } as RequestInit & { lynxExtension: { enableFetchAPIStandardStreaming: boolean } },
        )
        if (!res.ok) throw new Error(`SSE request failed (${res.status})`)
        const reader = res.body?.getReader()
        if (!reader) throw new Error('This Lynx runtime does not expose a streaming response body.')

        setStatus('connected')
        let buffered = ''
        while (mountedRef.current) {
          const { value, done } = await reader.read()
          if (done) break
          buffered += TextCodecHelper.decode(value)
          let boundary = buffered.match(/\r?\n\r?\n/)
          while (boundary && boundary.index !== undefined) {
            const frame = buffered.slice(0, boundary.index)
            buffered = buffered.slice(boundary.index + boundary[0].length)
            let id: number | null = null
            const dataLines: string[] = []
            for (const line of frame.split(/\r?\n/)) {
              if (line.startsWith('id:')) id = Number(line.slice(3).trim())
              else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart())
            }
            if (dataLines.length) {
              const payload = JSON.parse(dataLines.join('\n')) as { event: string | null; data: LynxMessage }
              if (id !== null && Number.isFinite(id)) {
                cursorRef.current[channelType] = Math.max(cursorRef.current[channelType], id)
              }
              applyIncoming(channelType, payload.event, payload.data)
            }
            boundary = buffered.match(/\r?\n\r?\n/)
          }
        }
      } catch (e) {
        if (mountedRef.current) {
          console.error(e)
          setStatus('error')
          controller?.abort()
          while (mountedRef.current) {
            await pollChannel(channelType, setStatus)
            await new Promise(resolve => setTimeout(resolve, POLL_FALLBACK_INTERVAL_MS))
          }
          return
        }
      } finally {
        if (controller) {
          streamAbortersRef.current = streamAbortersRef.current.filter(item => item !== controller)
        }
      }
      if (mountedRef.current) await new Promise(resolve => setTimeout(resolve, 1000))
    }
  }, [applyIncoming, pollChannel])

  const startStreaming = useCallback(() => {
    setPublicStatus('connecting'); setPrivateStatus('connecting'); setPresenceStatus('connecting')
    void streamChannel('public', setPublicStatus)
    void streamChannel('private', setPrivateStatus)
    void streamChannel('presence', setPresenceStatus)
    void pollPresence()
    pollTimerRef.current = setInterval(pollPresence, 10_000)
  }, [pollPresence, streamChannel])

  useEffect(() => {
    mountedRef.current = true
    if (user?.id) startStreaming()
    return () => {
      mountedRef.current = false
      if (pollTimerRef.current) clearInterval(pollTimerRef.current)
      for (const controller of streamAbortersRef.current) controller.abort()
      streamAbortersRef.current = []
    }
  }, [user?.id, startStreaming])

  const handleLogout = async () => {
    mountedRef.current = false
    if (pollTimerRef.current) clearInterval(pollTimerRef.current)
    for (const controller of streamAbortersRef.current) controller.abort()
    await logout()
  }

  const sendPublic   = useCallback((val: string) => send('public',   val), [send])
  const sendPrivate  = useCallback((val: string) => send('private',  val), [send])
  const sendPresence = useCallback((val: string) => send('presence', val), [send])

  return (
    <view className="flex-1 bg-neutral-50">

      {/* Header */}
      <view className="bg-white border-b border-neutral-100 px-5 py-4 flex-row items-center justify-between">
        <view>
          <text className="text-base font-semibold text-neutral-900">📡 Broadcast Test</text>
          <text className="text-xs text-neutral-400 mt-0.5">{user?.name}</text>
        </view>
        <view bindtap={handleLogout}>
          <text className="text-xs text-neutral-400">Sign out</text>
        </view>
      </view>

      <scroll-view className="flex-1 p-4 pb-8">

        <ChannelCard
          title="Public channel" badge="public" badgeColor="bg-blue-500"
          description="broadcast-test-public · No auth required."
          status={publicStatus} count={publicCount} msgs={publicMsgs} onSend={sendPublic}
        />

        <ChannelCard
          title="Private channel" badge="private" badgeColor="bg-purple-500"
          description={`private-broadcast-test.${user?.id} · Bearer-token scoped per user.`}
          status={privateStatus} count={privateCount} msgs={privateMsgs} onSend={sendPrivate}
        />

        <ChannelCard
          title="Presence channel" badge="presence" badgeColor="bg-green-500"
          description="presence-broadcast-test-presence · Auth + roster refreshed every 10 seconds."
          status={presenceStatus} count={presenceCount} msgs={presenceMsgs} onSend={sendPresence}
          footer={
            <view className="flex-row flex-wrap items-center gap-1.5">
              <text className="text-xs text-neutral-400">Online:</text>
              {members.length === 0
                ? <text className="text-xs text-neutral-300">No members yet</text>
                : members.map(m => (
                    <view key={m.id} className="bg-green-50 border border-green-100 px-2 py-0.5 rounded-full">
                      <text className="text-xs text-green-700">{m.name}</text>
                    </view>
                  ))
              }
            </view>
          }
        />

        {/* How it works */}
        <view className="bg-neutral-100 rounded-2xl px-4 py-3 mt-2">
          <text className="text-xs text-neutral-500 font-semibold mb-1.5">How each type works</text>
          <text className="text-xs text-neutral-500 leading-5">
            {'Messages — SSE streaming with polling fallback.\nPublic — open, no auth.\nPrivate — scoped to your user ID via Bearer token.\nPresence — authenticated; roster heartbeat refreshes every 10 seconds.'}
          </text>
        </view>

      </scroll-view>
    </view>
  )
}

/* @arkzen:native:page:lynx:dashboard:end */
