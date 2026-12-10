"""Generated support code: writes project files from templates, using the answers to a prompt."""
from __future__ import annotations

import re
from pathlib import Path
from typing import Any, Callable

from .assets import read_asset
from .runtime import Ctx


def _text(value: Any) -> str:
    if value is None:
        return ""
    return ", ".join(str(v) for v in value) if isinstance(value, list) else str(value)


def render(template: str, variables: list[str], values: dict[str, Any]) -> str:
    """Replaces {{name}} for each listed variable. Anything else in the file is left alone."""
    out = template
    for name in variables:
        out = re.sub(r"\{\{\s*" + re.escape(name) + r"\s*\}\}", lambda _m, n=name: _text(values.get(n)), out)
    return out


def scaffold_handler(result_name: str, templates: list[dict[str, Any]]) -> Callable[[Ctx], None]:
    """Renders every template. It refuses to write outside the current folder and never overwrites without --force."""

    def handler(ctx: Ctx) -> None:
        answers = getattr(ctx, result_name, None)
        values = answers.as_dict() if answers is not None else {}
        root = Path.cwd().resolve()
        planned = []
        for template in templates:
            rel = render(template["target"], template["variables"], values)
            target = (root / rel).resolve()
            if target == root or root not in target.parents:
                raise ValueError(f'refusing to write "{rel}": it is outside the current folder')
            planned.append((template, target, target.relative_to(root).as_posix()))

        if not ctx.flags.get("force"):
            existing = [rel for _t, target, rel in planned if target.exists()]
            if existing:
                raise ValueError(f"already exists: {', '.join(existing)} (use --force to overwrite)")

        for template, target, rel in planned:
            data = read_asset(template["source"])
            target.parent.mkdir(parents=True, exist_ok=True)
            if b"\0" in data:
                target.write_bytes(data)
            else:
                target.write_text(render(data.decode("utf-8"), template["variables"], values), encoding="utf-8", newline="")
            ctx.out.line(f"created {rel}")

    return handler
