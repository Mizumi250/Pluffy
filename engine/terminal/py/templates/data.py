"""Generated support code: storage, search, sort and validation for the data blocks of your program.

It depends on the Python standard library only.
"""
from __future__ import annotations

import copy
import datetime
import functools
import json
import os
import re
import sys
from pathlib import Path
from typing import Any

Record = dict[str, Any]
DataDef = dict[str, Any]


def data_dir(binary: str, location: str, env: Any = None) -> Path:
    """Where the data files live. <BINARY>_DATA_DIR overrides it, which is also how tests stay out of your home folder."""
    env = os.environ if env is None else env
    override = env.get(re.sub(r"[^A-Z0-9]", "_", binary.upper()) + "_DATA_DIR")
    if override:
        return Path(override).resolve()
    if location == "cwd":
        return Path.cwd()
    if location == "home":
        return Path.home()
    if sys.platform == "win32":
        return Path(env.get("APPDATA") or Path.home() / "AppData" / "Roaming") / binary
    return Path(env.get("XDG_DATA_HOME") or Path.home() / ".local" / "share") / binary


# ── values ───────────────────────────────────────────────

_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _empty(value: Any) -> bool:
    return value is None or value == "" or (isinstance(value, list) and len(value) == 0)


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def label(field: dict[str, Any]) -> str:
    return (field.get("display") or {}).get("label") or field["name"]


def show(field: dict[str, Any], value: Any) -> str:
    """How a value is shown in a table or a form."""
    if value is None:
        return ""
    if field["type"] == "bool":
        return "yes" if value else "no"
    if isinstance(value, list):
        return ", ".join(str(v) for v in value)
    return str(value)


def parse_input(field: dict[str, Any], text: str) -> tuple[Any, str | None]:
    """Turns what was typed into a form into a value. Returns (value, error); a value of None means leave it unset."""
    t = text.strip()
    kind = field["type"]
    if kind == "int":
        if t == "":
            return None, None
        return (int(t), None) if re.fullmatch(r"[+-]?\d+", t) else (None, f"{label(field)} must be a whole number")
    if kind == "float":
        if t == "":
            return None, None
        try:
            number = float(t)
        except ValueError:
            return None, f"{label(field)} must be a number"
        if number != number or abs(number) == float("inf"):
            return None, f"{label(field)} must be a number"
        return (int(number) if number.is_integer() and "." not in t and "e" not in t.lower() else number), None
    if kind == "bool":
        if re.fullmatch(r"(?i)true|yes|y|1", t):
            return True, None
        if re.fullmatch(r"(?i)false|no|n|0", t):
            return False, None
        return None, f"{label(field)} must be yes or no"
    if kind == "tags":
        return ([] if t == "" else [part.strip() for part in t.split(",") if part.strip()]), None
    return (None if t == "" else text), None


def blank(definition: DataDef) -> Record:
    record: Record = {}
    for field in definition["fields"]:
        if field.get("default") is not None:
            record[field["name"]] = copy.deepcopy(field["default"])
        elif field["type"] == "bool":
            record[field["name"]] = False
        elif field["type"] == "tags":
            record[field["name"]] = []
    return record


