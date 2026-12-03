/* @arkzen:meta
name: term-snake
version: 1.0.0
description: Snake in the terminal
auth: false
*/

/* @arkzen:term:project
name: snake
binary: snake
mode: tui
runtimes: [ts]
title: Snake
alt_screen: true
color: 16
*/

/* @arkzen:term:runtime:ts
framework: ink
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

/* @arkzen:term:view:ts:snake
kind: loop
*/
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }

function place(snake, width, height, random) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const food = { x: Math.floor(random() * width), y: 1 + Math.floor(random() * (height - 1)) }
    if (!snake.some(s => s.x === food.x && s.y === food.y)) return food
  }
  return { x: 0, y: 1 }
}

export function init({ width, height, random, api }) {
  const y = Math.floor(height / 2)
  const x = Math.floor(width / 2)
  const snake = [{ x, y }, { x: x - 1, y }, { x: x - 2, y }]
  const saved = api.load()
  return { snake, dir: 'right', food: place(snake, width, height, random), score: 0, best: saved ? saved.best : 0, over: false }
}

export function update(state, input, dt, api) {
  if (state.over) return input.has('restart') ? init({ width: api.width, height: api.height, random: api.random, api }) : state
  let dir = state.dir
  for (const action of input.actions) {
    const d = DIRS[action]
    const now = DIRS[dir]
    if (d && !(d[0] === -now[0] && d[1] === -now[1])) dir = action
  }
  const head = { x: state.snake[0].x + DIRS[dir][0], y: state.snake[0].y + DIRS[dir][1] }
  const eats = head.x === state.food.x && head.y === state.food.y
  const body = eats ? state.snake : state.snake.slice(0, -1)
  const hit = head.x < 0 || head.y < 1 || head.x >= api.width || head.y >= api.height || body.some(s => s.x === head.x && s.y === head.y)
  if (hit) {
    if (state.score > state.best) api.save({ best: state.score })
    return { ...state, dir, over: true, best: Math.max(state.best, state.score) }
  }
  const snake = [head, ...body]
  return { ...state, dir, snake, score: state.score + (eats ? 1 : 0), food: eats ? place(snake, api.width, api.height, api.random) : state.food }
}

export function draw(state, frame) {
  frame.text(0, 0, `Score ${state.score}  Best ${state.best}`, { color: 'muted' })
  frame.put(state.food.x, state.food.y, '*', { color: 'error', bold: true })
  state.snake.forEach((s, i) => frame.put(s.x, s.y, i === 0 ? '@' : 'o', { color: 'success', bold: i === 0 }))
  if (state.over) {
    frame.center(Math.floor(frame.height / 2) - 1, ' GAME OVER ', { inverse: true })
    frame.center(Math.floor(frame.height / 2) + 1, 'press r to restart', { color: 'muted' })
  }
}
/* @arkzen:term:view:ts:snake:end */
