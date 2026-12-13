"""Generated support code: shows a game session in the terminal, with a timer and the keyboard."""
from __future__ import annotations

import os
import time
from typing import Any

from rich.style import Style
from rich.text import Text
from textual import events
from textual.app import App, ComposeResult
from textual.widgets import Static

from .game_core import GameSession
from .keys import bindings, key_for, key_name
from .panes import fit
from .theme import ThemeOptions, border_kind, cell_style, color_enabled, resolve_role


def _depth(color_system: str | None) -> int:
    return {None: 1, "standard": 4, "256": 8, "truecolor": 24, "windows": 4}.get(color_system, 4)


class GameApp(App[None]):
    inherit_bindings = False
    BINDINGS: list[Any] = []
    ENABLE_COMMAND_PALETTE = False
    CSS = """
    #title { height: 1; }
    #field { height: auto; }
    #hint { height: 1; }
    #notice { width: 100%; height: 1fr; }
    Screen:inline { height: 100vh; max-height: 100vh; border: none; padding: 0; }
    """

    def __init__(self, session: GameSession, loop: dict[str, Any], project: dict[str, Any], keymaps: list[dict[str, Any]], theme: dict[str, Any]) -> None:
        super().__init__()
        self.session = session
        self.loop = loop
        self.project = project
        self.theme_def = theme
        self.binds = bindings(keymaps, [loop["name"], "global"])
        self.failure: BaseException | None = None
        self.options: ThemeOptions | None = None
        self._last = time.monotonic()

    def compose(self) -> ComposeResult:
        yield Static("", id="title")
        yield Static("", id="field")
        yield Static("", id="hint")
        yield Static("", id="notice")

    def on_mount(self) -> None:
        self.options = ThemeOptions(self.project["color"], os.environ, _depth(self.console.color_system))
        self.set_interval(max(0.001, 1 / self.loop["tickRate"]), self._tick)
        self.redraw()

    def on_resize(self, event: events.Resize) -> None:
        self.redraw()

    # ── time and keys ───────────────────────────────────────

    def _too_small(self) -> bool:
        return self.size.width < self.session.width + 2 or self.size.height < self.session.height + 4

    def _finish(self) -> None:
        self.exit()

    def _tick(self) -> None:
        now = time.monotonic()
        elapsed, self._last = now - self._last, now
        try:
            if not self._too_small():
                self.session.tick(self.session.step(elapsed))
        except Exception as error:  # noqa: BLE001 - whatever the game raised is reported once, after the terminal is restored
            self.failure = error
            self._finish()
            return
        if self.session.quit_code is not None:
            self._finish()
            return
        self.redraw()

    def on_key(self, event: events.Key) -> None:
        event.stop()
        event.prevent_default()
        name = key_name(event.key, event.character)
        if self._too_small():
            if name in ("ctrl+c", key_for(self.binds, "quit")):
                self.session.quit_code = 0
                self._finish()
            return
        self.session.press(name)
        if self.session.quit_code is not None:
            self._finish()
        else:
            self.redraw()

    # ── drawing ─────────────────────────────────────────────

    def redraw(self) -> None:
        if self.options is None:
            return
        W, H = self.size.width, self.size.height
        title, field, hint, notice = (self.query_one(f"#{n}", Static) for n in ("title", "field", "hint", "notice"))
        s = self.session
        if self._too_small():
            title.display = field.display = hint.display = False
            notice.display = True
            quit_key = key_for(self.binds, "quit") or "ctrl+c"
            notice.update(Text(f"Terminal too small: {s.width + 2}x{s.height + 4} needed, this is {W}x{H}. Enlarge it, or press {quit_key} to quit."))
            return
        notice.display = False
        title.display = field.display = hint.display = True
        left = " " * max(0, (W - s.width - 2) // 2)
        colors = color_enabled(self.options)
        primary = resolve_role(self.theme_def, "primary", self.options) if colors else Style(bold=True)
        title.update(Text(fit(left + (self.project.get("title") or self.project["name"]), W), style=primary, no_wrap=True))
        frame = s.draw()
        rows = []
        for runs in frame.runs():
            line = Text(no_wrap=True, overflow="crop")
            for text, style in runs:
                line.append(text, cell_style(self.theme_def, style, self.options))
            rows.append(line)
        body = Text("\n", no_wrap=True).join(rows)
        field.styles.width = s.width + 2
        field.styles.height = s.height + 2
        field.styles.margin = (0, 0, 0, len(left))
        border = resolve_role(self.theme_def, "border", self.options)
        field.styles.border = (border_kind(self.theme_def, self.project["unicode"]), str(border.color.name) if colors and border.color is not None else "white")
        field.update(body)
        keys = [f"{key_for(self.binds, a)} {t}" for a, t in (("pause", "pause"), ("quit", "quit")) if key_for(self.binds, a)]
        hint.update(Text(fit(left + "  ".join(keys), W), style=Style(dim=True), no_wrap=True))
