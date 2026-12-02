"""Lynx realtime poll: public rows, owner-scoped private rows, and leased presence snapshots."""
from __future__ import annotations

import re
import threading
import time

__all__ = ["poll_broadcast_messages"]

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
    query = model.query()
    if channel_type == "public":
        query = query.where(lambda group: group.where("channel_type", "public").or_where("channel_type", None))
    else:
        query = query.where("channel_type", channel_type)
    if channel_type == "private":
        if "user_id" not in getattr(model, "fillable", []):
            return response.json({"message": "Private broadcast polling requires a user_id column."}, 501)
        query = query.where("user_id", user.id)
    rows = await query.where("id", ">", after_id).order_by("id").limit(50).get()

    data = [row.to_json() for row in rows]
    last_id = int(data[-1]["id"]) if data else after_id
    body = {
        "messages": [{"event": events.get(channel_type), "data": row} for row in data],
        "last_id": last_id,
    }
    if channel_type == "presence":
        presence_id = request.query("presence_id")
        if not isinstance(presence_id, str) or not re.fullmatch(r"[A-Za-z0-9._:-]{1,128}", presence_id):
            return response.json({"message": "A valid presence_id is required."}, 400)
        body["presence"] = _touch_presence_lease(
            getattr(model, "table", model.__name__), user, presence_id
        )
    return response.json(body)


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