def validate(definition: DataDef, record: Record) -> list[str]:
    """Returns a list of problems, empty when the record is acceptable."""
    problems: list[str] = []
    for field in definition["fields"]:
        value = record.get(field["name"])
        if _empty(value):
            if field.get("required"):
                problems.append(f"{label(field)} is required")
            continue
        name = label(field)
        kind = field["type"]
        if kind == "int" and not (isinstance(value, int) and not isinstance(value, bool)):
            problems.append(f"{name} must be a whole number")
        if kind == "float" and not (_is_number(value) and value == value and abs(value) != float("inf")):
            problems.append(f"{name} must be a number")
        if kind == "bool" and not isinstance(value, bool):
            problems.append(f"{name} must be yes or no")
        if kind == "date":
            good = isinstance(value, str) and _DATE.match(value) is not None
            if good:
                try:
                    datetime.date.fromisoformat(value)
                except ValueError:
                    good = False
            if not good:
                problems.append(f"{name} must be a date like 2026-01-31")
        if kind == "tags" and not (isinstance(value, list) and all(isinstance(v, str) for v in value)):
            problems.append(f"{name} must be a list of words")
        if kind == "choice" and field.get("choices") and str(value) not in field["choices"]:
            problems.append(f"{name} must be one of: {', '.join(field['choices'])}")
        rules = field.get("validate")
        if rules:
            size = len(value) if isinstance(value, (str, list)) else None
            if isinstance(value, str) and rules.get("regex") is not None and re.search(rules["regex"], value) is None:
                problems.append(f"{name} does not match {rules['regex']}")
            if _is_number(value):
                if rules.get("min") is not None and value < rules["min"]:
                    problems.append(f"{name} must be at least {rules['min']}")
                if rules.get("max") is not None and value > rules["max"]:
                    problems.append(f"{name} must be at most {rules['max']}")
            elif size is not None:
                if rules.get("min") is not None and size < rules["min"]:
                    problems.append(f"{name} must have at least {rules['min']} characters")
                if rules.get("max") is not None and size > rules["max"]:
                    problems.append(f"{name} must have at most {rules['max']} characters")
            if size is not None and rules.get("length") is not None and size != rules["length"]:
                problems.append(f"{name} must have length {rules['length']}")
    return problems


# ── search and sort ──────────────────────────────────────

def search(definition: DataDef, records: list[Record], text: str) -> list[Record]:
    """Case-insensitive match over the searchable fields (every text field when none is marked)."""
    needle = text.strip().lower()
    if not needle:
        return records
    marked = [f for f in definition["fields"] if f.get("searchable")]
    fields = marked or [f for f in definition["fields"] if f["type"] != "bool"]
    return [r for r in records if any(needle in show(f, r.get(f["name"])).lower() for f in fields)]


def _natural(text: str) -> list[tuple[int, Any]]:
    return [(0, int(part)) if part.isdigit() else (1, part.casefold()) for part in re.split(r"(\d+)", text) if part != ""]


def sort_by(definition: DataDef, records: list[Record], spec: str | None) -> list[Record]:
    key = spec or ("id" if definition["id"] == "auto" else definition["id"])
    desc = key.startswith("-")
    name = key[1:] if desc else key
    field = next((f for f in definition["fields"] if f["name"] == name), {"name": name, "type": "string"})

    def compare(a: Record, b: Record) -> int:
        x, y = a.get(name), b.get(name)
        if _empty(x) and _empty(y):
            return 0
        if _empty(x):
            return 1
        if _empty(y):
            return -1
        if _is_number(x) and _is_number(y):
            return (x > y) - (x < y)
        if isinstance(x, bool) and isinstance(y, bool):
            return int(x) - int(y)
        left, right = _natural(show(field, x)), _natural(show(field, y))
        return (left > right) - (left < right)

    return sorted(records, key=functools.cmp_to_key(lambda a, b: -compare(a, b) if desc else compare(a, b)))


# ── the store ────────────────────────────────────────────

class Result:
    """What add and update return: the record when it was saved, otherwise the problems that stopped it."""

    def __init__(self, record: Record | None = None, problems: list[str] | None = None) -> None:
        self.record = record
        self.problems = problems or []

    @property
    def ok(self) -> bool:
        return not self.problems

    def __bool__(self) -> bool:
        return self.ok


