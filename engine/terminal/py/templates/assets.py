"""Generated: the files your program carries with it."""
from __future__ import annotations

import base64
from pathlib import Path

# When assets are embedded their content is in this dict (base64), otherwise it is None and
# the files sit beside the code in the assets folder.
EMBEDDED: dict[str, str] | None = None  # __EMBEDDED__
NAMES: list[str] = []  # __NAMES__
ROOT = Path(__file__).resolve().parent / "assets"  # __DEST__


def asset_names() -> list[str]:
    """The names of all assets, relative to the assets folder."""
    return list(NAMES)


def read_asset(name: str) -> bytes:
    """Reads an asset, for example read_asset("templates/index.html")."""
    clean = name.replace("\\", "/")
    if clean.startswith("./"):
        clean = clean[2:]
    if EMBEDDED is not None:
        if clean not in EMBEDDED:
            raise FileNotFoundError(f"no such asset: {clean}")
        return base64.b64decode(EMBEDDED[clean])
    target = (ROOT / clean).resolve()
    if ROOT.resolve() not in target.parents:
        raise FileNotFoundError(f"no such asset: {clean}")
    return target.read_bytes()
