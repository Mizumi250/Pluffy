# ARKZEN GENERATED CONTROLLERS: a2ui-lab
from pluff.runtime import *
from .models import Service, RepairTicket, Booking, UnmetRequest
import json
import time
from urllib.parse import quote
from .mails import mail_classes
from .notifications import notification_classes
from .realtime import MessageSentEvents


class ServiceController:
    @staticmethod
    async def index(request, response):
        query = Service.query()
        return response.json(await query.order_by('created_at', 'desc').paginate(request.input('per_page', 50), request.input('page', 1), request.url()))


class RepairTicketController:
    @staticmethod
    async def index(request, response):
        query = RepairTicket.query()
        if request.filled("code"):
            query.where("code", request.input("code"))
        return response.json(await query.order_by('created_at', 'desc').paginate(request.input('per_page', 5), request.input('page', 1), request.url()))


class BookingController:
    @staticmethod
    async def store(request, response):
        validated = await request.validate({'name': 'required|string|max:80', 'service': 'required|string|max:80', 'day': 'required|string|max:10', 'slot': 'required|string|max:5'})
        booking = await Booking.create(validated)
        return response.json(booking, 201)


class AssistantController:
    @staticmethod
    async def chat(request, response):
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


