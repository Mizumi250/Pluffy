"""Generated support code: the terminal program. It is driven entirely by the definitions in defs.py."""
from __future__ import annotations

import os
import re
from typing import Any

from rich.style import Style
from rich.text import Text
from textual import events
from textual.app import App, ComposeResult
from textual.containers import Container
from textual.widgets import Static

from ..data import Store, blank, label, parse_input, show
from .defs import datas, keymaps, project, screens, theme
from .keys import bindings, key_for, key_name
from .panes import Ui, fit, form_body, list_rows, table_rows, text_body
from .theme import ThemeOptions, border_kind, color_enabled, resolve_role

Record = dict[str, Any]


def _is_data_pane(pane: dict[str, Any]) -> bool:
    return pane["widget"] in ("table", "list") and bool(pane.get("data"))


def sort_spec(definition: dict[str, Any], index: int) -> str | None:
    if index == 0:
        return None
    names = [f["name"] for f in definition["fields"] if f.get("sortable")]
    name = names[((index - 1) // 2) % max(1, len(names))]
    return name if index % 2 == 1 else f"-{name}"


def sort_count(definition: dict[str, Any]) -> int:
    return len([f for f in definition["fields"] if f.get("sortable")]) * 2 + 1


def fields_of(definition: dict[str, Any], columns: list[str] | None) -> list[dict[str, Any]]:
    if not columns:
        return definition["fields"]
    by_name = {f["name"]: f for f in definition["fields"]}
    return [by_name[c] for c in columns if c in by_name]


def make_edit(definition: dict[str, Any], record: Record | None) -> dict[str, Any]:
    source = record if record is not None else blank(definition)
    values = {}
    for f in definition["fields"]:
        values[f["name"]] = ("yes" if source.get(f["name"]) else "no") if f["type"] == "bool" else show(f, source.get(f["name"]))
    return {"fields": definition["fields"], "values": values, "active": 0, "errors": [], "isNew": record is None}


def _depth(color_system: str | None) -> int:
    return {None: 1, "standard": 4, "256": 8, "truecolor": 24, "windows": 4}.get(color_system, 4)


class TuiApp(App[None]):
    """One program, many screens. Everything that changes lives in a few plain values and is drawn again after each key."""

    inherit_bindings = False
    BINDINGS: list[Any] = []
    ENABLE_COMMAND_PALETTE = False
    CSS = """
    #title { height: 1; }
    #description { height: 1; }
    #main { height: 1fr; }
    #status { height: 1; }
    #overlay { width: 100%; height: 1fr; }
    .screen-box { width: 100%; height: 100%; }
    .pane { overflow: hidden hidden; }
    Screen:inline { height: 100vh; max-height: 100vh; border: none; padding: 0; }
    """

    def __init__(self, stores: dict[str, Store]) -> None:
        super().__init__()
        self.stores = stores
        self.screen_index = 0
        self.focus_pane = 0
        self.mode: dict[str, Any] = {"kind": "browse"}
        self.views: dict[str, dict[str, Any]] = {}
        self.message: tuple[str, str] | None = None
        self.ui: Ui | None = None
        self.options: ThemeOptions | None = None
        self._drawn: tuple[Any, ...] | None = None

    # ── layout ─────────────────────────────────────────────

    def compose(self) -> ComposeResult:
        yield Static("", id="title")
        yield Static("", id="description")
        with Container(id="main"):
            for si, screen in enumerate(screens):
                with Container(id=f"screen-{si}", classes="screen-box"):
                    for pi, _pane in enumerate(screen["panes"]):
                        yield Static("", id=f"pane-{si}-{pi}", classes="pane")
        yield Static("", id="overlay")
        yield Static("", id="status")

    def on_mount(self) -> None:
        self.options = ThemeOptions(project["color"], os.environ, _depth(self.console.color_system))
        self.ui = Ui(lambda role: resolve_role(theme, role, self.options), project["unicode"] == "ascii")
        for si, screen in enumerate(screens):
            box = self.query_one(f"#screen-{si}", Container)
            horizontal = screen["layout"] in ("columns", "split")
            box.styles.layout = "horizontal" if horizontal else "vertical"
            weights = screen.get("size") if screen.get("size") and len(screen["size"]) == len(screen["panes"]) else [1] * len(screen["panes"])
            for pi, pane in enumerate(screen["panes"]):
                widget = self.query_one(f"#pane-{si}-{pi}", Static)
                if screen["layout"] == "stack":
                    widget.styles.width, widget.styles.height = "100%", "100%"
                elif horizontal:
                    widget.styles.width, widget.styles.height = f"{weights[pi]}fr", "100%"
                else:
                    widget.styles.width, widget.styles.height = "100%", f"{weights[pi]}fr"
                if pane.get("refresh") and pane.get("data"):
                    self.set_interval(float(pane["refresh"]), lambda s=si, name=pane["data"]: self._reload(s, name))
        self.redraw()

    def on_resize(self, event: events.Resize) -> None:
        self.redraw()

    def _reload(self, screen_index: int, data_name: str) -> None:
        if screen_index == self.screen_index:
            self.stores[data_name].load()
            self.redraw()

    # ── state helpers ──────────────────────────────────────

    def derive(self) -> dict[str, Any]:
        screen = screens[self.screen_index]
        panes = screen["panes"]
        order = sorted(range(len(panes)), key=lambda i: panes[i]["focus"] if panes[i].get("focus") is not None else 1000 + i)
        if 0 <= self.focus_pane < len(panes) and _is_data_pane(panes[self.focus_pane]):
            target = self.focus_pane
        else:
            target = next((i for i, p in enumerate(panes) if _is_data_pane(p)), -1)
        scopes = [s for s in (panes[self.focus_pane].get("keymap") if self.focus_pane < len(panes) else None, screen["name"], "global") if s]
        return {"screen": screen, "panes": panes, "order": order, "target": target, "binds": bindings(keymaps, scopes)}

    def view_of(self, pane: int) -> dict[str, Any]:
        return self.views.setdefault(f"{self.screen_index}:{pane}", {"cursor": 0, "filter": "", "sort": 0})

    def records_of(self, pane: int) -> list[Record]:
        p = screens[self.screen_index]["panes"][pane]
        if not p.get("data"):
            return []
        v = self.view_of(pane)
        return self.stores[p["data"]].find(v["filter"], sort_spec(datas[p["data"]], v["sort"]))

    def say(self, text: str, kind: str = "ok") -> None:
        self.message = (text, kind)

    # ── actions ────────────────────────────────────────────

    def move(self, delta: int | str) -> None:
        target = self.derive()["target"]
        if target < 0:
            return
        n = len(self.records_of(target))
        cur = self.view_of(target)["cursor"]
        nxt = 0 if delta == "top" else n - 1 if delta == "bottom" else cur + int(delta)
        self.view_of(target)["cursor"] = max(0, min(n - 1, nxt))

    def open_form(self, record: Record | None) -> None:
        d = self.derive()
        target = d["target"]
        if target < 0:
            return
        data_name = d["panes"][target]["data"]
        form_pane = next((i for i, p in enumerate(d["panes"]) if p["widget"] == "form" and p.get("data") == data_name), -1)
        if form_pane < 0:
            self.say(f"this screen has no form for {data_name}", "error")
            return
        key = "id" if datas[data_name]["id"] == "auto" else datas[data_name]["id"]
        self.mode = {"kind": "form", "formPane": form_pane, "dataPane": target, "recordId": record[key] if record else None, "edit": make_edit(datas[data_name], record)}
        self.focus_pane = form_pane

    def act(self, action: str) -> None:
        d = self.derive()
        panes, order, target = d["panes"], d["order"], d["target"]
        current = None
        if target >= 0:
            records = self.records_of(target)
            cursor = self.view_of(target)["cursor"]
            current = records[cursor] if 0 <= cursor < len(records) else None
        height = self.size.height
        if action == "quit":
            self.exit()
        elif action == "help":
            self.mode = {"kind": "help"}
        elif action == "up":
            self.move(-1)
        elif action == "down":
            self.move(1)
        elif action == "pageup":
            self.move(-max(1, height - 8))
        elif action == "pagedown":
            self.move(max(1, height - 8))
        elif action == "top":
            self.move("top")
        elif action == "bottom":
            self.move("bottom")
        elif action == "next_pane":
            self.focus_pane = order[(order.index(self.focus_pane) + 1) % len(order)]
        elif action == "prev_pane":
            self.focus_pane = order[(order.index(self.focus_pane) - 1) % len(order)]
        elif action == "next_screen":
            self.screen_index, self.focus_pane = (self.screen_index + 1) % len(screens), 0
        elif action == "prev_screen":
            self.screen_index, self.focus_pane = (self.screen_index - 1) % len(screens), 0
        elif action == "new":
            self.open_form(None)
        elif action in ("select", "edit"):
            if current is None:
                self.say("nothing is selected", "error")
            else:
                self.open_form(current)
        elif action == "delete":
            if current is None:
                self.say("nothing is selected", "error")
            else:
                self.mode = {"kind": "confirm", "pane": target, "record": current}
        elif action == "search":
            if target >= 0:
                self.mode = {"kind": "search", "pane": target}
        elif action == "sort":
            if target < 0:
                return
            definition = datas[panes[target]["data"]]
            v = self.view_of(target)
            v["sort"], v["cursor"] = (v["sort"] + 1) % sort_count(definition), 0
            spec = sort_spec(definition, v["sort"])
            self.say(f"sorted by {spec.lstrip('-')} {'descending' if spec.startswith('-') else 'ascending'}" if spec else "sorted the default way")

    def save(self, mode: dict[str, Any]) -> None:
        d = self.derive()
        definition = datas[d["panes"][mode["dataPane"]]["data"]]
        store = self.stores[definition["name"]]
        record: Record = {}
        errors: list[str] = []
        for f in definition["fields"]:
            value, error = parse_input(f, mode["edit"]["values"].get(f["name"], ""))
            if error:
                errors.append(error)
            elif value is not None:
                record[f["name"]] = value
        if errors:
            result_problems, result_record = errors, None
        else:
            result = store.add(record) if mode["recordId"] is None else store.update(mode["recordId"], record)
            result_problems, result_record = result.problems, result.record
        if result_problems:
            mode["edit"]["errors"] = result_problems
            return
        key = "id" if definition["id"] == "auto" else definition["id"]
        v = self.view_of(mode["dataPane"])
        found = store.find(v["filter"], sort_spec(definition, v["sort"]))
        index = next((i for i, r in enumerate(found) if r.get(key) == result_record.get(key)), 0)
        v["cursor"] = max(0, index)
        self.mode = {"kind": "browse"}
        self.focus_pane = mode["dataPane"]
        self.say("added" if mode["recordId"] is None else "saved")

    # ── keys ───────────────────────────────────────────────

    def _too_small(self) -> bool:
        m = project.get("minSize")
        return bool(m) and (self.size.width < m["width"] or self.size.height < m["height"])

    def on_key(self, event: events.Key) -> None:
        event.stop()
        event.prevent_default()
        name = key_name(event.key, event.character)
        text = event.character if event.is_printable and event.character and not event.key.startswith(("ctrl+", "alt+")) else ""
        if self._too_small():
            if name == "ctrl+c":
                self.exit()
            return
        self.handle(name, text or "")
        self.redraw()

    def handle(self, name: str, text: str) -> None:
        mode = self.mode
        d = self.derive()
        panes, binds = d["panes"], d["binds"]
        self.message = None

        if mode["kind"] == "help":
            self.mode = {"kind": "browse"}
            return

        if mode["kind"] == "confirm":
            if name == "y":
                definition = datas[panes[mode["pane"]]["data"]]
                self.stores[definition["name"]].remove(mode["record"].get("id" if definition["id"] == "auto" else definition["id"]))
                v = self.view_of(mode["pane"])
                v["cursor"] = max(0, min(v["cursor"], len(self.records_of(mode["pane"])) - 1))
                self.say("deleted")
            self.mode = {"kind": "browse"}
            return

        if mode["kind"] == "search":
            v = self.view_of(mode["pane"])
            if name == "enter":
                self.mode = {"kind": "browse"}
            elif name == "esc":
                v["filter"], v["cursor"] = "", 0
                self.mode = {"kind": "browse"}
            elif name == "backspace":
                v["filter"], v["cursor"] = v["filter"][:-1], 0
            elif text:
                v["filter"], v["cursor"] = v["filter"] + text, 0
            return

        if mode["kind"] == "form":
            edit = mode["edit"]
            f = edit["fields"][edit["active"]]
            values = edit["values"]

            def set_value(v: str) -> None:
                values[f["name"]] = v
                edit["errors"] = []

            def go(delta: int) -> None:
                edit["active"] = (edit["active"] + delta) % len(edit["fields"])

            if name == "esc":
                self.mode = {"kind": "browse"}
                self.focus_pane = mode["dataPane"]
            elif name == "ctrl+s":
                self.save(mode)
            elif name in ("tab", "down"):
                go(1)
            elif name in ("shift+tab", "up"):
                go(-1)
            elif name == "enter":
                if edit["active"] == len(edit["fields"]) - 1:
                    self.save(mode)
                else:
                    go(1)
            elif f["type"] == "bool":
                if name in ("space", "left", "right"):
                    set_value("no" if values.get(f["name"]) == "yes" else "yes")
                elif name == "y":
                    set_value("yes")
                elif name == "n":
                    set_value("no")
            elif f["type"] == "choice":
                choices = f.get("choices") or []
                at = choices.index(values.get(f["name"])) if values.get(f["name"]) in choices else -1
                if choices and name in ("space", "right"):
                    set_value(choices[(at + 1) % len(choices)])
                elif choices and name == "left":
                    set_value(choices[(at - 1) % len(choices)])
            elif name == "backspace":
                set_value(values.get(f["name"], "")[:-1])
            elif name == "ctrl+u":
                set_value("")
            elif text:
                set_value(values.get(f["name"], "") + re.sub(r"[\x00-\x1f]", "", text))
            return

        action = binds.get(name)
        if action:
            self.act(action)

    # ── drawing ────────────────────────────────────────────

    def _pane_text(self, si: int, pi: int, size: tuple[int, int]) -> tuple[str, Text, bool]:
        d = self.derive()
        screen, panes = d["screen"], d["panes"]
        pane = panes[pi]
        focused = self.focus_pane == pi
        assert self.ui is not None
        width, height = size
        definition = datas[pane["data"]] if pane.get("data") else None
        if pane["widget"] == "status":
            line = f"{len(self.stores[definition['name']].all())} {definition['name']}" if definition else screen["title"]
            return "status", text_body(self.ui, line, width, height), focused
        if definition is None:
            return "", Text(""), focused
        if _is_data_pane(pane):
            records = self.records_of(pi)
            v = self.view_of(pi)
            spec = sort_spec(definition, v["sort"])
            title = f"{definition['name']} ({len(records)})"
            if v["filter"]:
                title += f" · filter \"{v['filter']}\""
            if spec:
                title += f" · {spec.lstrip('-')} {'↓' if spec.startswith('-') else '↑'}"
            rows = table_rows if pane["widget"] == "table" else list_rows
            cursor = min(v["cursor"], max(0, len(records) - 1))
            return title, rows(self.ui, fields_of(definition, pane.get("columns")), records, cursor, width, height, focused), focused
        source = next((i for i, q in enumerate(panes) if _is_data_pane(q) and q.get("data") == pane.get("data")), -1)
        selected = None
        if source >= 0:
            recs = self.records_of(source)
            if recs:
                selected = recs[min(self.view_of(source)["cursor"], len(recs) - 1)]
        if pane["widget"] == "form":
            editing = self.mode["edit"] if self.mode["kind"] == "form" and self.mode["formPane"] == pi else None
            binds = d["binds"]
            hint_parts = [f"{key_for(binds, a)} {t}" for a, t in (("new", "new"), ("edit", "edit")) if key_for(binds, a)]
            hint = "tab next · enter next/save · ctrl+s save · esc cancel" if editing else " · ".join(hint_parts)
            title = f"{definition['name']} · {'new' if editing['isNew'] else 'edit'}" if editing else f"{definition['name']} · details"
            return title, form_body(self.ui, definition["fields"], selected, editing, width, height, hint), focused
        field = next((f for f in definition["fields"] if f["name"] == pane.get("bind")), None)
        value = show(field, selected.get(field["name"])) if selected is not None and field else ""
        return pane.get("bind") or definition["name"], text_body(self.ui, value, width, height), focused

    def _status_line(self, W: int) -> Text:
        assert self.ui is not None
        d = self.derive()
        binds = d["binds"]
        mode = self.mode
        if mode["kind"] == "search":
            return Text(fit(f"/ {self.view_of(mode['pane'])['filter']}▏  (enter keeps the filter, esc clears it)", W))
        if mode["kind"] == "confirm":
            name = datas[d["panes"][mode["pane"]]["data"]]["name"]
            return Text(fit(f"Delete this {name} record? y to confirm, any other key cancels", W), style=self.ui.text("warning"))
        if self.message:
            return Text(fit(self.message[0], W), style=self.ui.text("error" if self.message[1] == "error" else "success"))
        if mode["kind"] == "form":
            return Text(fit("editing · tab next field · ctrl+s save · esc cancel", W), style=self.ui.text("muted"))
        hints = [f"{key_for(binds, a)} {t}" for a, t in (("new", "new"), ("edit", "edit"), ("delete", "delete"), ("search", "search"), ("sort", "sort"), ("help", "help"), ("quit", "quit")) if key_for(binds, a)]
        footer = screens[self.screen_index].get("footerHint")
        return Text(fit(footer or "  ".join(hints), W), style=self.ui.text("muted"))

    def _help_text(self, W: int, room: int) -> Text:
        assert self.ui is not None
        grouped: dict[str, list[str]] = {}
        for k, a in self.derive()["binds"].items():
            grouped.setdefault(a, []).append(k)
        entries = [f"{a.ljust(11)} {' '.join(ks)}" for a, ks in grouped.items()]
        room = max(1, room - 4)
        cols = max(1, min(-(-len(entries) // room), (W - 2) // 22 or 1))
        per = -(-len(entries) // cols)
        col_width = (W - 2) // cols
        lines = [Text(fit("Keys", W - 2), style=self.ui.text("primary"))]
        for row in range(min(per, room)):
            cells = [fit(entries[c * per + row], col_width) if c * per + row < len(entries) else " " * col_width for c in range(cols)]
            lines.append(Text("".join(cells)))
        lines.append(Text(fit("press any key to go back", W - 2), style=self.ui.text("muted")))
        return Text("\n").join(lines)

    def redraw(self) -> None:
        if self.ui is None or self.options is None:
            return
        W, H = self.size.width, self.size.height
        title = self.query_one("#title", Static)
        main = self.query_one("#main", Container)
        overlay = self.query_one("#overlay", Static)
        status = self.query_one("#status", Static)
        description = self.query_one("#description", Static)
        if self._too_small():
            description.display = False
            m = project["minSize"]
            title.display = main.display = status.display = False
            overlay.display = True
            overlay.update(Text(f"Terminal too small: {m['width']}x{m['height']} needed, this is {W}x{H}. Enlarge it, or press ctrl+c to quit."))
            return
        screen = screens[self.screen_index]
        title.display = status.display = True
        description.display = bool(screen.get("description"))
        if screen.get("description"):
            description.update(Text(fit(screen["description"], W), style=self.ui.text("muted")))
        title.update(Text(fit(f"{screen['title']}  ({self.screen_index + 1}/{len(screens)})" if len(screens) > 1 else screen["title"], W), style=self.ui.text("primary")))
        status.update(self._status_line(W))
        if self.mode["kind"] == "help":
            main.display = False
            overlay.display = True
            overlay.update(self._help_text(W, max(3, H - 2)))
            return
        overlay.display = False
        main.display = True
        sizes = []
        for si, scr in enumerate(screens):
            box = self.query_one(f"#screen-{si}", Container)
            box.display = si == self.screen_index
            if si != self.screen_index:
                continue
            for pi, pane in enumerate(scr["panes"]):
                widget = self.query_one(f"#pane-{si}-{pi}", Static)
                widget.display = scr["layout"] != "stack" or pi == self.focus_pane
                focused = self.focus_pane == pi
                widget.styles.border = (border_kind(theme, project["unicode"]), self._border_color(focused))
                content = widget.content_size
                size = (max(1, content.width), max(0, content.height))
                sizes.append((pi, size))
                ptitle, body, _ = self._pane_text(si, pi, size)
                widget.border_title = ptitle
                widget.styles.border_title_color = self._title_color(focused)
                widget.styles.border_title_style = "bold" if focused else "none"
                body.no_wrap = True
                body.overflow = "crop"
                widget.update(body)
        drawn = tuple(sizes)
        self._drawn = drawn
        self.call_after_refresh(self._settle, drawn)

    def _settle(self, drawn: tuple[Any, ...]) -> None:
        """Layout finishes after the first draw: draw again once if the room the panes have is not the room they were drawn for."""
        if drawn != self._drawn or self.mode["kind"] == "help" or self._too_small():
            return
        now = []
        for pi, _pane in enumerate(screens[self.screen_index]["panes"]):
            content = self.query_one(f"#pane-{self.screen_index}-{pi}", Static).content_size
            now.append((pi, (max(1, content.width), max(0, content.height))))
        if tuple(now) != drawn and any(size[0] > 1 for _p, size in now):
            self.redraw()

    def _border_color(self, focused: bool) -> str:
        assert self.options is not None and self.ui is not None
        style = resolve_role(theme, "focus" if focused else "border", self.options)
        return str(style.color.name) if style.color is not None and color_enabled(self.options) else "white"

    def _title_color(self, focused: bool) -> str:
        assert self.options is not None and self.ui is not None
        style = resolve_role(theme, "primary" if focused else "muted", self.options)
        return str(style.color.name) if style.color is not None and color_enabled(self.options) else "white"
