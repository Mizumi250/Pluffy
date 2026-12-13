"""Generated support code: a seeded random number generator, so a game can be replayed.

It is the same generator the TypeScript programs use (mulberry32), so one seed gives one sequence in both languages.
"""
from __future__ import annotations

import os
import time
from typing import Callable

_MASK = 0xFFFFFFFF


def seeded(seed: int) -> Callable[[], float]:
    """Returns a function that gives numbers in [0, 1). The same seed always gives the same numbers."""
    state = seed & _MASK

    def random() -> float:
        nonlocal state
        state = (state + 0x6D2B79F5) & _MASK
        t = state
        t = ((t ^ (t >> 15)) * (t | 1)) & _MASK
        t ^= (t + (((t ^ (t >> 7)) * (t | 61)) & _MASK)) & _MASK
        return ((t ^ (t >> 14)) & _MASK) / 4294967296

    return random


def pick_seed(seed: int | str, now: float | None = None) -> int:
    """A seed from the loop block: a number is used as it is, "random" picks one from the clock and the system."""
    if seed == "random":
        stamp = int((time.time() if now is None else now) * 1000) & _MASK
        return (stamp ^ int.from_bytes(os.urandom(4), "big")) & _MASK
    return int(seed) & _MASK
