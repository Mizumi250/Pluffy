// ARKZEN GENERATED — broadcast-test/dashboard (Lynx page)
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-13T18:58:54.701Z
import { ChannelCard } from './components/ChannelCard'
import { BACKEND_URL } from './components/constants'
import type { LynxMessage, WsStatus } from './components/types'
import { useCallback, useEffect, useRef, useState } from '@lynx-js/react'
import { arkzenFetch, useAuthStore } from '../../../arkzen/core/stores/authStore'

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

export const BroadcastTestDashboard = DashboardScreen;
