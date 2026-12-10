"""Generated support code: reads the settings of your program from its config file and environment."""
from __future__ import annotations

import copy
import json
import os
import re
import sys
from pathlib import Path
from typing import Any

# __CONFIG_IMPORTS__


def config_dir(binary: str, location: str, env: Any = None) -> Path:
    """Where the config file lives. <BINARY>_CONFIG_DIR overrides it."""
    env = os.environ if env is None else env
    override = env.get(re.sub(r"[^A-Z0-9]", "_", binary.upper()) + "_CONFIG_DIR")
    if override:
        return Path(override).resolve()
    if location == "cwd":
        return Path.cwd()
    if location == "home":
        return Path.home()
    if sys.platform == "win32":
        return Path(env.get("APPDATA") or Path.home() / "AppData" / "Roaming") / binary
    return Path(env.get("XDG_CONFIG_HOME") or Path.home() / ".config") / binary


def _read_text(fmt: str, text: str) -> Any:
    # __CONFIG_FORMATS__
    return json.loads(text)


def _parse_file(definition: dict[str, Any], text: str) -> dict[str, Any]:
    if text.strip() == "":
        return {}
    value = _read_text(definition["format"], text)
    if not isinstance(value, dict):
        raise ValueError("expected a set of settings")
    return value


def _coerce(kind: str | None, raw: str) -> Any:
    text = raw.strip()
    if kind == "int":
        return int(text) if re.fullmatch(r"[+-]?\d+", text) else raw
    if kind == "float":
        try:
            return float(text) if text != "" else raw
        except ValueError:
            return raw
    if kind == "bool":
        if re.fullmatch(r"(?i)true|yes|1|on", text):
            return True
        if re.fullmatch(r"(?i)false|no|0|off", text):
            return False
        return raw
    if kind == "tags":
        return [part.strip() for part in raw.split(",") if part.strip()]
    return raw


def _flag_name(key: str) -> str:
    return re.sub(r"[^A-Za-z0-9_]+", "_", key)


def load_config(binary: str, definition: dict[str, Any], flags: dict[str, Any] | None = None, env: Any = None) -> dict[str, Any]:
    """Settings, lowest priority first: the defaults, the config file, environment variables
    (PREFIX + the setting name in capitals), then flags with the same name when flags_override is on."""
    env = os.environ if env is None else env
    flags = flags or {}
    config: dict[str, Any] = copy.deepcopy(definition["defaults"])
    file = config_dir(binary, definition["location"], env) / definition["file"]
    if file.exists():
        try:
            config.update(_parse_file(definition, file.read_text(encoding="utf-8")))
        except Exception as error:  # noqa: BLE001 - any parse problem is reported the same way
            raise ValueError(f"cannot read {file}: {error}") from None
    if definition.get("envPrefix"):
        keys = {*definition["schema"], *definition["defaults"], *config}
        for key in keys:
            raw = env.get(definition["envPrefix"] + re.sub(r"[^A-Z0-9]", "_", key.upper()))
            if raw is not None:
                config[key] = _coerce(definition["schema"].get(key), raw)
    if definition.get("flagsOverride"):
        for key in list(config):
            flag = flags.get(_flag_name(key))
            if flag is not None and flag is not False:
                config[key] = flag
    return config
