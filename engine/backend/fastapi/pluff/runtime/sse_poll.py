"""Lynx realtime poll: public rows, owner-scoped private rows, and leased presence snapshots."""
from __future__ import annotations

import asyncio
import re
import threading
import time

from starlette.responses import StreamingResponse

from .http import dumps

__all__ = ["poll_broadcast_messages", "stream_broadcast_messages"]

_CHANNEL_TYPES = ("public", "private", "presence")
_PRESENCE_LEASE_SECONDS = 30
_presence_leases: dict[str, dict] = {}
_presence_lock = threading.Lock()


def _after_id(raw) -> int:
    try:
        return max(int(raw or 0), 0)
    except (TypeError, ValueError):
        return 0                                   # PHP (int) cast: junk becomes 0


async def poll_broadcast_messages(request, response, model, events: dict, channel_type: str):
    if channel_type not in _CHANNEL_TYPES:
        return response.json({"message": "Not Found"}, 404)
    user = None if channel_type == "public" else await request.auth_user()
    if channel_type != "public" and not user:
        return response.json({"message": "Unauthenticated."}, 401)

    after_id = _after_id(request.query("after_id", 0))
    body, status = await _load_broadcast_batch(request, model, events, channel_type, after_id, user)
    if status:
        return response.json(body, status)
    if channel_type == "presence":
        presence_id = request.query("presence_id")
        if not isinstance(presence_id, str) or not re.fullmatch(r"[A-Za-z0-9._:-]{1,128}", presence_id):
            return response.json({"message": "A valid presence_id is required."}, 400)
        body["presence"] = _touch_presence_lease(
            getattr(model, "table", model.__name__), user, presence_id
        )
    return response.json(body)


async def _load_broadcast_batch(request, model, events, channel_type, after_id, user):
    query = model.query()
    if channel_type == "public":
        query = query.where(lambda group: group.where("channel_type", "public").or_where("channel_type", None))
    else:
        query = query.where("channel_type", channel_type)
    if channel_type == "private":
        if "user_id" not in getattr(model, "fillable", []):
            return {"message": "Private broadcast polling requires a user_id column."}, 501
        query = query.where("user_id", user.id)
    rows = await query.where("id", ">", after_id).order_by("id").limit(50).get()
    data = [row.to_json() for row in rows]
    return {
        "messages": [{"event": events.get(channel_type), "data": row} for row in data],
        "last_id": int(data[-1]["id"]) if data else after_id,
    }, 0


async def stream_broadcast_messages(request, response, model, events: dict, channel_type: str):
    if channel_type not in _CHANNEL_TYPES:
        return response.json({"message": "Not Found"}, 404)
    user = None if channel_type == "public" else await request.auth_user()
    if channel_type != "public" and not user:
        return response.json({"message": "Unauthenticated."}, 401)
    if channel_type == "private" and "user_id" not in getattr(model, "fillable", []):
        return response.json({"message": "Private broadcast polling requires a user_id column."}, 501)

    last_event_id = request.header("last-event-id")
    cursor = _after_id(last_event_id if last_event_id is not None else request.query("after_id", 0))

    async def stream():
        nonlocal cursor
        started = time.monotonic()
        last_heartbeat = started
        yield b": connected\n\n"
        while time.monotonic() - started < 55:
            batch, status = await _load_broadcast_batch(request, model, events, channel_type, cursor, user)
            if status:
                return
            for item in batch["messages"]:
                row_id = int(item["data"]["id"])
                cursor = row_id
                payload = dumps(item)
                yield f"id: {row_id}\nevent: message\ndata: {payload}\n\n".encode("utf-8")
            now = time.monotonic()
            if now - last_heartbeat >= 15:
                yield b": keep-alive\n\n"
                last_heartbeat = now
            await asyncio.sleep(1)

    return StreamingResponse(
        stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


def _touch_presence_lease(scope: str, user, presence_id: str, now: float | None = None) -> dict:
    current_time = time.time() if now is None else now
    user_id = str(user.id)
    name = getattr(user, "name", None) or getattr(user, "email", None) or user_id
    lease_key = f"{scope}:{user_id}:{presence_id}"
    with _presence_lock:
        stale = [
            key for key, lease in _presence_leases.items()
            if lease["last_seen"] <= current_time - _PRESENCE_LEASE_SECONDS
        ]
        for key in stale:
            del _presence_leases[key]
        _presence_leases[lease_key] = {
            "user_id": user_id,
            "name": name,
            "last_seen": current_time,
        }

        hash_ = {
            lease["user_id"]: {"name": lease["name"]}
            for key, lease in _presence_leases.items()
            if key.startswith(f"{scope}:")
        }
    ids = list(hash_)
    return {"count": len(ids), "ids": ids, "hash": hash_}
