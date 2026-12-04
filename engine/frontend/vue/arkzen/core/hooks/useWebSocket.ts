// ============================================================
// ARKZEN ENGINE — useWebSocket (Vue+Vite stack)
// arkzen/core/hooks/useWebSocket.ts
//
// Vue composable port of web-core/hooks/useWebSocket.ts. Thin Pusher-
// protocol client for Laravel Reverb (or the Express/other backends'
// Reverb-compatible server). Connects on creation, reconnects every 3s
// after a close, disconnects when the component unmounts.
//   const { isConnected } = useWebSocket({ channel: 'notes', events: { 'note.created': refetch } })
//
// Reads VITE_REVERB_HOST / _PORT / _SCHEME / _APP_KEY.
// Keep the `const REVERB_HOST` line and the
// `if (wsRef.current?.readyState === WebSocket.OPEN) return` line as
// they are: export.js patches them for --backend=none.
// ============================================================

import { ref, watch, onScopeDispose, type Ref } from 'vue'
import { useAuthStore } from '../stores/authStore'

type ChannelType = 'public' | 'private' | 'presence'

export interface UseWebSocketOptions {
  channel:       string
  type?:         ChannelType
  events?:       Record<string, (data: unknown) => void>
  onConnect?:    () => void
  onDisconnect?: () => void
}

export interface UseWebSocketResult {
  isConnected:  Ref<boolean>
  isConnecting: Ref<boolean>
  emit:         (event: string, data: unknown) => void
  disconnect:   () => void
}

const env = (import.meta as unknown as { env: Record<string, string | undefined> }).env

const REVERB_HOST   = env.VITE_REVERB_HOST    ?? 'localhost'
const REVERB_PORT   = env.VITE_REVERB_PORT    ?? '8080'
const REVERB_SCHEME = env.VITE_REVERB_SCHEME  ?? 'ws'
const APP_KEY       = env.VITE_REVERB_APP_KEY ?? 'arkzen'

export function useWebSocket(options: UseWebSocketOptions): UseWebSocketResult {
  const { channel, type = 'public', events = {}, onConnect, onDisconnect } = options

  const auth             = useAuthStore()
  const wsRef            = { current: null as WebSocket | null }
  const isConnected      = ref(false)
  const isConnecting     = ref(true)
  const setIsConnecting  = (v: boolean) => { isConnecting.value = v }
  let reconnectTimeout: ReturnType<typeof setTimeout> | null = null
  let alive = true

  function buildUrl(): string {
    const base = `${REVERB_SCHEME}://${REVERB_HOST}:${REVERB_PORT}/app/${APP_KEY}`
    const params = new URLSearchParams({ protocol: 'pusher', client: 'js', version: '7.0' })
    if ((type === 'private' || type === 'presence') && auth.token) params.set('auth_key', auth.token)
    return `${base}?${params}`
  }

  function subscribe(ws: WebSocket): void {
    const channelName = type === 'private' ? `private-${channel}` : type === 'presence' ? `presence-${channel}` : channel
    ws.send(JSON.stringify({ event: 'pusher:subscribe', data: { channel: channelName, auth: auth.token ?? '' } }))
  }

  function connect(): void {
    if (wsRef.current?.readyState === WebSocket.OPEN) return
    if (!alive) return

    setIsConnecting(true)
    const ws = new WebSocket(buildUrl())
    wsRef.current = ws

    ws.onopen = () => {
      if (!alive) return
      isConnected.value = true
      setIsConnecting(false)
      subscribe(ws)
      onConnect?.()
    }

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data) as { event: string; data: unknown }
        const handler = events[msg.event]
        if (handler) handler(typeof msg.data === 'string' ? JSON.parse(msg.data) : msg.data)
      } catch { /* ignore malformed messages */ }
    }

    ws.onclose = () => {
      if (!alive) return
      isConnected.value = false
      setIsConnecting(false)
      onDisconnect?.()
      reconnectTimeout = setTimeout(() => { if (alive) connect() }, 3000)
    }

    ws.onerror = () => { ws.close() }
  }

  connect()

  // Re-subscribe with the new token after login/logout for private channels
  if (type !== 'public') {
    watch(() => auth.token, () => {
      if (reconnectTimeout) clearTimeout(reconnectTimeout)
      wsRef.current?.close()
    })
  }

  onScopeDispose(() => {
    alive = false
    if (reconnectTimeout) clearTimeout(reconnectTimeout)
    wsRef.current?.close()
  })

  function emit(event: string, data: unknown): void {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ event, data }))
    }
  }

  function disconnect(): void {
    if (reconnectTimeout) clearTimeout(reconnectTimeout)
    alive = false
    wsRef.current?.close()
  }

  return { isConnected, isConnecting, emit, disconnect }
}
