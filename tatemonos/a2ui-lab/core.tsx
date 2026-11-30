/* @arkzen:meta
name: a2ui-lab
version: 2.0.0
description: Test of the "agent drops the interface" pattern, now with a real conversation. A bicycle workshop counter where you can simply talk to the assistant, and it may also drop one of three registered screens (booking form, price list, repair status) into the chat. The assistant is told which screen is on the page and hears about what you do inside it.
auth: false
*/

/* @arkzen:meta:web
title: Bengkel Rahayu - Workshop counter
label: Bengkel Rahayu
description: "Talk to the workshop counter. Ask about your bike, and the assistant can drop a booking form, the price list or a repair status screen into the conversation."
favicon: /tatemonos/a2ui-lab/assets/images/favicon.svg
*/

/* @arkzen:database:services
table: services
timestamps: true
softDeletes: false
columns:
  name:
    type: string
    length: 80
  price_idr:
    type: integer
  minutes:
    type: integer
  note:
    type: string
    length: 160
    nullable: true
seeder:
  count: 5
  data:
    - name: Basic tune-up
      price_idr: 75000
      minutes: 45
      note: Gears, brakes and tire pressure checked
    - name: Chain replacement
      price_idr: 120000
      minutes: 30
      note: Chain only, parts included
    - name: Brake adjustment
      price_idr: 50000
      minutes: 20
      note: Both wheels
    - name: Puncture repair
      price_idr: 25000
      minutes: 15
      note: Tube patch, one wheel
    - name: Full overhaul
      price_idr: 250000
      minutes: 180
      note: Strip down, clean, rebuild
*/

/* @arkzen:database:repair_tickets
table: repair_tickets
timestamps: true
softDeletes: false
columns:
  code:
    type: string
    length: 12
  customer:
    type: string
    length: 80
  bike:
    type: string
    length: 80
  status:
    type: string
    length: 20
    default: waiting
  note:
    type: string
    length: 160
    nullable: true
  ready_by:
    type: string
    length: 40
    nullable: true
seeder:
  count: 4
  data:
    - code: RR-2041
      customer: Haruto Nakamura
      bike: Green commuter, 26 inch
      status: in_progress
      note: Waiting for the new chain to be fitted
      ready_by: Tomorrow, 15:00
    - code: RR-2042
      customer: Dmitri Sokolov
      bike: Black folding bike
      status: ready
      note: Brakes adjusted, ready for pickup
      ready_by: Today
    - code: RR-2043
      customer: Siti Rahmawati
      bike: Red city bike
      status: waiting
      note: In the queue
      ready_by: In 2 days
    - code: RR-2044
      customer: Jonas Keller
      bike: Grey road bike
      status: picked_up
      note: Collected
      ready_by: Done
*/

/* @arkzen:database:bookings
table: bookings
timestamps: true
softDeletes: false
columns:
  name:
    type: string
    length: 80
  service:
    type: string
    length: 80
  day:
    type: string
    length: 10
  slot:
    type: string
    length: 5
*/

/* @arkzen:database:unmet_requests
table: unmet_requests
timestamps: true
softDeletes: false
columns:
  message:
    type: string
    length: 500
  source:
    type: string
    length: 10
*/

/* @arkzen:api:services
model: Service
controller: ServiceController
prefix: /api/a2ui-lab
middleware: []
endpoints:
  index:
    method: GET
    route: /services
    description: List the workshop services and prices
    query:
      per_page: integer|default:50
    response:
      type: collection
*/

/* @arkzen:api:repair_tickets
model: RepairTicket
controller: RepairTicketController
prefix: /api/a2ui-lab
middleware: []
endpoints:
  index:
    method: GET
    route: /tickets
    description: Look up repair tickets, filtered by code
    query:
      code: string
      per_page: integer|default:5
    response:
      type: collection
*/

/* @arkzen:api:bookings
model: Booking
controller: BookingController
prefix: /api/a2ui-lab
middleware: []
endpoints:
  store:
    method: POST
    route: /bookings
    description: Book a workshop slot
    validation:
      name: required|string|max:80
      service: required|string|max:80
      day: required|string|max:10
      slot: required|string|max:5
    response:
      type: single
*/

/* @arkzen:api:unmet_requests
model: UnmetRequest
controller: AssistantController
prefix: /api/a2ui-lab
middleware: []
endpoints:
  chat:
    method: POST
    route: /chat
    description: Talk to the counter assistant. Optionally receive one registered screen to draw.
    validation:
      message: nullable|string|max:500
    response:
      type: single
*/

/* @arkzen:endpoint:py:chat
*/
import asyncio
import ipaddress
import json
import re
import urllib.parse
import urllib.error
import urllib.request

raw = request.all()
if not isinstance(raw, dict):
    raw = {}
text = str(raw.get('message') or '').strip()[:500]
event = raw.get('event') if isinstance(raw.get('event'), dict) else None
if not text and not event:
    return response.json({'message': 'Send a message or a screen event.'}, 422)

MENU = {
    'booking_form': {
        'allowed': ['service'],
        'use': 'A form to book a workshop slot (service, day, time, name). Drop it when the visitor wants to book, schedule or reserve. Optional prop "service": one of the service names below.',
    },
    'price_list': {
        'allowed': [],
        'use': 'The list of services with prices and durations. Drop it when the visitor wants to see prices or compare services.',
    },
    'repair_status': {
        'allowed': ['code'],
        'use': 'A lookup for a repair ticket. Drop it when the visitor asks whether their bike is ready or about a repair. Optional prop "code" like RR-2041, only if they typed one.',
    },
}
SAY_DEFAULT = {
    'booking_form': 'Pick a service and a time and I will put you in the book.',
    'price_list': 'Here are the current prices.',
    'repair_status': 'Type your ticket code and I will look it up.',
}
SERVICE_WORDS = [
    (r'tune', 'Basic tune-up'),
    (r'chain', 'Chain replacement'),
    (r'brake', 'Brake adjustment'),
    (r'puncture|flat|tire|tyre', 'Puncture repair'),
    (r'overhaul|full', 'Full overhaul'),
]
STARTERS = ['Book a service', 'How much is a tune-up?', 'Is my bike ready?']

# ---- what the page tells us about itself ---------------------------------------------------------------
enabled_in = raw.get('enabled')
enabled = [name for name in MENU if not isinstance(enabled_in, list) or name in enabled_in]
screen = raw.get('screen') if isinstance(raw.get('screen'), dict) else {}
screen_name = str(screen.get('component') or '')[:30]
if screen_name not in MENU:
    screen_name = ''
