/* @arkzen:meta
name: term-py-snake
version: 1.0.0
description: Snake in the terminal
auth: false
*/

/* @arkzen:term:project
name: pysnake
binary: pysnake
mode: tui
runtimes: [py]
title: Snake
alt_screen: true
color: 16
*/

/* @arkzen:term:runtime:py
framework: textual
*/

/* @arkzen:term:theme
roles:
  success: green
  error: red
  muted: gray
fallback:
  success: green
  error: red
*/

/* @arkzen:term:keymap
actions:
  up: [up, w]
  down: [down, s]
  left: [left, a]
  right: [right, d]
  pause: [p]
  restart: [r]
  quit: [q, ctrl+c]
*/

/* @arkzen:term:loop:snake
tick_rate: 12
render: diff
size:
  width: 30
  height: 12
input: events
seed: 42
save_file: best.json
fixed_timestep: true
*/

/* @arkzen:term:view:py:snake
kind: loop
*/
DIRS = {"up": (0, -1), "down": (0, 1), "left": (-1, 0), "right": (1, 0)}


def place(snake, width, height, random):
    for _ in range(200):
        food = {"x": int(random() * width), "y": 1 + int(random() * (height - 1))}
        if not any(s["x"] == food["x"] and s["y"] == food["y"] for s in snake):
            return food
    return {"x": 0, "y": 1}


def init(api):
    y = api.height // 2
    x = api.width // 2
    snake = [{"x": x, "y": y}, {"x": x - 1, "y": y}, {"x": x - 2, "y": y}]
    saved = api.load()
    return {"snake": snake, "dir": "right", "food": place(snake, api.width, api.height, api.random),
            "score": 0, "best": saved["best"] if saved else 0, "over": False}


def update(state, input, dt, api):
    if state["over"]:
        return init(api) if input.has("restart") else state
    direction = state["dir"]
    for action in input.actions:
        d = DIRS.get(action)
        now = DIRS[direction]
        if d and not (d[0] == -now[0] and d[1] == -now[1]):
            direction = action
    head = {"x": state["snake"][0]["x"] + DIRS[direction][0], "y": state["snake"][0]["y"] + DIRS[direction][1]}
    eats = head["x"] == state["food"]["x"] and head["y"] == state["food"]["y"]
    body = state["snake"] if eats else state["snake"][:-1]
    hit = head["x"] < 0 or head["y"] < 1 or head["x"] >= api.width or head["y"] >= api.height or any(s["x"] == head["x"] and s["y"] == head["y"] for s in body)
    if hit:
        if state["score"] > state["best"]:
            api.save({"best": state["score"]})
        return {**state, "dir": direction, "over": True, "best": max(state["best"], state["score"])}
    snake = [head, *body]
    return {**state, "dir": direction, "snake": snake, "score": state["score"] + (1 if eats else 0),
            "food": place(snake, api.width, api.height, api.random) if eats else state["food"]}


def draw(state, frame):
    frame.text(0, 0, f"Score {state['score']}  Best {state['best']}", {"color": "muted"})
    frame.put(state["food"]["x"], state["food"]["y"], "*", {"color": "error", "bold": True})
    for i, s in enumerate(state["snake"]):
        frame.put(s["x"], s["y"], "@" if i == 0 else "o", {"color": "success", "bold": i == 0})
    if state["over"]:
        frame.center(frame.height // 2 - 1, " GAME OVER ", {"inverse": True})
        frame.center(frame.height // 2 + 1, "press r to restart", {"color": "muted"})
/* @arkzen:term:view:py:snake:end */

/* @arkzen:term:test:py:rules */
from pysnake.views.snake import init, update
from pysnake.tui.frame import Frame
from pysnake.tui.game_core import GameInput
from pysnake.views import snake as game


class FakeApi:
    width, height = 30, 12
    saved = None

    def __init__(self, numbers):
        self._numbers = iter(numbers)

    def random(self):
        return next(self._numbers)

    def load(self):
        return self.saved

    def save(self, value):
        self.saved = value


def test_the_snake_starts_in_the_middle_going_right():
    state = init(FakeApi([0.0, 0.5]))
    assert [(s["x"], s["y"]) for s in state["snake"]] == [(15, 6), (14, 6), (13, 6)]
    assert state["dir"] == "right" and state["score"] == 0 and not state["over"]


def test_eating_grows_the_snake_and_scores():
    api = FakeApi([0.0, 0.5, 0.6, 0.6])
    state = init(api)
    state["food"] = {"x": 16, "y": 6}
    state = update(state, GameInput([], []), 0.1, api)
    assert state["score"] == 1 and len(state["snake"]) == 4


def test_turning_back_on_itself_is_ignored():
    api = FakeApi([0.0, 0.5])
    state = update(init(api), GameInput(["left"], ["left"]), 0.1, api)
    assert state["dir"] == "right"


def test_hitting_a_wall_ends_the_game_and_keeps_the_best_score():
    api = FakeApi([0.0, 0.5])
    state = init(api)
    state["score"] = 4
    state["snake"][0]["x"] = 29
    state = update(state, GameInput([], []), 0.1, api)
    assert state["over"] and state["best"] == 4 and api.saved == {"best": 4}


def test_the_picture_shows_the_snake_and_the_food():
    api = FakeApi([0.0, 0.5])
    frame = Frame(30, 12)
    game.draw(init(api), frame)
    assert frame.at(15, 6)[0] == "@" and frame.at(14, 6)[0] == "o"
    assert frame.lines()[0].startswith("Score 0  Best 0")
def test_restart_after_the_game_is_over_starts_again():
    api = FakeApi([0.0, 0.5, 0.1, 0.2])
    over = init(api)
    over["over"], over["score"] = True, 3
    assert update(over, GameInput([], []), 0.1, api) is over                      # nothing happens without the key
    fresh = update(over, GameInput(["r"], ["restart"]), 0.1, api)
    assert not fresh["over"] and fresh["score"] == 0
/* @arkzen:term:test:py:rules:end */
