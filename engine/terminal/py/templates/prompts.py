"""Generated support code for interactive questions. It depends on click and the standard library only."""
from __future__ import annotations

import os
import re
import select
import sys
from typing import Any, Callable

import click

from .runtime import Bag, Ctx

Step = dict[str, Any]
PromptDef = dict[str, Any]


# ── checking values ──────────────────────────────────────

def _empty(value: Any) -> bool:
    return value is None or value == "" or (isinstance(value, (list, tuple)) and len(value) == 0)


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def check_value(step: Step, value: Any) -> str | None:
    """Returns None when the value is acceptable, or the reason it is not."""
    if _empty(value):
        return f'"{step["id"]}" is required' if step.get("required") else None
    rules = step.get("validate") or {}
    if isinstance(value, (str, list)):
        size = len(value)
        unit = "item(s)" if isinstance(value, list) else "character(s)"
        if rules.get("length") is not None and size != rules["length"]:
            return f'"{step["id"]}" must have length {rules["length"]}'
        if rules.get("min") is not None and size < rules["min"]:
            return f'"{step["id"]}" must have at least {rules["min"]} {unit}'
        if rules.get("max") is not None and size > rules["max"]:
            return f'"{step["id"]}" must have at most {rules["max"]} {unit}'
    if _is_number(value):
        if rules.get("min") is not None and value < rules["min"]:
            return f'"{step["id"]}" must be at least {rules["min"]}'
        if rules.get("max") is not None and value > rules["max"]:
            return f'"{step["id"]}" must be at most {rules["max"]}'
    if rules.get("regex") is not None and isinstance(value, str) and re.search(rules["regex"], value) is None:
        return f'"{step["id"]}" does not match {rules["regex"]}'
    if step.get("choices") and step["type"] in ("select", "multiselect"):
        for item in value if isinstance(value, list) else [value]:
            if str(item) not in step["choices"]:
                return f'"{step["id"]}" must be one of: {", ".join(step["choices"])}'
    return None


def coerce(step: Step, raw: Any) -> Any:
    """Turns a flag or environment value into the type the step asks for. Raises a readable error."""
    if not isinstance(raw, str):
        return raw
    kind = step["type"]
    if kind == "number":
        try:
            number = float(raw)
        except ValueError:
            number = float("nan")
        if raw.strip() == "" or number != number or number in (float("inf"), float("-inf")):
            raise ValueError(f'"{step["id"]}" must be a number (got "{raw}")')
        return int(number) if number.is_integer() else number
    if kind == "confirm":
        text = raw.strip().lower()
        if text in ("true", "yes", "1", "on"):
            return True
        if text in ("false", "no", "0", "off"):
            return False
        raise ValueError(f'"{step["id"]}" must be true or false (got "{raw}")')
    if kind == "multiselect":
        return [part.strip() for part in raw.split(",") if part.strip()]
    return raw


def applies(step: Step, answers: dict[str, Any]) -> bool:
    """True when the step should be asked, given the answers so far."""
    when = step.get("when")
    if not when:
        return True
    for step_id, expected in when.items():
        actual = answers.get(step_id)
        if not (expected in actual if isinstance(actual, list) else actual == expected):
            return False
    return True


# ── finding a value without asking ───────────────────────

def _snake(name: str) -> str:
    return re.sub(r"[^A-Za-z0-9_]+", "_", name)


def _preset(defn: PromptDef, step: Step, ctx: Ctx) -> Any:
    from_args = ctx.args.get(_snake(step["id"]))
    if not _empty(from_args):
        return from_args
    spec = defn["fallback"].get(step["id"]) or {}
    flag_key = _snake(spec["flag"].lstrip("-")) if spec.get("flag") else _snake(step["id"])
    from_flag = ctx.flags.get(flag_key)
    if not _empty(from_flag):
        return from_flag
    if spec.get("env") and not _empty(ctx.env.get(spec["env"])):
        return ctx.env[spec["env"]]
    return None


