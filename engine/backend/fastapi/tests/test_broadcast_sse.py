import asyncio

from pluff.engine.generate import generate
from pluff.runtime.http import response
from pluff.runtime.sse_poll import stream_broadcast_messages


def test_broadcast_api_generates_stream_and_poll_routes():
    payload = {
        "name": "broadcast-stream-test",
        "databases": [{
            "table": "messages",
            "columns": {
                "channel_type": {"type": "string"},
                "user_id": {"type": "integer"},
                "content": {"type": "string"},
            },
        }],
        "apis": [{
            "prefix": "/api/broadcast-stream-test",
            "model": "Message",
            "controller": "MessageController",
            "endpoints": {
                "messages": {"method": "POST", "route": "/messages", "type": "broadcast"},
            },
        }],
        "realtimes": {
            "message-sent": {"channel": "messages", "type": "public"},
        },
    }

    routes = generate(payload)["files"]["routes.py"]
    assert '"/api/broadcast-stream-test/sse/{channel_type}"' in routes
    assert '"/api/broadcast-stream-test/sse-poll/{channel_type}"' in routes


class _Row:
    id = 7

    def to_json(self):
        return {"id": self.id, "channel_type": "public", "content": "hello"}


class _Query:
    def where(self, *args):
        if callable(args[0]):
            args[0](self)
        return self

    def or_where(self, *args):
        return self

    def order_by(self, *_args):
        return self

    def limit(self, *_args):
        return self

    async def get(self):
        return [_Row()]


class _Model:
    fillable = ["channel_type", "user_id"]
    table = "messages"

    @classmethod
    def query(cls):
        return _Query()


class _Request:
    async def auth_user(self):
        return None

    def query(self, key, default=None):
        return default

    def header(self, _key):
        return None


def test_stream_sends_sse_id_and_event_envelope():
    async def run():
        result = await stream_broadcast_messages(
            _Request(), response, _Model, {"public": "broadcast.message"}, "public"
        )
        iterator = result.body_iterator.__aiter__()
        assert await iterator.__anext__() == b": connected\n\n"
        frame = await iterator.__anext__()
        assert frame == (
            b'id: 7\nevent: message\ndata: '
            b'{"event":"broadcast.message","data":{"id":7,"channel_type":"public","content":"hello"}}\n\n'
        )
        await iterator.aclose()

    asyncio.run(run())
