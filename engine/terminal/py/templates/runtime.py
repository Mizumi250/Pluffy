"""Generated support code for the command line program in cli.py.

This file belongs to your project now: it depends on nothing but click and the Python standard library.
"""
from __future__ import annotations

import asyncio
import inspect
import json
import math
import os
import re
import sys
import types
from typing import Any, Callable

import click


class Bag(types.SimpleNamespace):
    """Values by name. ctx.flags.dry_run and ctx.flags["dry_run"] both work, whatever the name is."""

    def __getitem__(self, key: str) -> Any:
        return self.__dict__[key]

    def __contains__(self, key: object) -> bool:
        return key in self.__dict__

    def get(self, key: str, default: Any = None) -> Any:
        return self.__dict__.get(key, default)

    def as_dict(self) -> dict[str, Any]:
        return dict(self.__dict__)


class ExitSignal(Exception):
    """Raised by ctx.exit(code). The command stops and the program ends with that code."""

    def __init__(self, code: int) -> None:
        super().__init__(f"exit {code}")
        self.code = code


# ── value types ──────────────────────────────────────────

class _Integer(click.ParamType):
    name = "integer"

    def convert(self, value: Any, param: Any, ctx: Any) -> int:
        if isinstance(value, int) and not isinstance(value, bool):
            return value
        text = str(value).strip()
        if not re.fullmatch(r"[+-]?\d+", text):
            self.fail("Expected a whole number.", param, ctx)
        return int(text)


class _Number(click.ParamType):
    name = "number"

    def convert(self, value: Any, param: Any, ctx: Any) -> float:
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            return value
        text = str(value).strip()
        try:
            number = float(text)
        except ValueError:
            self.fail("Expected a number.", param, ctx)
        if text == "" or not math.isfinite(number):
            self.fail("Expected a number.", param, ctx)
        return int(number) if number.is_integer() else number


class _Boolean(click.ParamType):
    name = "boolean"

    def convert(self, value: Any, param: Any, ctx: Any) -> bool:
        if isinstance(value, bool):
            return value
        text = str(value).strip().lower()
        if text in ("true", "yes", "1", "on"):
            return True
        if text in ("false", "no", "0", "off"):
            return False
        self.fail("Expected true or false.", param, ctx)


class Choices(click.Choice):
    """click.Choice with the wording the ts program uses: Allowed choices are a, b, c."""

    def convert(self, value: Any, param: Any, ctx: Any) -> Any:
        try:
            return super().convert(value, param, ctx)
        except click.BadParameter:
            self.fail(f"Allowed choices are {', '.join(str(c) for c in self.choices)}.", param, ctx)


class CommaList(click.ParamType):
    """A comma separated list: a,b,c becomes ["a", "b", "c"]."""

    name = "list"

    def convert(self, value: Any, param: Any, ctx: Any) -> list[str]:
        if isinstance(value, (list, tuple)):
            return [str(v) for v in value]
        return [part.strip() for part in str(value).split(",") if part.strip()]


COMMA_LIST = CommaList()
INTEGER = _Integer()
NUMBER = _Number()
BOOLEAN = _Boolean()


# ── output ───────────────────────────────────────────────

def _write(stream: Any, text: str) -> None:
    stream.write(text)


def _cell(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (dict, list, tuple)):
        return json.dumps(value, ensure_ascii=False)
    return str(value)


def format_table(rows: list[dict[str, Any]], columns: list[str] | None = None) -> str:
    cols = columns if columns is not None else list(dict.fromkeys(key for row in rows for key in row))
    if not cols:
        return ""
    widths = [max([len(col)] + [len(_cell(row.get(col))) for row in rows]) for col in cols]

    def line(values: list[str]) -> str:
        return "  ".join(value.ljust(width) for value, width in zip(values, widths)).rstrip()

    return "\n".join([line(cols)] + [line([_cell(row.get(col)) for col in cols]) for row in rows]) + "\n"


class Out:
    """What a command prints on standard output."""

    def __init__(self, output: str | None, force_json: bool) -> None:
        self._output = output
        self._force_json = force_json

    def line(self, text: Any = "") -> None:
        _write(sys.stdout, f"{text}\n")

    def write(self, text: Any) -> None:
        _write(sys.stdout, str(text))

    def json(self, value: Any) -> None:
        _write(sys.stdout, json.dumps(value, indent=2, ensure_ascii=False) + "\n")

    def table(self, rows: list[dict[str, Any]], columns: list[str] | None = None) -> None:
        _write(sys.stdout, format_table(rows, columns))

    def data(self, value: Any) -> None:
        """Prints a value the way the command declares its output (json, table, lines or text). --json forces JSON."""
        if self._force_json or self._output == "json":
            return self.json(value)
        if self._output == "table" and isinstance(value, list):
            return self.table(value)
        if self._output == "lines" and isinstance(value, list):
            for item in value:
                self.line(_cell(item))
            return None
        if isinstance(value, str):
            return self.line(value)
        return self.json(value)


class Err:
    """What a command prints on standard error."""

    def line(self, text: Any = "") -> None:
        _write(sys.stderr, f"{text}\n")

    def write(self, text: Any) -> None:
        _write(sys.stderr, str(text))


class Stdin:
    @property
    def is_tty(self) -> bool:
        return sys.stdin.isatty()

    def read(self) -> str:
        return sys.stdin.read()