def _hint(defn: PromptDef, step: Step) -> str:
    spec = defn["fallback"].get(step["id"]) or {}
    ways = [w for w in (spec.get("flag"), f"set {spec['env']}" if spec.get("env") else None) if w]
    return f"pass {' or '.join(ways)}" if ways else "no flag or environment variable is declared for it"


# ── asking ───────────────────────────────────────────────

def _read_line(label: str, hidden: bool = False) -> str:
    """Shows the label and reads one line. When the answer is hidden, the terminal stops echoing before the label
    appears, so nothing typed straight away can show. On a terminal it waits in short slices, so a Ctrl+C that
    arrives at any moment is noticed (a plain input() can miss one that lands just as it starts to read)."""
    stream = sys.stdin
    tty = os.name != "nt" and stream.isatty()
    restore = None
    if tty and hidden:
        import termios

        fd = stream.fileno()
        old = termios.tcgetattr(fd)
        quiet = termios.tcgetattr(fd)
        quiet[3] &= ~termios.ECHO
        termios.tcsetattr(fd, termios.TCSADRAIN, quiet)
        restore = (termios, fd, old)
    elif hidden and stream.isatty():
        import getpass

        return getpass.getpass(label)
    try:
        click.echo(label, nl=False)
        if tty:
            while True:
                ready, _w, _x = select.select([stream.fileno()], [], [], 0.1)
                if ready:
                    break
        line = stream.readline()
    finally:
        if restore is not None:
            restore[0].tcsetattr(restore[1], restore[0].TCSADRAIN, restore[2])
            click.echo()
    if line == "":
        raise EOFError
    return line.rstrip("\r\n")


def _prompt(text: str, default: Any = None, show_default: bool = True, hidden: bool = False) -> str:
    """Asks for a line of text. Enter alone gives the default. Ctrl+C and a closed input stop the program (exit 130)."""
    suffix = f" [{default}]" if default not in (None, "") and show_default and not hidden else ""
    try:
        value = _read_line(f"{text}{suffix}: ", hidden)
    except (KeyboardInterrupt, EOFError):
        click.echo()
        raise click.Abort() from None
    return default if value == "" and default is not None else value


def _confirm(text: str, default: bool = True) -> bool:
    hint = "Y/n" if default else "y/N"
    while True:
        answer = _prompt(f"{text} [{hint}]", default="", show_default=False).strip().lower()
        if answer == "":
            return default
        if answer in ("y", "yes"):
            return True
        if answer in ("n", "no"):
            return False
        click.echo("  ! please answer yes or no", err=True)


def _numbered(choices: list[str]) -> None:
    for number, choice in enumerate(choices, 1):
        click.echo(f"  {number}) {choice}")


def _pick(text: str, choices: list[str]) -> str | None:
    """A choice named by its number, its exact name, or the one choice it is the start of."""
    text = text.strip()
    if text.isdigit() and 1 <= int(text) <= len(choices):
        return choices[int(text) - 1]
    if text in choices:
        return text
    starts = [c for c in choices if c.lower().startswith(text.lower())] if text else []
    return starts[0] if len(starts) == 1 else None


def _ask_select(step: Step) -> str:
    choices = list(step.get("choices") or [])
    click.echo(f"? {step['message']}")
    _numbered(choices)
    default = step.get("default") if step.get("default") in choices else (choices[0] if choices else "")
    while True:
        answer = _prompt("  Choose", default=str(choices.index(default) + 1) if choices else "")
        picked = _pick(answer, choices)
        if picked is not None:
            return picked
        click.echo(f"  ! pick a number from 1 to {len(choices)}, or a name", err=True)