screen_props = screen.get('props') if isinstance(screen.get('props'), dict) else {}
history_in = raw.get('history') if isinstance(raw.get('history'), list) else []
history = []
for item in history_in[-12:]:
    if not isinstance(item, dict):
        continue
    role = 'assistant' if item.get('role') == 'assistant' else 'user'
    content = str(item.get('text') or '').strip()[:500]
    shown = str(item.get('component') or '')
    if role == 'assistant' and shown in MENU:
        content = (content + ' [screen drawn: ' + shown + ']').strip()
    if content:
        history.append({'role': role, 'content': content})
recent_events = []
for item in (raw.get('events') if isinstance(raw.get('events'), list) else [])[-6:]:
    if isinstance(item, str) and item.strip():
        recent_events.append(item.strip()[:160])

def clean(value, limit):
    return re.sub(r'\s+', ' ', str(value or '')).strip()[:limit]

EVENT_LINES = {
    'booking_saved': lambda d: 'The visitor just booked ' + clean(d.get('service'), 60) + ' on ' + clean(d.get('day'), 12) + ' at ' + clean(d.get('slot'), 6) + ' (name: ' + clean(d.get('name'), 40) + ').',
    'ticket_checked': lambda d: 'The visitor looked up ticket ' + clean(d.get('code'), 12) + ' on the status screen. Result: ' + clean(d.get('status'), 30) + '.',
    'service_picked': lambda d: 'The visitor pressed Book next to ' + clean(d.get('service'), 60) + ' on the price list.',
    'screen_closed': lambda d: 'The visitor closed the ' + clean(d.get('component'), 30) + ' screen.',
}
event_line = ''
if event:
    kind = str(event.get('type') or '')
    detail = event.get('detail') if isinstance(event.get('detail'), dict) else {}
    builder = EVENT_LINES.get(kind)
    if builder is None:
        return response.json({'message': 'Unknown screen event.'}, 422)
    event_line = builder(detail)
    event = {'type': kind, 'detail': detail}

# ---- rules mode (no model key): small but still conversational -----------------------------------------
def rule_reply(message, event):
    if event:
        kind, detail = event['type'], event['detail']
        if kind == 'booking_saved':
            return 'none', {}, 'Booked: ' + clean(detail.get('service'), 60) + ' on ' + clean(detail.get('day'), 12) + ' at ' + clean(detail.get('slot'), 6) + '. See you then. Anything else I can do?', ['Is my bike ready?', 'How much is a tune-up?'], False
        if kind == 'ticket_checked':
            return 'none', {}, 'That is the latest on ' + clean(detail.get('code'), 12) + '. Ask me if you want to book another visit.', ['Book a service'], False
        if kind == 'service_picked':
            return 'booking_form', {'service': clean(detail.get('service'), 60)}, 'Good choice. Pick a day and a time for ' + clean(detail.get('service'), 60) + '.', [], False
        return 'none', {}, 'No problem. Tell me what you need next.', STARTERS, False
    low = message.lower()
    found = re.search(r'\brr-\d{4}\b', low)
    if found:
        return 'repair_status', {'code': found.group(0).upper()}, 'Looking up ' + found.group(0).upper() + '.', [], False
    if re.search(r'\b(ready|status|ticket|picked up|pick up|collect)\b', low):
        return 'repair_status', {}, SAY_DEFAULT['repair_status'], [], False
    if re.search(r'\b(book|booking|schedule|appointment|reserve|slot)\b', low):
        props = {}
        for pattern, name in SERVICE_WORDS:
            if re.search(pattern, low):
                props['service'] = name
                break
        return 'booking_form', props, SAY_DEFAULT['booking_form'], [], False
    if re.search(r'\b(price|prices|cost|costs|how much|rate|rates|fee)\b', low):
        return 'price_list', {}, SAY_DEFAULT['price_list'], [], False
    if re.search(r'\b(hi|hello|hey|halo|selamat|good morning|good afternoon)\b', low):
        return 'none', {}, 'Hello, welcome to Bengkel Rahayu. What does your bike need today?', STARTERS, False
    if re.search(r'\b(open|opening|hours|close|closing|when|where|address|location)\b', low):
        return 'none', {}, 'We are open Monday to Saturday, 09:00 to 17:00, and closed on Sunday.', ['Book a service'], False
    if re.search(r'\b(thanks|thank you|terima kasih|ok|okay|great)\b', low):
        return 'none', {}, 'You are welcome. Come by any time.', [], False
    return 'none', {}, 'I am running without the language model right now, so I can only help with booking, prices and repair status. Pick one of these.', STARTERS, True

def finish(component, props, say, suggestions, unsupported, source):
    if component not in enabled:
        if component in MENU:
            say = (say + ' ' if say else '') + 'That screen is switched off in the Screens card, so I cannot show it.'
        component, props = 'none', {}
    safe = {}
    if component in MENU and isinstance(props, dict):
        for key in MENU[component]['allowed']:
            value = props.get(key)
            if isinstance(value, str) and value.strip():
                safe[key] = value.strip()[:60]
    say = clean(say, 600) or (SAY_DEFAULT.get(component) or 'Tell me more.')
    tips = []
    if isinstance(suggestions, list):
        tips = [clean(s, 40) for s in suggestions if isinstance(s, str) and clean(s, 40)][:3]
    return {
        'say': say,
        'component': component,
        'props': safe,
        'suggestions': tips,
        'unsupported': bool(unsupported),
        'source': source,
    }

component, props, say, tips, unsupported = rule_reply(text, event)
result = finish(component, props, say, tips, unsupported, 'rules')

# ---- model mode (needs PLUFF_AI_API_KEY, only for local requests so a public site never spends the key) -
client_ip = request.ip()
try:
    is_local_client = client_ip is not None and ipaddress.ip_address(client_ip).is_loopback
except ValueError:
    is_local_client = False

api_key = env('PLUFF_AI_API_KEY')
base_url = (env('PLUFF_AI_BASE_URL', 'https://generativelanguage.googleapis.com/v1beta/openai/') or '').rstrip('/')
model = env('PLUFF_AI_MODEL', 'gemini-3.6-flash')
parsed_url = urllib.parse.urlsplit(base_url)
url_ok = (
    parsed_url.scheme in ('https', 'http') and bool(parsed_url.hostname)
    and not parsed_url.username and not parsed_url.password and not parsed_url.query and not parsed_url.fragment
    and (parsed_url.scheme == 'https' or parsed_url.hostname in ('localhost', '127.0.0.1', '::1'))
)