class Ctx:
    """Everything a command handler receives.

    command  the command that is running, for example "add" or "tag.add"
    args     positional arguments by name (a variadic argument is a list)
    flags    flags by name, dashes become underscores: --dry-run is flags.dry_run
    out, err, stdin, env
    exit(code) stops the command with an exit code
    """

    def __init__(self, command: str, args: Bag, flags: Bag, out: Out, err: Err, stdin: Stdin) -> None:
        self.command = command
        self.args = args
        self.flags = flags
        self.out = out
        self.err = err
        self.stdin = stdin
        self.env = os.environ
        self.data: Any = None
        self._config: Bag | None = None
        self._config_loader: Callable[[], dict[str, Any]] | None = None

    @property
    def config(self) -> Bag:
        """The program's settings, read the first time they are used."""
        if self._config is None:
            if self._config_loader is None:
                raise AttributeError("this program declares no config")
            self._config = Bag(**self._config_loader())
        return self._config

    def exit(self, code: int) -> None:
        raise ExitSignal(code)


# ── running a handler ────────────────────────────────────

def _plain(value: Any) -> Any:
    return list(value) if isinstance(value, tuple) else value


def make_action(spec: dict[str, Any], handler: Callable[[Ctx], Any]) -> Callable[..., None]:
    """Builds the function click calls for one command. A handler may return a number to set the exit code."""
    arg_names: list[str] = spec["args"]

    def action(**params: Any) -> None:
        click_ctx = click.get_current_context()
        if spec.get("group") and click_ctx.invoked_subcommand is not None:
            return
        args = Bag(**{name: _plain(params.pop(name, None)) for name in arg_names})
        flags = Bag(**{key: _plain(value) for key, value in params.items()})
        if spec.get("deprecated"):
            note = f": {spec['deprecated']}" if isinstance(spec["deprecated"], str) else ""
            _write(sys.stderr, f'warning: the command "{spec["name"]}" is deprecated{note}\n')
        ctx = Ctx(spec["name"], args, flags, Out(spec.get("output"), flags.__dict__.get("json") is True), Err(), Stdin())
        try:
            result = handler(ctx)
            if inspect.isawaitable(result):
                result = asyncio.run(result)
        except ExitSignal as signal:
            raise click.exceptions.Exit(signal.code)
        if isinstance(result, int) and not isinstance(result, bool):
            raise click.exceptions.Exit(result)

    return action


# ── commands and groups ──────────────────────────────────

class _RawEpilog:
    def format_epilog(self, ctx: click.Context, formatter: click.HelpFormatter) -> None:
        if self.epilog:  # type: ignore[attr-defined]
            formatter.write("\n" + self.epilog.strip("\n") + "\n")  # type: ignore[attr-defined]


class Command(_RawEpilog, click.Command):
    pass


class Group(_RawEpilog, click.Group):
    """A group that answers to aliases and can run a default command when none is named."""

    def __init__(self, *args: Any, default_command: str | None = None, root_flags: tuple[str, ...] = (), **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self.aliases: dict[str, str] = {}
        self.default_command = default_command
        self.root_flags = root_flags

    def get_command(self, ctx: click.Context, cmd_name: str) -> click.Command | None:
        return super().get_command(ctx, cmd_name) or super().get_command(ctx, self.aliases.get(cmd_name, cmd_name))

    def parse_args(self, ctx: click.Context, args: list[str]) -> list[str]:
        if self.default_command:
            first = args[0] if args else None
            named = first is not None and (first in self.commands or first in self.aliases)
            asks = first in ("-h", "--help", "-V", "--version", *self.root_flags)
            if not named and not asks:
                args = [self.default_command, *args]
        return super().parse_args(ctx, args)


def print_help(**_params: Any) -> None:
    ctx = click.get_current_context()
    if getattr(ctx, "invoked_subcommand", None) is None:
        click.echo(ctx.get_help())


# ── errors and the way out ───────────────────────────────

def _message(error: click.ClickException) -> str:
    if isinstance(error, click.MissingParameter) and error.param is not None:
        param = error.param
        if isinstance(param, click.Option):
            longest = max(param.opts, key=len)
            value = "" if param.is_flag else f" <{param.name}>"
            return f"required option '{longest}{value}' not specified"
        return f"missing required argument '{param.name}'"
    if isinstance(error, click.NoSuchOption):
        return f"unknown option '{error.option_name}'"
    text = error.format_message()
    match = re.match(r"No such command '([^']*)'", text)
    if match:
        return f"unknown command '{match.group(1)}'"
    return text


def run(cli: click.Command, argv: list[str] | None = None, prog_name: str | None = None) -> int:
    """Runs the program and returns its exit code. Nothing a handler raises ends in a traceback unless DEBUG is set."""
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    try:
        code = cli.main(args=argv, prog_name=prog_name, standalone_mode=False)
        return code if isinstance(code, int) and not isinstance(code, bool) else 0
    except click.exceptions.Abort:
        return 130
    except KeyboardInterrupt:
        return 130
    except click.ClickException as error:
        _write(sys.stderr, f"error: {_message(error)}\n")
        return 1
    except BrokenPipeError:
        # a reader that closes the pipe early (for example `| head`) is not an error
        try:
            os.dup2(os.open(os.devnull, os.O_WRONLY), sys.stdout.fileno())
        except OSError:
            pass
        return 0
    except Exception as error:  # noqa: BLE001 - last stop for anything a handler raised
        _write(sys.stderr, f"error: {error}\n")
        if os.environ.get("DEBUG"):
            import traceback

            traceback.print_exc()
        return 1
