"""Generated support code: starts the terminal program, or prints the data when there is no terminal."""
from __future__ import annotations

import json
import os
import sys
from typing import Any

from ..data import Store, data_dir, label, show
from ..runtime import format_table
from .defs import datas, game, keymaps, loop, project, screens, theme


def open_stores() -> dict[str, Store]:
    return {definition["name"]: Store(definition, data_dir(project["binary"], definition["location"])) for definition in datas.values()}


def print_plain(stores: dict[str, Store]) -> int:
    """With no terminal there is nothing to draw on, so print what the first screen would list."""
    printed = False
    for pane in screens[0]["panes"]:
        if not pane.get("data") or pane["widget"] not in ("table", "list"):
            continue
        definition = datas[pane["data"]]
        by_name = {f["name"]: f for f in definition["fields"]}
        fields = [by_name[c] for c in (pane.get("columns") or [f["name"] for f in definition["fields"]]) if c in by_name]
        rows = [{label(f): show(f, r.get(f["name"])) for f in fields} for r in stores[definition["name"]].find("")]
        sys.stdout.write(format_table(rows, [label(f) for f in fields]) or "(no records)\n")
        printed = True
    if not printed:
        sys.stderr.write(f"{project['binary']} needs a terminal to show its screens\n")
        return 1
    return 0


def _terminal_size() -> tuple[int, int]:
    try:
        size = os.get_terminal_size()
        return size.columns, size.lines
    except OSError:
        return 80, 24


def make_session(columns: int, rows: int) -> Any:
    """A game, sized to the loop block, or to the terminal less the border and the status line."""
    from .game_core import GameSession

    assert loop is not None and game is not None
    store = None
    if loop.get("saveFile"):
        file = data_dir(project["binary"], "xdg") / loop["saveFile"]

        def load() -> Any:
            return json.loads(file.read_text(encoding="utf-8")) if file.exists() else None

        def save(value: Any) -> None:
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_text(json.dumps(value), encoding="utf-8")

        store = {"load": load, "save": save}
    size = loop.get("size")
    return GameSession(loop, game, keymaps, size["width"] if size else columns - 2, size["height"] if size else rows - 4, project["unicode"] == "ascii", store)


def print_game() -> int:
    """With no terminal there is nothing to play on, so print the first picture."""
    columns, rows = _terminal_size()
    sys.stdout.write("\n".join(line.rstrip() for line in make_session(columns, rows).draw().lines()) + "\n")
    return 0


def run_game() -> int:
    from .game import GameApp

    columns, rows = _terminal_size()
    session = make_session(columns, rows)
    app = GameApp(session, loop, project, keymaps, theme)
    app.run(mouse=False, inline=not project["altScreen"])
    if app.failure is not None:
        raise app.failure
    return session.quit_code or 0


def run_tui() -> int:
    """Opens the terminal UI. Textual is loaded here, so --help and --version stay quick."""
    if loop is not None:
        return print_game() if not (sys.stdout.isatty() and sys.stdin.isatty()) else run_game()
    stores = open_stores()
    if not (sys.stdout.isatty() and sys.stdin.isatty()):
        return print_plain(stores)
    from .app import TuiApp

    TuiApp(stores).run(mouse=False, inline=not project["altScreen"])
    return 0