if api_key and is_local_client and url_ok:
    services = await Service.query().limit(30).get()
    price_lines = '; '.join(
        str(item.name) + ' Rp ' + str(item.price_idr) + ' (' + str(item.minutes) + ' min)' for item in services
    ) or 'no services listed'
    menu_text = json.dumps({name: MENU[name]['use'] for name in enabled}) if enabled else 'none. Screens are switched off, so only talk.'
    visible = (screen_name + ' ' + json.dumps(screen_props)) if screen_name else 'none'
    system = (
        'You are the counter assistant of Bengkel Rahayu, a small bicycle workshop in Yogyakarta. '
        'Open Monday to Saturday 09:00 to 17:00, closed Sunday. '
        'Talk like a friendly mechanic: plain short sentences, no emoji, no em dashes. '
        'You can chat about bikes (flat tires, noisy chains, brakes, basic care) in 1 to 4 sentences, and answer questions about the workshop. '
        'Only quote prices from the list below. Never invent ticket details, names or availability. '
        'HOW THE INTERFACE WORKS (called A2UI): besides talking, you may ask the page to draw ONE small screen inside the chat. '
        'You do that by naming it in the JSON reply. The page only draws names from the menu, and the visitor can switch screens off. '
        'Drop a screen only when the visitor needs to DO something that the screen does. Do not drop a screen for general talk. '
        'If the same screen is already visible, do not drop it again, talk about it instead. '
        'Some user turns are screen events written like [screen event]. They tell you what the visitor did inside a screen you drew. '
        'Answer those turns naturally, in one or two sentences, and only drop a new screen if it helps. '
        'Screens you may draw now: ' + menu_text + '. '
        'Screen currently visible: ' + visible + '. '
        'Recent screen events: ' + (' | '.join(recent_events) if recent_events else 'none') + '. '
        'Services: ' + price_lines + '. '
        'If the visitor asks for something no screen can do and you cannot do by talking (for example ordering a part), say so kindly and set "unsupported" to true. '
        'Reply with JSON only, no markdown: {"say": "<your reply>", "component": "<screen name or none>", "props": {}, "suggestions": ["<up to 3 short follow-ups>"], "unsupported": false}.'
    )
    turn = ('[screen event] ' + event_line) if event else text
    payload = json.dumps({
        'model': model,
        'stream': False,
        'messages': [{'role': 'system', 'content': system}] + history + [{'role': 'user', 'content': turn}],
    }).encode('utf-8')

    def _ask_model():
        req = urllib.request.Request(
            base_url + '/chat/completions',
            data=payload,
            headers={'Content-Type': 'application/json', 'Authorization': 'Bearer ' + api_key},
            method='POST',
        )
        with urllib.request.urlopen(req, timeout=25) as reply:
            return json.loads(reply.read().decode('utf-8'))

    try:
        loop = asyncio.get_running_loop()
        answer = await loop.run_in_executor(None, _ask_model)
        content = (((answer.get('choices') or [{}])[0]).get('message') or {}).get('content') or ''
        start, end = content.find('{'), content.rfind('}')
        decoded = json.loads(content[start:end + 1])
        result = finish(decoded.get('component'), decoded.get('props'), decoded.get('say'), decoded.get('suggestions'), decoded.get('unsupported'), 'model')
    except Exception:
        pass

if result['unsupported'] and text:
    await UnmetRequest.create({'message': text, 'source': result['source']})

return response.json(result)
/* @arkzen:endpoint:py:chat:end */

/* @arkzen:web:components:shared */
'use client'

import React, { useEffect, useRef, useState } from 'react'
import { MessageSquare, Wrench, Info, X, Send, CalendarDays, Receipt, Search, Bike } from 'lucide-react'

type Props = Record<string, string>
type Plan = { say: string; component: string; props: Props; suggestions: string[]; source?: string }
type Detail = Record<string, string>
type EventFn = (type: string, detail: Detail) => void
type Service = { id: number; name: string; price_idr: number; minutes: number; note: string | null }
type Ticket = { code: string; customer: string; bike: string; status: string; note: string | null; ready_by: string | null }
type Message = { id: number; role: 'user' | 'assistant'; text: string; component?: string; props?: Props; suggestions?: string[]; closed?: boolean }

const API = '/api/a2ui-lab'
const SLOTS = ['09:00', '11:00', '14:00', '16:00']
const STEPS = [
  { key: 'waiting', label: 'In the queue' },
  { key: 'in_progress', label: 'On the stand' },
  { key: 'ready', label: 'Ready' },
  { key: 'picked_up', label: 'Picked up' },
]
const SCREENS = [
  { key: 'booking_form', label: 'Booking form', hint: 'Service, day, time and name', Icon: CalendarDays },
  { key: 'price_list', label: 'Price list', hint: 'Services, prices, durations', Icon: Receipt },
  { key: 'repair_status', label: 'Repair status', hint: 'Look up a ticket by code', Icon: Search },
]
const STARTERS = ['Book a service', 'How much is a tune-up?', 'Is my bike ready?']

const idr = (value: number) => 'Rp ' + (value ?? 0).toLocaleString('id-ID')
const listOf = (body: any): any[] => (Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [])
const isoDay = (offset: number) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  const p = (n: number) => String(n).padStart(2, '0')
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate())
}
const stepLabel = (key: string) => STEPS.find(step => step.key === key)?.label ?? key