def _ask_multiselect(step: Step) -> list[str]:
    choices = list(step.get("choices") or [])
    preset = [str(v) for v in step.get("default") or []]
    click.echo(f"? {step['message']}")
    _numbered(choices)
    shown = ",".join(str(choices.index(c) + 1) for c in preset if c in choices)
    while True:
        answer = _prompt("  Choose (numbers or names, separated by commas)", default=shown, show_default=bool(shown))
        picks: list[str] = []
        for part in [p for p in answer.split(",") if p.strip()]:
            picked = _pick(part, choices)
            if picked is None:
                break
            if picked not in picks:
                picks.append(picked)
        else:
            return picks
        click.echo("  ! use numbers from the list, or names", err=True)


def _ask_autocomplete(step: Step) -> str:
    choices = step.get("choices")
    default = step.get("default") if isinstance(step.get("default"), str) else None
    if not choices:
        return _prompt(f"? {step['message']}", default=default or "", show_default=bool(default))
    click.echo(f"? {step['message']} ({', '.join(choices)})")
    fallback = default if default in choices else choices[0]
    while True:
        answer = _prompt("  Type to choose", default=fallback).strip()
        exact = [c for c in choices if c.lower() == answer.lower()]
        part = [c for c in choices if answer.lower() in c.lower()]
        picked = exact[0] if exact else (part[0] if len(part) == 1 else None)
        if picked is not None:
            return picked
        click.echo(f"  ! {answer!r} is not one of: {', '.join(choices)}", err=True)


def _ask_number(step: Step) -> Any:
    default = step.get("default") if isinstance(step.get("default"), (int, float)) and not isinstance(step.get("default"), bool) else None
    while True:
        answer = _prompt(f"? {step['message']}", default="" if default is None else str(default), show_default=default is not None)
        if answer.strip() == "":
            return None
        try:
            return coerce(step, answer)
        except ValueError as error:
            click.echo(f"  ! {error}", err=True)


def ask(step: Step) -> Any:
    """Asks one question and returns the answer. Raises click.Abort when the person cancels."""
    kind = step["type"]
    message = step["message"]
    default = step.get("default")
    if kind == "password":
        return _prompt(f"? {message}", default="", show_default=False, hidden=True)
    if kind == "number":
        return _ask_number(step)
    if kind == "confirm":
        return _confirm(f"? {message}", default=default if isinstance(default, bool) else True)
    if kind == "select":
        return _ask_select(step)
    if kind == "multiselect":
        return _ask_multiselect(step)
    if kind == "autocomplete":
        return _ask_autocomplete(step)
    if kind == "editor":
        edited = click.edit(text=default if isinstance(default, str) else "")
        return edited.rstrip("\n") if edited is not None else ""
    # text and path
    return _prompt(f"? {message}", default=default if isinstance(default, str) else "", show_default=isinstance(default, str) and default != "")


def _interactive(ctx: Ctx) -> bool:
    return not ctx.flags.get("no_input") and sys.stdin.isatty() and sys.stdout.isatty()


def run_prompt(defn: PromptDef, ctx: Ctx) -> dict[str, Any]:
    """Runs every step that applies and returns the answers by step id."""
    answers: dict[str, Any] = {}
    interactive = _interactive(ctx)
    for step in defn["steps"]:
        if not applies(step, answers):
            continue
        value = coerce(step, _preset(defn, step, ctx))
        if _empty(value):
            if interactive:
                while True:
                    value = ask(step)
                    problem = check_value(step, value)
                    if problem is None:
                        break
                    click.echo(f"  ! {problem}", err=True)
            elif step.get("default") is not None:
                value = step["default"]
            elif step.get("required"):
                raise ValueError(f'missing value for "{step["id"]}": {_hint(defn, step)}')
        problem = check_value(step, value)
        if problem is not None:
            raise ValueError(problem)
        if value is not None:
            answers[step["id"]] = value
    return answers


def with_prompt(defn: PromptDef, handler: Callable[[Ctx], Any]) -> Callable[[Ctx], Any]:
    """Wraps a handler so the questions run first and the answers are on ctx under the prompt's result name."""

    def wrapped(ctx: Ctx) -> Any:
        answers = run_prompt(defn, ctx)
        setattr(ctx, defn["result"], Bag(**answers))
        return handler(ctx)

    return wrapped
