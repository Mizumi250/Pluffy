"""Generated support code: draws the panes of a screen as text."""
from __future__ import annotations

from typing import Any, Callable

from rich.style import Style
from rich.text import Text

from ..data import label, show


def fit(text: str, width: int) -> str:
    """A line cut or padded to exactly width characters."""
    if width <= 0:
        return ""
    if len(text) > width:
        return "…" if width == 1 else text[: width - 1] + "…"
    return text.ljust(width)


class Ui:
    """How panes are drawn: the style of each role and the character in front of the selected row."""

    def __init__(self, role_style: Callable[[str], Style], ascii_only: bool) -> None:
        self.role_style = role_style
        self.marker = "> " if ascii_only else "▸ "
        self.ascii = ascii_only

    def text(self, role: str) -> Style:
        return self.role_style(role)


def _join(lines: list[Text]) -> Text:
    return Text("\n").join(lines)


def _column_widths(fields: list[dict[str, Any]], records: list[dict[str, Any]], room: int) -> list[int]:
    widths = [
        (f.get("display") or {}).get("width")
        or min(30, max([len(label(f))] + [len(show(f, r.get(f["name"]))) for r in records]))
        for f in fields
    ]
    total = sum(widths) + (len(fields) - 1) * 2
    while total > room:
        widest = 0
        for i in range(1, len(widths)):
            if widths[i] > widths[widest]:
                widest = i
        if widths[widest] <= 4:
            break
        widths[widest] -= 1
        total -= 1
    return widths


def _window_start(count: int, cursor: int, rows: int) -> int:
    if count <= rows:
        return 0
    return max(0, min(cursor - rows // 2, count - rows))


def table_rows(ui: Ui, fields: list[dict[str, Any]], records: list[dict[str, Any]], cursor: int, width: int, height: int, active: bool) -> Text:
    room = max(1, width - 2)
    rows = max(0, height - 1)
    widths = _column_widths(fields, records, room)
    start = _window_start(len(records), cursor, rows)

    def line(cells: list[str]) -> str:
        return "  ".join(fit(c, widths[i]) for i, c in enumerate(cells))

    out = [Text(fit("  " + line([label(f) for f in fields]), width), style=ui.text("secondary") + Style(bold=True))]
    for i, record in enumerate(records[start:start + rows]):
        selected = start + i == cursor
        text = fit((ui.marker if selected else "  ") + line([show(f, record.get(f["name"])) for f in fields]), width)
        out.append(Text(text, style=ui.text("selection" if active else "muted") if selected else Style()))
    if not records:
        out.append(Text(fit("  nothing here yet", width), style=ui.text("muted")))
    return _join(out)


def list_rows(ui: Ui, fields: list[dict[str, Any]], records: list[dict[str, Any]], cursor: int, width: int, height: int, active: bool) -> Text:
    rows = max(0, height)
    start = _window_start(len(records), cursor, rows)
    out = []
    for i, record in enumerate(records[start:start + rows]):
        selected = start + i == cursor
        cells = [c for c in (show(f, record.get(f["name"])) for f in fields) if c]
        out.append(Text(fit((ui.marker if selected else "  ") + " · ".join(cells), width), style=ui.text("selection" if active else "muted") if selected else Style()))
    if not records:
        out.append(Text(fit("  nothing here yet", width), style=ui.text("muted")))
    return _join(out)


def form_body(ui: Ui, fields: list[dict[str, Any]], record: dict[str, Any] | None, edit: dict[str, Any] | None, width: int, height: int, hint: str) -> Text:
    label_width = min(16, max(len(label(f)) for f in fields))
    room = max(1, width - 2)
    out: list[Text] = []
    if edit is None:
        if record is not None:
            for f in fields:
                line = Text()
                line.append(fit(label(f), label_width) + "  ", style=ui.text("muted"))
                line.append(fit(show(f, record.get(f["name"])), max(0, room - label_width - 2)))
                out.append(line)
        else:
            out.append(Text(fit("no record selected", room), style=ui.text("muted")))
        out.append(Text(fit(hint, room), style=ui.text("muted")))
        return _join(out)
    out.append(Text(fit("New record" if edit["isNew"] else "Edit record", room), style=ui.text("primary")))
    for i, f in enumerate(edit["fields"]):
        on = i == edit["active"]
        raw = edit["values"].get(f["name"], "")
        if f["type"] == "choice":
            shown = f"‹ {raw or '-'} ›"
        elif f["type"] == "bool":
            shown = "[x] yes" if raw == "yes" else "[ ] no"
        else:
            shown = raw + ("▏" if on else "")
        line = Text()
        line.append(("▸ " if on else "  ") + fit(label(f) + ("*" if f.get("required") else ""), label_width) + "  ", style=ui.text("primary" if on else "muted"))
        line.append(fit(shown, max(0, room - label_width - 4)), style=Style(bold=True) if on else Style())
        out.append(line)
    for error in edit["errors"][: max(1, height - len(edit["fields"]) - 4)]:
        out.append(Text(fit("! " + error, room), style=ui.text("error")))
    out.append(Text(fit(hint, room), style=ui.text("muted")))
    return _join(out)


def text_body(ui: Ui, value: str, width: int, height: int) -> Text:
    room = max(1, width - 2)
    lines: list[str] = []
    for paragraph in (value or "(empty)").split("\n"):
        rest = paragraph
        while True:
            lines.append(rest[:room])
            rest = rest[room:]
            if not rest:
                break
    style = Style() if value else ui.text("muted")
    return _join([Text(line, style=style) for line in lines[: max(0, height)]])
