"""Generated support code: turns key presses into names and names into actions."""
from __future__ import annotations

import re
from typing import Any

BASE: dict[str, list[str]] = {
    "up": ["up"], "down": ["down"], "top": ["home"], "bottom": ["end"], "pageup": ["pageup"], "pagedown": ["pagedown"],
    "select": ["enter"], "next_pane": ["tab"], "prev_pane": ["shift+tab"], "cancel": ["esc"], "save": ["ctrl+s"],
    "quit": ["ctrl+c"], "help": ["?"],
}
VIM: dict[str, list[str]] = {"up": ["k"], "down": ["j"], "left": ["h"], "right": ["l"], "top": ["g"], "bottom": ["G"]}
_ALIASES = {"return": "enter", "escape": "esc", "pgup": "pageup", "pgdn": "pagedown", "del": "delete", " ": "space"}
_NAMED = {"enter": "enter", "escape": "esc", "tab": "tab", "shift+tab": "shift+tab", "backspace": "backspace", "delete": "delete",
          "pageup": "pageup", "pagedown": "pagedown", "home": "home", "end": "end", "space": "space"}


def normalize_key(spec: str) -> str:
    """Writes a key from the DSL the same way key_name does, so "Ctrl+C" and "ctrl+c" are one key."""
    if len(spec) == 1:
        return spec
    lower = re.sub(r"\s+", "", spec.lower())
    return "+".join(_ALIASES.get(part, part) for part in lower.split("+"))


def key_name(key: str, character: str | None) -> str:
    """Names a Textual key event: "q", "G", "enter", "esc", "tab", "shift+tab", "ctrl+c", "up", "pagedown", "space"..."""
    if key in _NAMED:
        return _NAMED[key]
    if key in ("up", "down", "left", "right") or re.fullmatch(r"(ctrl\+|shift\+|alt\+)+(up|down|left|right)", key):
        return key
    if key.startswith("ctrl+") or key.startswith("alt+"):
        return key
    if character is not None and character != "" and character.isprintable():
        return "space" if character == " " else character
    return key


def bindings(maps: list[dict[str, Any]], scopes: list[str]) -> dict[str, str]:
    """The keys of every action that applies to a screen, most specific keymap first."""
    by_key: dict[str, str] = {}

    def add(actions: dict[str, list[str]]) -> None:
        for action, keys in actions.items():
            for k in keys:
                by_key.setdefault(normalize_key(k), action)

    for scope in scopes:
        for m in maps:
            if m["scope"] == scope:
                add(m["actions"])
                if m.get("vim"):
                    add(VIM)
    add(BASE)
    return by_key


def key_for(binds: dict[str, str], action: str) -> str | None:
    """The first key bound to an action, for hints."""
    for k, a in binds.items():
        if a == action:
            return k
    return None
