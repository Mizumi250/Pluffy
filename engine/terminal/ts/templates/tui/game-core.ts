// Generated support code: runs a game's init, update and draw. No terminal or React in here.
import { bindings, normalizeKey } from './keys.js'
import type { KeymapDef } from './keys.js'
import { Frame } from './frame.js'
import { pickSeed, seeded } from './random.js'
import type { LoopDef } from './types.js'

/** What update receives about the keys pressed since the last update. */
export interface GameInput {
  /** Key names such as "up", "space", "a", in the order they were pressed. */
  keys: string[]
  /** The keymap actions those keys are bound to (up, down, restart...). quit and pause are handled for you. */
  actions: string[]
  has(action: string): boolean
  pressed(key: string): boolean
}

export interface GameApi {
  /** The playfield, in cells. */
  width: number
  height: number
  /** Numbers in [0, 1), from the loop's seed. */
  random(): number
  /** Ends the game with an exit code. */
  quit(code?: number): void
  /** Keeps a value in the loop's save_file, and reads it back. They throw if the loop has no save_file. */
  save(value: unknown): void
  load(): unknown
  /** How many updates have run. */
  ticks: number
}

export interface GameSetup {
  width: number
  height: number
  random(): number
  api: GameApi
}

/** The three functions a term:view with kind: loop exports. */
export interface GameModule {
  init(setup: GameSetup): any
  /** Returns the next state. Returning nothing keeps the state you changed in place. */
  update(state: any, input: GameInput, dt: number, api: GameApi): any
  draw(state: any, frame: Frame): void
}

export interface SessionOptions {
  loop: LoopDef
  module: GameModule
  keymaps: KeymapDef[]
  width: number
  height: number
  ascii?: boolean
  store?: { load(): unknown; save(value: unknown): void }
}

export class GameSession {
  readonly width: number
  readonly height: number
  readonly api: GameApi
  state: any
  paused = false
  /** Null while the game is running. */
  quitCode: number | null = null
  private readonly opts: SessionOptions
  private readonly binds: Map<string, string>
  private readonly pauseKey: string | null
  private queued: { key: string; action: string | undefined }[] = []

  constructor(opts: SessionOptions) {
    this.opts = opts
    this.width = Math.max(1, Math.floor(opts.width))
    this.height = Math.max(1, Math.floor(opts.height))
    this.binds = bindings(opts.keymaps, [opts.loop.name, 'global'])
    this.pauseKey = opts.loop.pauseKey ? normalizeKey(opts.loop.pauseKey) : null
    const random = seeded(pickSeed(opts.loop.seed))
    const session = this
    this.api = {
      width: this.width,
      height: this.height,
      random,
      ticks: 0,
      quit: (code = 0) => { session.quitCode = code },
      save: value => {
        if (!opts.store) throw new Error(`the loop "${opts.loop.name}" has no save_file, so there is nowhere to save`)
        opts.store.save(value)
      },
      load: () => {
        if (!opts.store) throw new Error(`the loop "${opts.loop.name}" has no save_file, so there is nothing to load`)
        return opts.store.load()
      },
    }
    this.state = opts.module.init({ width: this.width, height: this.height, random, api: this.api })
  }

  /** A key was pressed. quit and pause act at once, everything else waits for the next update. */
  press(key: string): void {
    if (this.quitCode !== null) return
    const action = this.binds.get(key)
    if (action === 'quit') { this.quitCode = 0; return }
    if (action === 'pause' || (this.pauseKey !== null && key === this.pauseKey)) { this.paused = !this.paused; return }
    if (!this.paused) this.queued.push({ key, action })
  }

  /** One update. dt is in seconds. Nothing happens while paused or after quit. */
  tick(dt: number): void {
    if (this.paused || this.quitCode !== null) return
    const taken = this.opts.loop.input === 'poll' ? this.queued.slice(-1) : this.queued
    this.queued = []
    const keys = taken.map(q => q.key)
    const actions = taken.map(q => q.action).filter((a): a is string => a !== undefined)
    const input: GameInput = { keys, actions, has: a => actions.includes(a), pressed: k => keys.includes(k) }
    this.api.ticks++
    const next = this.opts.module.update(this.state, input, dt, this.api)
    if (next !== undefined) this.state = next
  }

  /** The time to hand to update: fixed, or the real elapsed time with a ceiling so a stall does not skip ahead. */
  step(elapsedSeconds: number): number {
    return this.opts.loop.fixedTimestep ? 1 / this.opts.loop.tickRate : Math.min(Math.max(elapsedSeconds, 0), 0.25)
  }

  /** The current picture. While paused it says so. */
  draw(): Frame {
    const frame = new Frame(this.width, this.height, this.opts.ascii)
    this.opts.module.draw(this.state, frame)
    if (this.paused) frame.center(Math.floor(this.height / 2), ' PAUSED ', { inverse: true })
    return frame
  }
}
