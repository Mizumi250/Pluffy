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
