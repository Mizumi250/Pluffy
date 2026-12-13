"""Generated support code: runs a game's init, update and draw. No terminal in here."""
from __future__ import annotations

from typing import Any, Callable

from .frame import Frame
from .keys import bindings, normalize_key
from .rng import pick_seed, seeded


class GameInput:
    """The keys pressed since the last update.

    keys     key names such as "up", "space", "a", in the order they were pressed
    actions  the keymap actions those keys are bound to (up, down, restart...); quit and pause are handled for you
    """

    def __init__(self, keys: list[str], actions: list[str]) -> None:
        self.keys = keys
        self.actions = actions

    def has(self, action: str) -> bool:
        return action in self.actions

    def pressed(self, key: str) -> bool:
        return key in self.keys


class GameApi:
    """What a game can use. init receives it, and it also answers to .api, so init(api) and init(setup) are the same.

    width, height  the playfield, in cells
    random()       a number in [0, 1), from the loop's seed
    quit(code=0)   ends the game with an exit code
    save(value), load()  keep a value in the loop's save_file, and read it back (they raise without a save_file)
    ticks          how many updates have run
    """

    def __init__(self, session: "GameSession", random: Callable[[], float]) -> None:
        self._session = session
        self.width = session.width
        self.height = session.height
        self.random = random
        self.ticks = 0

    @property
    def api(self) -> "GameApi":
        return self

    def quit(self, code: int = 0) -> None:
        self._session.quit_code = code

    def save(self, value: Any) -> None:
        store = self._session.store
        if store is None:
            raise RuntimeError(f'the loop "{self._session.loop["name"]}" has no save_file, so there is nowhere to save')
        store["save"](value)

    def load(self) -> Any:
        store = self._session.store
        if store is None:
            raise RuntimeError(f'the loop "{self._session.loop["name"]}" has no save_file, so there is nothing to load')
        return store["load"]()


class GameSession:
    def __init__(self, loop: dict[str, Any], module: Any, keymaps: list[dict[str, Any]], width: int, height: int,
                 ascii_only: bool = False, store: dict[str, Callable[..., Any]] | None = None) -> None:
        self.loop = loop
        self.module = module
        self.width = max(1, int(width))
        self.height = max(1, int(height))
        self.ascii = ascii_only
        self.store = store
        self.paused = False
        self.quit_code: int | None = None  # None while the game is running
        self._binds = bindings(keymaps, [loop["name"], "global"])
        self._pause_key = normalize_key(loop["pauseKey"]) if loop.get("pauseKey") else None
        self._queued: list[tuple[str, str | None]] = []
        self.api = GameApi(self, seeded(pick_seed(loop["seed"])))
        self.state = module.init(self.api)

    def press(self, key: str) -> None:
        """A key was pressed. quit and pause act at once, everything else waits for the next update."""
        if self.quit_code is not None:
            return
        action = self._binds.get(key)
        if action == "quit":
            self.quit_code = 0
            return
        if action == "pause" or (self._pause_key is not None and key == self._pause_key):
            self.paused = not self.paused
            return
        if not self.paused:
            self._queued.append((key, action))

    def tick(self, dt: float) -> None:
        """One update. dt is in seconds. Nothing happens while paused or after quit."""
        if self.paused or self.quit_code is not None:
            return
        taken = self._queued[-1:] if self.loop["input"] == "poll" else self._queued
        self._queued = []
        keys = [k for k, _a in taken]
        actions = [a for _k, a in taken if a is not None]
        self.api.ticks += 1
        result = self.module.update(self.state, GameInput(keys, actions), dt, self.api)
        if result is not None:
            self.state = result

    def step(self, elapsed_seconds: float) -> float:
        """The time to hand to update: fixed, or the real elapsed time with a ceiling so a stall does not skip ahead."""
        if self.loop["fixedTimestep"]:
            return 1 / self.loop["tickRate"]
        return min(max(elapsed_seconds, 0), 0.25)

    def draw(self) -> Frame:
        """The current picture. While paused it says so."""
        frame = Frame(self.width, self.height, self.ascii)
        self.module.draw(self.state, frame)
        if self.paused:
            frame.center(self.height // 2, " PAUSED ", {"inverse": True})
        return frame
