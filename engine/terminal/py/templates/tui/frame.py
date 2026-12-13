"""Generated support code: the grid of characters a game draws on."""
from __future__ import annotations

from typing import Any

# A cell style is a dict: {"color": "success", "bold": True}. A color is a theme role (success), a palette name,
# an ANSI name (red, bright-blue) or a hex value. The other keys are bold, dim, inverse and underline.
CellStyle = dict[str, Any]


class Frame:
    def __init__(self, width: int, height: int, ascii_only: bool = False) -> None:
        self.width = max(0, int(width))
        self.height = max(0, int(height))
        self.ascii = ascii_only  # whether box() draws with plain + - | characters
        self.cells: list[list[tuple[str, CellStyle | None]]] = []
        self.clear()

    def clear(self, char: str = " ", style: CellStyle | None = None) -> None:
        """Empties the grid, or fills it with one character."""
        self.cells = [[(char, style) for _ in range(self.width)] for _ in range(self.height)]

    def put(self, x: float, y: float, char: str, style: CellStyle | None = None) -> None:
        """Puts one character. Anything outside the grid is ignored."""
        ix, iy = int(x // 1), int(y // 1)
        if ix < 0 or iy < 0 or ix >= self.width or iy >= self.height or char == "":
            return
        self.cells[iy][ix] = (char[0], style)

    def text(self, x: float, y: float, text: str, style: CellStyle | None = None) -> None:
        """Writes text from a position to the right. What does not fit is cut off."""
        col = int(x // 1)
        for char in text:
            self.put(col, y, char, style)
            col += 1

    def center(self, y: float, text: str, style: CellStyle | None = None) -> None:
        """Writes text centered on a row."""
        self.text((self.width - len(text)) // 2, y, text, style)

    def fill(self, x: float, y: float, w: int, h: int, char: str = " ", style: CellStyle | None = None) -> None:
        for j in range(h):
            for i in range(w):
                self.put(x + i, y + j, char, style)

    def box(self, x: float, y: float, w: int, h: int, style: CellStyle | None = None) -> None:
        """A rectangle outline."""
        if w < 2 or h < 2:
            return
        tl, tr, bl, br, hz, vt = ("+", "+", "+", "+", "-", "|") if self.ascii else ("┌", "┐", "└", "┘", "─", "│")
        self.put(x, y, tl, style)
        self.put(x + w - 1, y, tr, style)
        self.put(x, y + h - 1, bl, style)
        self.put(x + w - 1, y + h - 1, br, style)
        for i in range(1, w - 1):
            self.put(x + i, y, hz, style)
            self.put(x + i, y + h - 1, hz, style)
        for j in range(1, h - 1):
            self.put(x, y + j, vt, style)
            self.put(x + w - 1, y + j, vt, style)

    def at(self, x: float, y: float) -> tuple[str, CellStyle | None] | None:
        """What is at a position, for tests and for games that read the screen back: (character, style) or None."""
        ix, iy = int(x // 1), int(y // 1)
        if 0 <= iy < self.height and 0 <= ix < self.width:
            return self.cells[iy][ix]
        return None

    def lines(self) -> list[str]:
        """The grid as plain text, one string per row."""
        return ["".join(char for char, _style in row) for row in self.cells]

    def runs(self) -> list[list[tuple[str, CellStyle | None]]]:
        """Each row as runs of cells that share a style, which is how it is drawn."""
        rows = []
        for row in self.cells:
            runs: list[list[Any]] = []
            for char, style in row:
                if runs and _same(runs[-1][1], style):
                    runs[-1][0] += char
                else:
                    runs.append([char, style])
            rows.append([(text, style) for text, style in runs])
        return rows

    def copy(self) -> "Frame":
        """A copy, so an overlay can be drawn without changing the game's own frame."""
        other = Frame(self.width, self.height, self.ascii)
        other.cells = [list(row) for row in self.cells]
        return other


def _same(a: CellStyle | None, b: CellStyle | None) -> bool:
    a, b = a or {}, b or {}
    return (a.get("color") or "") == (b.get("color") or "") and all(bool(a.get(k)) == bool(b.get(k)) for k in ("bold", "dim", "inverse", "underline"))