const useServices = () => {
  const API = '/api/a2ui-lab'
  const listOf = (body: any): any[] => (Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [])
  const [services, setServices] = useState<Service[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    fetch(API + '/services', { headers: { Accept: 'application/json' } })
      .then(res => (res.ok ? res.json() : Promise.reject(new Error('The price list did not load.'))))
      .then(body => { if (alive) setServices(listOf(body)) })
      .catch(reason => { if (alive) setError(reason instanceof Error ? reason.message : 'The price list did not load.') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [tick])
  return { services, loading, error, retry: () => setTick(value => value + 1) }
}

const useTickets = () => {
  const API = '/api/a2ui-lab'
  const listOf = (body: any): any[] => (Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [])
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    fetch(API + '/tickets?per_page=50', { headers: { Accept: 'application/json' } })
      .then(res => (res.ok ? res.json() : Promise.reject(new Error('The bench list did not load.'))))
      .then(body => { if (alive) setTickets(listOf(body)) })
      .catch(reason => { if (alive) setError(reason instanceof Error ? reason.message : 'The bench list did not load.') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])
  return { tickets, loading, error }
}

const Switch = ({ on, onChange, label }: { on: boolean; onChange: (next: boolean) => void; label: string }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} className={'a2-switch' + (on ? ' on' : '')} onClick={() => onChange(!on)}>
    <span className="a2-knob" />
  </button>
)

const ScreenFrame = ({ title, Icon, onClose, children }: { title: string; Icon: React.ComponentType<any>; onClose: () => void; children: React.ReactNode }) => (
  <section className="a2-stub a2-in" aria-label={title}>
    <header className="a2-stub-head">
      <span className="a2-stub-title"><Icon size={18} aria-hidden="true" />{title}</span>
      <span className="a2-drawn">drawn by the assistant</span>
      <button type="button" className="a2-x" aria-label={'Close ' + title} onClick={onClose}><X size={16} aria-hidden="true" /></button>
    </header>
    <div className="a2-stub-body">{children}</div>
  </section>
)

const PriceList = ({ onEvent, onClose }: { props: Props; onEvent: EventFn; onClose: () => void }) => {
  const { services, loading, error, retry } = useServices()
  return (
    <ScreenFrame title="Price list" Icon={Receipt} onClose={onClose}>
      {loading && <p className="a2-muted">Loading prices...</p>}
      {error && <p role="alert" className="a2-err">{error} <button type="button" className="a2-link" onClick={retry}>Try again</button></p>}
      <ul className="a2-rows">
        {services.map(item => (
          <li key={item.id} className="a2-row">
            <div>
              <p className="a2-row-name">{item?.name}</p>
              <p className="a2-muted a2-small">{item?.minutes} min{item?.note ? ', ' + item.note : ''}</p>
            </div>
            <p className="a2-price">{idr(item?.price_idr)}</p>
            <button type="button" className="a2-ghost" aria-label={'Book ' + item?.name} onClick={() => onEvent('service_picked', { service: item?.name ?? '' })}>Book</button>
          </li>
        ))}
      </ul>
    </ScreenFrame>
  )
}

const BookingForm = ({ props, onEvent, onClose }: { props: Props; onEvent: EventFn; onClose: () => void }) => {
  const { services, loading, error, retry } = useServices()
  const [service, setService] = useState(props?.service ?? '')
  const [day, setDay] = useState(isoDay(1))
  const [slot, setSlot] = useState(SLOTS[0])
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [done, setDone] = useState('')

  useEffect(() => {
    if (services.length > 0) setService(services.find(item => item?.name?.toLowerCase() === service.toLowerCase())?.name ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [services])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setProblem('')
    try {
      const res = await fetch(API + '/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ name: name.trim(), service, day, slot }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        const first = body?.errors ? (Object.values(body.errors) as any[])?.[0]?.[0] : null
        throw new Error(first ?? body?.message ?? 'The booking was not saved.')
      }
      setDone(service + ', ' + day + ' at ' + slot + '. See you, ' + name.trim().split(' ')[0] + '.')
      onEvent('booking_saved', { service, day, slot, name: name.trim() })
    } catch (reason) {
      setProblem(reason instanceof Error ? reason.message : 'The booking was not saved.')
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <ScreenFrame title="Booked" Icon={CalendarDays} onClose={onClose}>
        <p className="a2-done">{done}</p>
      </ScreenFrame>
    )
  }

  return (
    <ScreenFrame title="Book a service" Icon={CalendarDays} onClose={onClose}>
      {error && <p role="alert" className="a2-err">{error} <button type="button" className="a2-link" onClick={retry}>Try again</button></p>}
      <form onSubmit={submit} className="a2-form">
        <label className="a2-field">
          <span>Service</span>
          <select required value={service} onChange={e => setService(e.target.value)} disabled={loading}>
            <option value="">{loading ? 'Loading...' : 'Choose one'}</option>
            {services.map(item => <option key={item.id} value={item.name}>{item.name} ({idr(item.price_idr)})</option>)}
          </select>
        </label>
        <div className="a2-two">
          <label className="a2-field">
            <span>Day</span>
            <input type="date" required value={day} min={isoDay(0)} onChange={e => setDay(e.target.value)} />
          </label>
          <label className="a2-field">
            <span>Time</span>
            <select value={slot} onChange={e => setSlot(e.target.value)}>
              {SLOTS.map(item => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
        </div>
        <label className="a2-field">
          <span>Your name</span>
          <input required maxLength={80} value={name} onChange={e => setName(e.target.value)} autoComplete="name" />
        </label>
        {problem && <p role="alert" className="a2-err">{problem}</p>}
        <button type="submit" className="a2-primary" disabled={busy || !service || !name.trim()}>{busy ? 'Saving...' : 'Book it'}</button>
      </form>
    </ScreenFrame>
  )
}

const RepairStatus = ({ props, onEvent, onClose }: { props: Props; onEvent: EventFn; onClose: () => void }) => {
  const [code, setCode] = useState(props?.code ?? '')
  const [ticket, setTicket] = useState<Ticket | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  const lookup = async (value: string, announce: boolean) => {
    const wanted = value.trim().toUpperCase()
    if (!wanted || busy) return
    setBusy(true)
    setProblem('')
    setTicket(null)
    try {
      const res = await fetch(API + '/tickets?code=' + encodeURIComponent(wanted), { headers: { Accept: 'application/json' } })
      if (!res.ok) throw new Error('The lookup failed. Try again in a moment.')
      const found = listOf(await res.json()).find((item: Ticket) => item?.code === wanted) ?? null
      if (!found) setProblem('No ticket with code ' + wanted + '. Codes look like RR-2041.')
      setTicket(found)
      if (found && announce) onEvent('ticket_checked', { code: found.code, status: stepLabel(found.status) })
    } catch (reason) {
      setProblem(reason instanceof Error ? reason.message : 'The lookup failed.')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (props?.code) lookup(props.code, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const at = STEPS.findIndex(step => step.key === ticket?.status)
  return (
    <ScreenFrame title="Repair status" Icon={Search} onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); lookup(code, true) }} className="a2-inline">
        <label className="a2-field a2-grow">
          <span>Ticket code</span>
          <input value={code} onChange={e => setCode(e.target.value)} placeholder="RR-2041" maxLength={12} />
        </label>
        <button type="submit" className="a2-primary" disabled={busy || !code.trim()}>{busy ? 'Looking...' : 'Check'}</button>
      </form>
      {problem && <p role="alert" className="a2-err">{problem}</p>}
      {ticket && (
        <div className="a2-result">
          <p className="a2-row-name">{ticket.bike}</p>
          <ol className="a2-track" aria-label="Repair progress">
            {STEPS.map((step, index) => (
              <li key={step.key} className={index <= at ? 'on' : ''} aria-current={index === at ? 'step' : undefined}>{step.label}</li>
            ))}
          </ol>
          <p>{ticket.note}</p>
          {ticket.ready_by && <p className="a2-muted a2-small">Expected: {ticket.ready_by}</p>}
        </div>
      )}
    </ScreenFrame>
  )
}

const BenchCard = () => {
  const { tickets, loading, error } = useTickets()
  const total = tickets.length
  return (
    <section className="a2-card" aria-labelledby="a2-bench-title">
      <header className="a2-card-head">
        <div>
          <h2 id="a2-bench-title">Bench today</h2>
          <p className="a2-muted a2-small">{loading ? 'Loading...' : total + (total === 1 ? ' bike' : ' bikes') + ' on the board'}</p>
        </div>
      </header>
      {error && <p role="alert" className="a2-err a2-small">{error}</p>}
      <ul className="a2-bars">
        {STEPS.map(step => {
          const count = tickets.filter(item => item?.status === step.key).length
          return (
            <li key={step.key}>
              <span className="a2-bar-label">{step.label}</span>
              <span className="a2-bar" aria-hidden="true"><span style={{ width: total ? Math.round((count / total) * 100) + '%' : '0%' }} /></span>
              <span className="a2-bar-count">{count}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

const BenchView = () => {
  const { tickets, loading, error } = useTickets()
  return (
    <div className="a2-pane">
      <h2 className="a2-pane-title">The bench</h2>
      <p className="a2-muted">Every bike in the workshop right now. Customer names stay off this board.</p>
      {loading && <p className="a2-muted">Loading...</p>}
      {error && <p role="alert" className="a2-err">{error}</p>}
      <ul className="a2-bench">
        {tickets.map(item => {
          const at = STEPS.findIndex(step => step.key === item?.status)
          return (
            <li key={item.code} className="a2-bench-row">
              <div>
                <p className="a2-row-name">{item.bike}</p>
                <p className="a2-muted a2-small">{item.code}{item.note ? ', ' + item.note : ''}</p>
              </div>
              <ol className="a2-track a2-track-mini" aria-label={'Progress ' + stepLabel(item.status)}>
                {STEPS.map((step, index) => <li key={step.key} className={index <= at ? 'on' : ''} aria-current={index === at ? 'step' : undefined}>{step.label}</li>)}
              </ol>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

const HowView = ({ onTry }: { onTry: (text: string) => void }) => (
  <div className="a2-pane">
    <h2 className="a2-pane-title">How this counter works</h2>
    <ol className="a2-steps">
      <li><strong>You write a message.</strong> The page sends it with the last few turns, the screen that is open right now, and what you did inside screens.</li>
      <li><strong>The server asks the model.</strong> The model is told it may draw one screen, and which three screens exist. Without a key it falls back to plain rules.</li>
      <li><strong>The model answers with JSON.</strong> A sentence to say, and optionally the name of one screen with a few allowed props.</li>
      <li><strong>The page decides.</strong> A name that is not registered, or that you switched off, is never drawn. Only the sentence shows.</li>
      <li><strong>Your actions flow back.</strong> Book, look up a ticket or press Book on a price, and the assistant hears about it on the next turn.</li>
    </ol>
    <h3 className="a2-pane-sub">Try this, in order</h3>
    <ul className="a2-try">
      {[
        'My chain keeps slipping when I pedal hard. Any idea why?',
        'How much is a chain replacement?',
        'Book it for Friday morning',
        'Is RR-2042 ready?',
        'Thanks, that is all',
      ].map(item => <li key={item}><button type="button" className="a2-chip" onClick={() => onTry(item)}>{item}</button></li>)}
    </ul>
    <p className="a2-muted a2-small">First one should be a plain answer with no screen. The next ones should each draw a screen, and the reply after you book should mention your booking. Switch a screen off in the Screens card and ask again: the assistant has to talk instead.</p>
  </div>
)

const WheelMark = () => (
  <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true" focusable="false">
    <circle cx="16" cy="16" r="11" fill="none" stroke="currentColor" strokeWidth="3" />
    <circle cx="16" cy="16" r="2.6" fill="currentColor" />
    <path d="M16 5v8M16 19v8M5 16h8M19 16h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
)
/* @arkzen:web:components:shared:end */

/* @arkzen:web:style */
@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;700&family=Karla:wght@400;600;700&display=swap');
:root {
  --a2-canvas: #cddcd7; --a2-panel: #f4f8f6; --a2-panel-2: #e7efec; --a2-ink: #12261f; --a2-sub: #4b6159;
  --a2-line: rgba(18, 38, 31, 0.16); --a2-primary: #12705a; --a2-primary-d: #0c5444; --a2-on: #ffffff;
  --a2-chain: #f2b705; --a2-ok: #20683f; --a2-bad: #a63d36;
}
.a2-root { background: var(--a2-canvas); color: var(--a2-ink); font-family: 'Karla', sans-serif; font-size: 1rem; line-height: 1.5; min-height: 100vh; }
.a2-root h1, .a2-root h2, .a2-root h3, .a2-row-name, .a2-hero { font-family: 'Bricolage Grotesque', sans-serif; }
.a2-root button { cursor: pointer; font: inherit; }
.a2-root :focus-visible { outline: 3px solid var(--a2-chain); outline-offset: 2px; }
.a2-shell { display: grid; grid-template-columns: 84px minmax(0, 1fr) 320px; grid-template-areas: 'rail head head' 'rail main aside'; gap: 16px; max-width: 1320px; margin: 0 auto; padding: 24px 20px; }
.a2-rail { grid-area: rail; display: flex; flex-direction: column; align-items: center; gap: 10px; background: var(--a2-panel); border-radius: 18px; padding: 16px 8px; align-self: start; position: sticky; top: 24px; }
.a2-logo { color: var(--a2-primary); margin-bottom: 8px; }
.a2-nav { display: grid; justify-items: center; gap: 2px; width: 64px; padding: 8px 0 6px; border-radius: 12px; color: var(--a2-sub); font-size: 0.75rem; font-weight: 600; background: transparent; border: 0; }
.a2-nav:hover { background: var(--a2-panel-2); color: var(--a2-ink); }
.a2-nav[aria-current='page'] { background: var(--a2-ink); color: var(--a2-panel); }
.a2-head { grid-area: head; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 4px 4px 0; }
.a2-title { font-size: 1.75rem; line-height: 1.15; font-weight: 700; letter-spacing: -0.01em; }
.a2-sub { color: var(--a2-sub); font-size: 0.9rem; }
.a2-head-right { display: flex; align-items: center; gap: 12px; }
.a2-mode { font-size: 0.85rem; font-weight: 700; padding: 0.4rem 0.8rem; border-radius: 8px; background: var(--a2-panel); border: 1.5px solid var(--a2-line); }
.a2-mode.model { border-color: var(--a2-primary); color: var(--a2-primary-d); }
.a2-avatar { width: 40px; height: 40px; border-radius: 50%; background: var(--a2-ink); color: var(--a2-panel); display: grid; place-items: center; font-weight: 700; font-size: 0.9rem; }
.a2-main { grid-area: main; background: var(--a2-panel); border-radius: 18px; display: flex; flex-direction: column; height: min(80vh, 780px); min-height: 520px; min-width: 0; }
.a2-chat { flex: 1; overflow-y: auto; padding: 20px 22px 8px; display: grid; align-content: start; gap: 16px; }
.a2-hero { font-size: clamp(1.9rem, 4vw, 2.8rem); line-height: 1.08; font-weight: 700; letter-spacing: -0.02em; max-width: 14ch; }
.a2-hello { display: grid; gap: 18px; padding-top: 8px; }
.a2-msg-user { justify-self: end; max-width: 85%; background: var(--a2-primary); color: var(--a2-on); border-radius: 14px 14px 3px 14px; padding: 0.55rem 0.95rem; }
.a2-msg-bot { display: grid; gap: 12px; max-width: 46rem; }
.a2-who { font-size: 0.75rem; font-weight: 700; color: var(--a2-sub); letter-spacing: 0.04em; text-transform: uppercase; }
.a2-composer { display: flex; gap: 10px; padding: 14px 22px 18px; border-top: 1.5px solid var(--a2-line); }
.a2-composer input { flex: 1; min-width: 0; border: 1.5px solid var(--a2-ink); border-radius: 10px; background: #fff; padding: 0.65rem 0.85rem; font: inherit; color: var(--a2-ink); min-height: 2.9rem; }
.a2-aside { grid-area: aside; display: grid; gap: 16px; align-content: start; }
.a2-card { background: var(--a2-panel); border-radius: 18px; padding: 16px 18px; display: grid; gap: 12px; }
.a2-card-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
.a2-card h2 { font-size: 1.05rem; font-weight: 700; }
.a2-screens { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.a2-screens li { display: grid; grid-template-columns: auto 1fr auto; gap: 10px; align-items: center; }
.a2-ico { width: 34px; height: 34px; border-radius: 9px; background: var(--a2-panel-2); display: grid; place-items: center; color: var(--a2-primary-d); }
.a2-screen-name { font-weight: 700; font-size: 0.95rem; line-height: 1.2; }
.a2-switch { width: 44px; height: 26px; border-radius: 13px; background: #aab9b3; border: 0; padding: 3px; display: block; transition: background 0.15s; }
.a2-switch.on { background: var(--a2-primary); }
.a2-knob { display: block; width: 20px; height: 20px; border-radius: 50%; background: #fff; transition: transform 0.15s; }
.a2-switch.on .a2-knob { transform: translateX(18px); }
.a2-sees { display: grid; gap: 8px; margin: 0; }
.a2-sees div { display: grid; grid-template-columns: 7.2rem 1fr; gap: 8px; font-size: 0.9rem; }
.a2-sees dt { color: var(--a2-sub); font-weight: 600; }
.a2-sees dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
.a2-bars { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.a2-bars li { display: grid; grid-template-columns: 6.4rem 1fr 1.6rem; gap: 10px; align-items: center; font-size: 0.9rem; }
.a2-bar { height: 10px; background: var(--a2-panel-2); border-radius: 5px; overflow: hidden; }
.a2-bar > span { display: block; height: 100%; background: var(--a2-primary); border-radius: 5px; }
.a2-bar-count { font-weight: 700; text-align: right; }
.a2-stub { background: #fff; border: 1.5px solid var(--a2-ink); border-radius: 8px; max-width: 36rem; position: relative; }
.a2-stub::before, .a2-stub::after { content: ''; position: absolute; top: 2.85rem; width: 0.9rem; height: 0.9rem; border-radius: 50%; background: var(--a2-panel); border: 1.5px solid var(--a2-ink); }
.a2-stub::before { left: -0.5rem; clip-path: inset(0 0 0 50%); }
.a2-stub::after { right: -0.5rem; clip-path: inset(0 50% 0 0); }
.a2-stub-head { display: flex; align-items: center; gap: 10px; padding: 0.7rem 0.8rem 0.65rem 1rem; border-bottom: 2px dashed var(--a2-line); }
.a2-stub-title { display: inline-flex; align-items: center; gap: 8px; font-family: 'Bricolage Grotesque', sans-serif; font-weight: 700; font-size: 1.05rem; }
.a2-drawn { margin-left: auto; font-size: 0.75rem; color: var(--a2-sub); font-weight: 600; }
.a2-x { width: 32px; height: 32px; border-radius: 8px; border: 0; background: transparent; display: grid; place-items: center; color: var(--a2-sub); }
.a2-x:hover { background: var(--a2-panel-2); color: var(--a2-ink); }
.a2-stub-body { padding: 1rem; display: grid; gap: 0.8rem; }
.a2-rows { display: grid; list-style: none; padding: 0; margin: 0; }
.a2-row { display: grid; grid-template-columns: 1fr auto auto; gap: 0.75rem; align-items: center; padding: 0.55rem 0; border-bottom: 1px solid var(--a2-line); }
.a2-row:last-child { border-bottom: 0; }
.a2-row-name { font-weight: 700; }
.a2-price { font-weight: 700; white-space: nowrap; }
.a2-muted { color: var(--a2-sub); }
.a2-small { font-size: 0.875rem; }
.a2-field { display: grid; gap: 0.25rem; font-weight: 700; font-size: 0.9rem; }
.a2-field input, .a2-field select { border: 1.5px solid var(--a2-ink); border-radius: 8px; background: #fff; padding: 0.6rem 0.7rem; font: inherit; font-weight: 400; color: var(--a2-ink); min-height: 2.75rem; }
.a2-form { display: grid; gap: 0.8rem; }
.a2-two { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
.a2-inline { display: flex; gap: 0.6rem; align-items: end; }
.a2-grow { flex: 1; }
.a2-primary { background: var(--a2-primary); color: var(--a2-on); border: 0; border-radius: 10px; padding: 0.6rem 1.2rem; min-height: 2.75rem; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
.a2-primary:hover:not(:disabled) { background: var(--a2-primary-d); }
.a2-primary:disabled { opacity: 0.45; cursor: not-allowed; }
.a2-ghost { border: 1.5px solid var(--a2-ink); border-radius: 8px; padding: 0.35rem 0.85rem; min-height: 2.25rem; font-weight: 700; background: transparent; color: var(--a2-ink); }
.a2-ghost:hover { background: var(--a2-chain); }
.a2-link { text-decoration: underline; font-weight: 700; background: none; border: 0; color: inherit; }
.a2-err { color: var(--a2-bad); font-weight: 700; }
.a2-done { font-weight: 700; color: var(--a2-ok); }
.a2-track { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.3rem; list-style: none; padding: 0; margin: 0.5rem 0; font-size: 0.8rem; }
.a2-track li { border-top: 5px solid var(--a2-line); padding-top: 0.3rem; color: var(--a2-sub); }
.a2-track li.on { border-top-color: var(--a2-ink); color: var(--a2-ink); font-weight: 700; }
.a2-track li[aria-current='step'] { border-top-color: var(--a2-chain); }
.a2-chips { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.a2-chip { border: 1.5px solid var(--a2-ink); border-radius: 10px; padding: 0.45rem 0.9rem; min-height: 2.5rem; background: #fff; font-weight: 700; color: var(--a2-ink); text-align: left; }
.a2-chip:hover { background: var(--a2-chain); }
.a2-pane { padding: 22px; display: grid; gap: 14px; align-content: start; overflow-y: auto; }
.a2-pane-title { font-size: 1.6rem; font-weight: 700; line-height: 1.15; }
.a2-pane-sub { font-size: 1.1rem; font-weight: 700; margin-top: 6px; }
.a2-steps { margin: 0; padding-left: 1.3rem; display: grid; gap: 10px; max-width: 46rem; }
.a2-try { list-style: none; padding: 0; margin: 0; display: flex; flex-wrap: wrap; gap: 8px; }
.a2-bench { list-style: none; padding: 0; margin: 0; display: grid; gap: 4px; }
.a2-bench-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 24rem); gap: 16px; align-items: center; padding: 12px 0; border-bottom: 1px solid var(--a2-line); }
.a2-track-mini { margin: 0; }
.a2-in { animation: a2-slide 0.28s ease-out both; }
@keyframes a2-slide { from { opacity: 0; transform: translateX(-14px); } to { opacity: 1; transform: translateX(0); } }
.a2-wait { color: var(--a2-sub); font-weight: 600; animation: a2-pulse 1.1s ease-in-out infinite; }
@keyframes a2-pulse { 50% { opacity: 0.45; } }
@media (prefers-reduced-motion: reduce) { .a2-in, .a2-wait { animation: none; } .a2-knob, .a2-switch { transition: none; } }
@media (max-width: 1080px) {
  .a2-shell { grid-template-columns: 84px minmax(0, 1fr); grid-template-areas: 'rail head' 'rail main' 'rail aside'; }
}
@media (max-width: 760px) {
  .a2-shell { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'head' 'rail' 'main' 'aside'; padding: 14px 12px; gap: 12px; }
  .a2-rail { flex-direction: row; justify-content: center; position: static; padding: 8px; gap: 6px; }
  .a2-logo { display: none; }
  .a2-main { height: auto; min-height: 70vh; }
  .a2-chat { max-height: 62vh; }
  .a2-title { font-size: 1.4rem; }
  .a2-bench-row { grid-template-columns: 1fr; }
  .a2-row { grid-template-columns: 1fr auto; }
  .a2-row > div { grid-column: 1; }
  .a2-row .a2-price { grid-column: 1; grid-row: 2; }
  .a2-row .a2-ghost { grid-column: 2; grid-row: 1 / span 2; align-self: center; }
  .a2-drawn { display: none; }
}
/* @arkzen:web:style:end */

/* @arkzen:web:page:index */
/* @arkzen:web:page:layout:guest */
/* The registry is the whole menu. A name that is not here, or is switched off, can never be drawn. */
const REGISTRY: Record<string, { Component: React.ComponentType<{ props: Props; onEvent: EventFn; onClose: () => void }>; allowed: string[] }> = {
  booking_form: { Component: BookingForm, allowed: ['service'] },
  price_list: { Component: PriceList, allowed: [] },
  repair_status: { Component: RepairStatus, allowed: ['code'] },
}

const FALLBACK_SAY = 'I can only help with booking, prices and repair status here. Pick one of these.'

const acceptPlan = (raw: any, allowedNow: string[]): Plan => {
  const name = typeof raw?.component === 'string' ? raw.component : 'none'
  const entry = REGISTRY[name]
  const suggestions: string[] = Array.isArray(raw?.suggestions) ? raw.suggestions.filter((s: any) => typeof s === 'string').slice(0, 3) : []
  const say = typeof raw?.say === 'string' && raw.say.trim() ? raw.say.trim().slice(0, 600) : ''
  if (!entry || !allowedNow.includes(name)) return { component: 'none', props: {}, say: say || FALLBACK_SAY, suggestions: suggestions.length ? suggestions : STARTERS }
  const props: Props = {}
  for (const key of entry.allowed) {
    const value = raw?.props?.[key]
    if (typeof value === 'string' && value.trim()) props[key] = value.trim().slice(0, 60)
  }
  return { component: name, props, say, suggestions, source: raw?.source }
}

const describeEvent = (type: string, detail: Detail) => {
  if (type === 'booking_saved') return 'Booked ' + detail.service + ' on ' + detail.day + ' at ' + detail.slot
  if (type === 'ticket_checked') return 'Looked up ' + detail.code + ': ' + detail.status
  if (type === 'service_picked') return 'Pressed Book on ' + detail.service
  if (type === 'screen_closed') return 'Closed the ' + (SCREENS.find(item => item.key === detail.component)?.label ?? 'screen').toLowerCase()
  return type
}

const IndexPage = () => {
  const [view, setView] = useState<'counter' | 'bench' | 'how'>('counter')
  const [messages, setMessages] = useState<Message[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [allowAll, setAllowAll] = useState(true)
  const [on, setOn] = useState<Record<string, boolean>>({ booking_form: true, price_list: true, repair_status: true })
  const [eventLog, setEventLog] = useState<string[]>([])
  const [mode, setMode] = useState<'' | 'model' | 'rules'>('')
  const [turns, setTurns] = useState(0)
  const bottom = useRef<HTMLDivElement>(null)
  const live = useRef({ messages, on, allowAll, eventLog })
  live.current = { messages, on, allowAll, eventLog }

  useEffect(() => { bottom.current?.scrollIntoView?.({ block: 'end' }) }, [messages, busy, view])

  const allowedNow = () => (live.current.allowAll ? Object.keys(REGISTRY).filter(key => live.current.on[key]) : [])
  const visible = [...messages].reverse().find(item => item.role === 'assistant' && item.component && !item.closed)
  const activeCount = allowAll ? Object.values(on).filter(Boolean).length : 0

  const push = (items: Omit<Message, 'id'>[]) =>
    setMessages(current => [...current, ...items.map((item, i) => ({ ...item, id: current.length + i + 1 }))])

  const send = async (value: string, event?: { type: string; detail: Detail }) => {
    const message = value.trim()
    if ((!message && !event) || busy) return
    const snapshot = live.current
    const shown = [...snapshot.messages].reverse().find(item => item.role === 'assistant' && item.component && !item.closed)
    setError('')
    if (message) push([{ role: 'user', text: message }])
    if (event) setEventLog(current => [...current, describeEvent(event.type, event.detail)].slice(-8))
    setBusy(true)
    try {
      const res = await fetch(API + '/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          message,
          event,
          history: snapshot.messages.slice(-12).map(item => ({ role: item.role, text: item.text, component: item.component })),
          screen: shown ? { component: shown.component, props: shown.props ?? {} } : null,
          enabled: allowedNow(),
          events: snapshot.eventLog.slice(-6),
        }),
      })
      const body = await res.json().catch(() => null)
      if (!res.ok) throw new Error(body?.message ?? 'The counter is not answering. Try again.')
      const clean = acceptPlan(body, allowedNow())
      setMode(body?.source === 'model' ? 'model' : 'rules')
      setTurns(count => count + 1)
      push([{ role: 'assistant', text: clean.say, component: clean.component === 'none' ? undefined : clean.component, props: clean.props, suggestions: clean.suggestions }])
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The counter is not answering. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const onEvent: EventFn = (type, detail) => { send('', { type, detail }) }
  const closeScreen = (id: number, component?: string) => {
    setMessages(current => current.map(item => (item.id === id ? { ...item, closed: true } : item)))
    setEventLog(current => [...current, describeEvent('screen_closed', { component: component ?? '' })].slice(-8))
  }
  const tryPrompt = (value: string) => { setView('counter'); send(value) }

  const NAV = [
    { key: 'counter' as const, label: 'Counter', Icon: MessageSquare },
    { key: 'bench' as const, label: 'Bench', Icon: Wrench },
    { key: 'how' as const, label: 'How', Icon: Info },
  ]
  const headings: Record<string, string> = { counter: 'Counter', bench: 'Bench', how: 'How it works' }

  return (
    <main className="a2-root">
      <div className="a2-shell">
        <nav className="a2-rail" aria-label="Sections">
          <span className="a2-logo"><WheelMark /></span>
          {NAV.map(item => (
            <button key={item.key} type="button" className="a2-nav" aria-current={view === item.key ? 'page' : undefined} onClick={() => setView(item.key)}>
              <item.Icon size={20} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <header className="a2-head">
          <div>
            <h1 className="a2-title">{headings[view]}</h1>
            <p className="a2-sub">Bengkel Rahayu, Yogyakarta. Open Monday to Saturday, 09:00 to 17:00.</p>
          </div>
          <div className="a2-head-right">
            {mode && <span className={'a2-mode ' + mode} role="status">{mode === 'model' ? 'Language model on' : 'Rules only'}</span>}
            <span className="a2-avatar" aria-hidden="true">BR</span>
          </div>
        </header>

        <section className="a2-main" aria-label={headings[view]}>
          {view === 'bench' && <BenchView />}
          {view === 'how' && <HowView onTry={tryPrompt} />}
          {view === 'counter' && (
            <>
              <div className="a2-chat" role="log" aria-live="polite">
                {messages.length === 0 && (
                  <div className="a2-hello">
                    <p className="a2-hero">What does your bike need?</p>
                    <p className="a2-muted">Talk to the counter like you would in the shop. I can chat about your bike, and when you need to do something I can put a small screen right here.</p>
                    <div className="a2-chips">
                      {STARTERS.map(item => <button key={item} type="button" className="a2-chip" onClick={() => send(item)}>{item}</button>)}
                    </div>
                  </div>
                )}
                {messages.map(item => {
                  if (item.role === 'user') return <p key={item.id} className="a2-msg-user">{item.text}</p>
                  const entry = item.component ? REGISTRY[item.component] : undefined
                  return (
                    <div key={item.id} className="a2-msg-bot">
                      <span className="a2-who">Counter</span>
                      {item.text && <p>{item.text}</p>}
                      {entry && !item.closed && <entry.Component props={item.props ?? {}} onEvent={onEvent} onClose={() => closeScreen(item.id, item.component)} />}
                      {entry && item.closed && <p className="a2-muted a2-small">Screen closed.</p>}
                      {(item.suggestions?.length ?? 0) > 0 && item.id === messages[messages.length - 1]?.id && (
                        <div className="a2-chips">
                          {item.suggestions?.map(tip => <button key={tip} type="button" className="a2-chip" onClick={() => send(tip)}>{tip}</button>)}
                        </div>
                      )}
                    </div>
                  )
                })}
                {busy && <p className="a2-wait">One moment...</p>}
                {error && <p role="alert" className="a2-err">{error}</p>}
                <div ref={bottom} />
              </div>
              <form className="a2-composer" onSubmit={e => { e.preventDefault(); const value = text; setText(''); send(value) }}>
                <input value={text} onChange={e => setText(e.target.value)} maxLength={500} aria-label="Tell the workshop what you need" placeholder="Ask about your bike, book a tune-up, check RR-2041..." />
                <button type="submit" className="a2-primary" disabled={busy || !text.trim()}><Send size={16} aria-hidden="true" />Send</button>
              </form>
            </>
          )}
        </section>

        <aside className="a2-aside" aria-label="Assistant controls">
          <section className="a2-card" aria-labelledby="a2-screens-title">
            <header className="a2-card-head">
              <div>
                <h2 id="a2-screens-title">Screens</h2>
                <p className="a2-muted a2-small">{activeCount} of 3 can be drawn</p>
              </div>
              <Switch on={allowAll} onChange={setAllowAll} label="Allow the assistant to draw screens" />
            </header>
            <ul className="a2-screens">
              {SCREENS.map(item => (
                <li key={item.key}>
                  <span className="a2-ico"><item.Icon size={18} aria-hidden="true" /></span>
                  <div>
                    <p className="a2-screen-name">{item.label}</p>
                    <p className="a2-muted a2-small">{item.hint}</p>
                  </div>
                  <Switch on={on[item.key] && allowAll} onChange={next => setOn(current => ({ ...current, [item.key]: next }))} label={'Allow ' + item.label} />
                </li>
              ))}
            </ul>
          </section>

          <section className="a2-card" aria-labelledby="a2-sees-title">
            <header className="a2-card-head">
              <h2 id="a2-sees-title">The assistant sees</h2>
            </header>
            <dl className="a2-sees">
              <div><dt>Screen open</dt><dd>{visible?.component ? SCREENS.find(item => item.key === visible.component)?.label : 'None'}</dd></div>
              <div><dt>Last action</dt><dd>{eventLog.length ? eventLog[eventLog.length - 1] : 'Nothing yet'}</dd></div>
              <div><dt>Turns</dt><dd>{turns}</dd></div>
              <div><dt>Replies from</dt><dd>{mode === 'model' ? 'Language model' : mode === 'rules' ? 'Built-in rules (no key)' : 'Not asked yet'}</dd></div>
            </dl>
          </section>

          <BenchCard />
        </aside>
      </div>
    </main>
  )
}
/* @arkzen:web:page:index:end */
