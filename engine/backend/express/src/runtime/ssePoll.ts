import type { Response as ExpressResponse } from 'express'
import { Log } from './support'

// Lynx realtime poll: GET /api/<slug>/sse-poll/<public|private|presence>?after_id=N
//
// Public reads public/NULL rows; private reads only the authenticated user's rows; presence also
// refreshes a short-lived member lease and returns a Reverb-shaped roster snapshot.

const CHANNEL_TYPES = ['public', 'private', 'presence']
const PRESENCE_LEASE_MS = 30_000

type PresenceLease = {
  userId: string
  name: string
  lastSeen: number
}

const presenceLeases = new Map<string, PresenceLease>()

export async function pollBroadcastMessages(request: any, response: any, model: any, events: Record<string, string>, channelType: string) {
  if (!CHANNEL_TYPES.includes(channelType)) return response.json({ message: 'Not Found' }, 404)
  const user = channelType === 'public' ? null : await request.authUser()
  if (channelType !== 'public' && !user) return response.json({ message: 'Unauthenticated.' }, 401)

  // PHP (int) cast semantics: junk or negative becomes 0
  const afterId = Math.max(Number.parseInt(String(request.query('after_id', 0)), 10) || 0, 0)

  let query = model.query()
  query = channelType === 'public'
    ? query.where((group: any) => group.where('channel_type', 'public').orWhere('channel_type', null))
    : query.where('channel_type', channelType)
  if (channelType === 'private') {
    if (!model.fillable?.includes('user_id')) {
      return response.json({ message: 'Private broadcast polling requires a user_id column.' }, 501)
    }
    query = query.where('user_id', user.id)
  }
  const rows = await query.where('id', '>', afterId).orderBy('id').limit(50).get()

  const data = rows.map((row: any) => row.toJSON())
  const body: Record<string, any> = {
    messages: data.map((row: any) => ({ event: events[channelType] ?? null, data: row })),
    last_id: data.length ? Number(data[data.length - 1].id) : afterId,
  }
  if (channelType === 'presence') {
    const presenceId = request.query('presence_id')
    if (typeof presenceId !== 'string' || !/^[A-Za-z0-9._:-]{1,128}$/.test(presenceId)) {
      return response.json({ message: 'A valid presence_id is required.' }, 400)
    }
    body.presence = touchPresenceLease(model.table ?? model.name, user, presenceId)
  }
  return response.json(body)
}

export async function streamBroadcastMessages(request: any, res: ExpressResponse, model: any, events: Record<string, string>, channelType: string) {
  if (!CHANNEL_TYPES.includes(channelType)) return void res.status(404).json({ message: 'Not Found' })
  const user = channelType === 'public' ? null : await request.authUser()
  if (channelType !== 'public' && !user) return void res.status(401).json({ message: 'Unauthenticated.' })
  if (channelType === 'private' && !model.fillable?.includes('user_id')) {
    return void res.status(501).json({ message: 'Private broadcast polling requires a user_id column.' })
  }

  const lastEventId = request.header('Last-Event-ID')
  let cursor = Math.max(Number.parseInt(String(lastEventId ?? request.query('after_id', 0)), 10) || 0, 0)
  let closed = false
  let lastHeartbeat = Date.now()
  const startedAt = Date.now()
  res.status(200)
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no')
  res.flushHeaders()
  res.write(': connected\n\n')
  res.on('close', () => { closed = true })

  try {
    while (!closed && Date.now() - startedAt < 55_000) {
      let query = model.query()
      query = channelType === 'public'
        ? query.where((group: any) => group.where('channel_type', 'public').orWhere('channel_type', null))
        : query.where('channel_type', channelType)
      if (channelType === 'private') query = query.where('user_id', user.id)
      const rows = await query.where('id', '>', cursor).orderBy('id').limit(50).get()

      for (const row of rows) {
        const data = row.toJSON()
        cursor = Number(data.id)
        const payload = JSON.stringify({ event: events[channelType] ?? null, data })
        res.write(`id: ${cursor}\nevent: message\ndata: ${payload}\n\n`)
      }

      const now = Date.now()
      if (!rows.length && now - lastHeartbeat >= 15_000) {
        res.write(': keep-alive\n\n')
        lastHeartbeat = now
      } else if (rows.length) {
        lastHeartbeat = now
      }

      await new Promise<void>(resolve => setTimeout(resolve, 1_000))
    }
    if (!closed) res.end()
  } catch (error) {
    Log.error(error instanceof Error ? error.stack ?? error.message : String(error))
    if (!res.writableEnded) res.destroy(error instanceof Error ? error : undefined)
  }
}

function touchPresenceLease(scope: string, user: any, presenceId: string) {
  const now = Date.now()
  for (const [key, lease] of presenceLeases) {
    if (lease.lastSeen <= now - PRESENCE_LEASE_MS) presenceLeases.delete(key)
  }

  const userId = String(user.id)
  const name = user.name || user.email || userId
  presenceLeases.set(`${scope}:${userId}:${presenceId}`, { userId, name, lastSeen: now })

  const hash: Record<string, { name: string }> = {}
  for (const lease of presenceLeases.values()) hash[lease.userId] = { name: lease.name }
  const ids = Object.keys(hash)
  return { count: ids.length, ids, hash }
}
