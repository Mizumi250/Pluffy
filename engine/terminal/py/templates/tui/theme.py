"""Generated support code: colors and borders from the theme block."""
from __future__ import annotations

import re
from typing import Any, Mapping

from rich.color import Color, ColorParseError
from rich.style import Style

DEFAULTS: dict[str, dict[str, Any]] = {
    "primary": {"color": "cyan", "bold": True},
    "secondary": {"color": "blue"},
    "muted": {"dim": True},
    "success": {"color": "green"},
    "warning": {"color": "yellow"},
    "error": {"color": "red"},
    "border": {"dim": True},
    "focus": {"color": "cyan"},
    "selection": {"inverse": True},
}
EMPTY_THEME: dict[str, Any] = {"palette": {}, "roles": {}, "border": "rounded", "fallback": {}}
ROLES = list(DEFAULTS)


class ThemeOptions:
    """color: "auto", "16", "256", "truecolor" or "none". depth: color depth of the output in bits (1, 4, 8 or 24)."""

    def __init__(self, color: str, env: Mapping[str, str], depth: int) -> None:
        self.color = color
        self.env = env
        self.depth = depth


def color_enabled(options: ThemeOptions) -> bool:
    if options.color == "none":
        return False
    if options.env.get("NO_COLOR"):
        return False
    return options.depth > 1


def _rich_color(name: str) -> str | None:
    """A palette name, ANSI name or hex value as a Rich color, or None when Rich does not know it."""
    bright = re.fullmatch(r"bright-(.+)", name)
    if bright:
        name = f"bright_{bright.group(1)}"
    elif name in ("grey", "gray"):
        name = "bright_black"
    elif re.fullmatch(r"\d{1,3}", name):
        name = f"color({name})"
    try:
        Color.parse(name)
    except ColorParseError:
        return None
    return name


def resolve_color(theme: dict[str, Any], name: str, options: ThemeOptions, also_try: str | None = None) -> str | None:
    if not color_enabled(options):
        return None
    use_fallback = options.color == "16" or (options.color == "auto" and options.depth < 24)
    fallback = theme["fallback"].get(name) or (theme["fallback"].get(also_try) if also_try else None)
    return _rich_color(fallback if use_fallback and fallback else theme["palette"].get(name, name))


def resolve_role(theme: dict[str, Any], role: str, options: ThemeOptions) -> Style:
    raw = theme["roles"].get(role)
    base = DEFAULTS[role] if raw is None else {"color": raw} if isinstance(raw, str) else raw
    color = None
    if base.get("color") is not None:
        color = resolve_color(theme, base["color"], options, role if isinstance(raw, str) or raw is None else None)
    inverse = bool(base.get("inverse")) or (not color_enabled(options) and role == "selection")
    return Style(color=color, bold=base.get("bold"), dim=base.get("dim"), underline=base.get("underline"), reverse=inverse or None)


def border_kind(theme: dict[str, Any], unicode: str) -> str:
    """The Textual border name for the theme's border."""
    if unicode == "ascii" or theme["border"] == "ascii":
        return "ascii"
    return {"rounded": "round", "single": "solid", "double": "double"}.get(theme["border"], "round")


def cell_style(theme: dict[str, Any], style: dict[str, Any] | None, options: ThemeOptions) -> Style:
    """The Rich style of one game cell. The color is a theme role, a palette name, an ANSI name or a hex value."""
    if not style:
        return Style()
    base = Style()
    color = None
    if style.get("color") is not None:
        if style["color"] in ROLES:
            base = resolve_role(theme, style["color"], options)
        else:
            color = resolve_color(theme, style["color"], options)
    return Style(
        color=color if color is not None else (base.color.name if base.color is not None else None),
        bold=style["bold"] if "bold" in style else base.bold,
        dim=style["dim"] if "dim" in style else base.dim,
        underline=style["underline"] if "underline" in style else base.underline,
        reverse=style["inverse"] if "inverse" in style else base.reverse,
    )