class Store:
    def __init__(self, definition: DataDef, directory: Path) -> None:
        self.def_ = definition
        self.dir = directory
        self.records: list[Record] = []
        self.load()

    @property
    def path(self) -> Path:
        return self.dir / self.def_["file"]

    @property
    def _key(self) -> str:
        return "id" if self.def_["id"] == "auto" else self.def_["id"]

    def load(self) -> list[Record]:
        """Reads the file again. The first time, a missing file is created from the seed records."""
        if not self.path.exists():
            self.records = []
            for seed in self.def_["seed"]:
                self.records.append(self._with_key({**blank(self.def_), **seed}))
            if self.def_["seed"]:
                self.save()
            return self.records
        text = self.path.read_text(encoding="utf-8")
        try:
            if self.def_["storage"] == "jsonl":
                self.records = [json.loads(line) for line in text.split("\n") if line.strip() != ""]
            else:
                self.records = [] if text.strip() == "" else json.loads(text)
        except ValueError as error:
            raise ValueError(f"cannot read {self.path}: {error}") from None
        if not isinstance(self.records, list):
            raise ValueError(f"cannot read {self.path}: expected a list of records")
        return self.records

    def save(self) -> None:
        """Writes the whole file, through a temporary file so an interruption cannot leave half a file."""
        self.dir.mkdir(parents=True, exist_ok=True)
        if self.def_["storage"] == "jsonl":
            body = "\n".join(json.dumps(r, ensure_ascii=False) for r in self.records) + ("\n" if self.records else "")
        else:
            body = json.dumps(self.records, indent=2, ensure_ascii=False) + "\n"
        temp = self.path.with_name(f"{self.path.name}.{os.getpid()}.tmp")
        temp.write_text(body, encoding="utf-8")
        os.replace(temp, self.path)

    def _with_key(self, record: Record) -> Record:
        """Gives a record its id when ids are automatic, and puts its fields in the order they were declared."""
        ordered: Record = {}
        if self.def_["id"] == "auto":
            given = record.get("id")
            ordered["id"] = given if given is not None else max([r["id"] for r in self.records if _is_number(r.get("id"))] + [0]) + 1
        for field in self.def_["fields"]:
            if field["name"] in record:
                ordered[field["name"]] = record[field["name"]]
        for key in record:
            if key not in ordered:
                ordered[key] = record[key]
        return ordered

    def all(self) -> list[Record]:
        """Every record that is not deleted, in file order."""
        return [r for r in self.records if not r.get("deleted")] if self.def_["softDelete"] else list(self.records)

    def get(self, ident: Any) -> Record | None:
        return next((r for r in self.all() if r.get(self._key) == ident), None)

    def add(self, given: Record) -> Result:
        """Adds a record. The result holds the record, or the problems that stopped it."""
        data = {**blank(self.def_), **given}
        problems = validate(self.def_, data)
        if self.def_["id"] != "auto" and not _empty(data.get(self.def_["id"])) and self.get(data[self.def_["id"]]) is not None:
            problems.append(f"{self.def_['id']} \"{data[self.def_['id']]}\" is already used")
        if problems:
            return Result(problems=problems)
        record = self._with_key(dict(data))
        self.records.append(record)
        self.save()
        return Result(record=record)

    def update(self, ident: Any, changes: Record) -> Result:
        index = next((i for i, r in enumerate(self.records) if r.get(self._key) == ident and not (self.def_["softDelete"] and r.get("deleted"))), -1)
        if index < 0:
            return Result(problems=["that record no longer exists"])
        # what is checked is the record as it will be, not just the fields that changed
        merged = self._with_key({**self.records[index], **changes})
        problems = validate(self.def_, merged)
        if self.def_["id"] != "auto" and merged.get(self.def_["id"]) != ident and self.get(merged.get(self.def_["id"])) is not None:
            problems.append(f"{self.def_['id']} \"{merged[self.def_['id']]}\" is already used")
        if problems:
            return Result(problems=problems)
        if self.def_["id"] == "auto":
            merged["id"] = self.records[index]["id"]
        self.records[index] = merged
        self.save()
        return Result(record=merged)

    def remove(self, ident: Any) -> bool:
        index = next((i for i, r in enumerate(self.records) if r.get(self._key) == ident and not (self.def_["softDelete"] and r.get("deleted"))), -1)
        if index < 0:
            return False
        if self.def_["softDelete"]:
            self.records[index] = {**self.records[index], "deleted": True}
        else:
            del self.records[index]
        self.save()
        return True

    def find(self, text: str = "", sort: str | None = None) -> list[Record]:
        """Records matching the text, in the given order; with none given, the data block's own sort."""
        return sort_by(self.def_, search(self.def_, self.all(), text), sort or self.def_["sort"])
