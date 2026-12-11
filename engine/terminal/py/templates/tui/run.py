"""Generated support code: starts the terminal program, or prints the data when there is no terminal."""
from __future__ import annotations

import sys

from ..data import Store, data_dir, label, show
from ..runtime import format_table
from .defs import datas, project, screens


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


def run_tui() -> int:
    """Opens the terminal UI. Textual is loaded here, so --help and --version stay quick."""
    stores = open_stores()
    if not (sys.stdout.isatty() and sys.stdin.isatty()):
        return print_plain(stores)
    from .app import TuiApp

    TuiApp(stores).run(mouse=False, inline=not project["altScreen"])
    return 0
