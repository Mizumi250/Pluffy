"""End-to-end test for the Lynx realtime poll route (GET /api/<slug>/sse-poll/<type>?after_id=N).
Runs the real generator, routes and database. Contract = Laravel's LynxSseBridgeController::poll().

    cd engine/backend/fastapi && python -m pytest tests/test_sse_poll.py -q
"""
import asyncio
import json
import os
import pathlib

import pytest

os.environ.setdefault("ARKZEN_DB_DRIVER", "sqlite")

from fastapi.testclient import TestClient          # noqa: E402

from pluff.engine.build import build_tatemono, remove_tatemono   # noqa: E402
from pluff.runtime.database import drop_database                  # noqa: E402
from pluff.runtime import sse_poll                                 # noqa: E402
from pluff.server import app                                      # noqa: E402

SLUG = "sse-poll-selftest"
POLL = f"/api/{SLUG}/sse-poll"
MESSAGES = f"/api/{SLUG}/messages"


@pytest.fixture(scope="module")
def client():
    payload = json.loads(pathlib.Path(__file__).with_name("broadcast-payload.json").read_text())
    payload["backend"], payload["backendVariant"] = "fastapi", "py"
    raw = json.dumps(payload).replace("broadcast-test", SLUG)
    status, body = asyncio.run(build_tatemono(json.loads(raw)))
    assert status == 200, body
    with TestClient(app, base_url="http://testserver") as c:
        yield c
    asyncio.run(remove_tatemono({"name": SLUG}))
    drop_database(SLUG)


def _token(client, name, email):
    res = client.post(f"/api/{SLUG}/auth/register", json={
        "name": name, "email": email, "password": "hunter2hunter2",
        "password_confirmation": "hunter2hunter2"})
    assert res.status_code in (200, 201), res.text
    return res.json()["token"]


def test_poll_contract(client):
    alice = _token(client, "Alice", "alice@example.test")
    bob = _token(client, "Bob", "bob@example.test")
    alice_auth = {"Authorization": f"Bearer {alice}", "Accept": "application/json"}
    bob_auth = {"Authorization": f"Bearer {bob}", "Accept": "application/json"}

    # unknown channel type -> 404, private/presence without a user -> 401
    assert client.get(f"{POLL}/nope").status_code == 404
    assert client.get(f"{POLL}/private").status_code == 401
    assert client.get(f"{POLL}/presence").status_code == 401
    assert client.get(f"{POLL}/presence?presence_id=alice-device", headers=alice_auth).status_code == 200
    assert client.get(f"{POLL}/presence", headers=alice_auth).status_code == 400

    # empty public poll
    empty = client.get(f"{POLL}/public").json()
    assert empty == {"messages": [], "last_id": 0}

    for content, channel in (("a", "public"), ("b", "private"), ("c", "public")):
        res = client.post(MESSAGES, json={"content": content, "channel_type": channel}, headers=alice_auth)
        assert res.status_code == 201, res.text
    bob_private = client.post(MESSAGES, json={"content": "bob-private", "channel_type": "private"}, headers=bob_auth)
    assert bob_private.status_code == 201, bob_private.text

    public = client.get(f"{POLL}/public").json()
    assert [m["data"]["content"] for m in public["messages"]] == ["a", "c"]
    assert public["messages"][0]["event"] == f"{SLUG}.message-sent-public"
    assert public["last_id"] == public["messages"][-1]["data"]["id"]

    # after_id skips what the client already has; junk after_id behaves like 0
    after = client.get(f"{POLL}/public?after_id={public['messages'][0]['data']['id']}").json()
    assert [m["data"]["content"] for m in after["messages"]] == ["c"]
    assert len(client.get(f"{POLL}/public?after_id=junk").json()["messages"]) == 2

    # private = exact match, needs the token
    private = client.get(f"{POLL}/private", headers=alice_auth).json()
    assert [m["data"]["content"] for m in private["messages"]] == ["b"]
    assert private["messages"][0]["event"] == f"{SLUG}.message-sent-private"
    bob_messages = client.get(f"{POLL}/private", headers=bob_auth).json()
    assert [m["data"]["content"] for m in bob_messages["messages"]] == ["bob-private"]

    # Presence is leased: a member shows up only after polling it, so Bob joins before Alice takes her snapshot.
    assert client.get(f"{POLL}/presence?presence_id=bob-device", headers=bob_auth).status_code == 200
    alice_presence = client.get(f"{POLL}/presence?presence_id=alice-device", headers=alice_auth).json()
    assert sorted(member["name"] for member in alice_presence["presence"]["hash"].values()) == ["Alice", "Bob"]
    bob_presence = client.get(f"{POLL}/presence?presence_id=bob-device", headers=bob_auth).json()
    assert sorted(member["name"] for member in bob_presence["presence"]["hash"].values()) == ["Alice", "Bob"]

    current_time = sse_poll.time.time
    sse_poll.time.time = lambda: current_time() + 31
    try:
        refreshed = client.get(f"{POLL}/presence?presence_id=alice-device", headers=alice_auth).json()
        assert [member["name"] for member in refreshed["presence"]["hash"].values()] == ["Alice"]
    finally:
        sse_poll.time.time = current_time
