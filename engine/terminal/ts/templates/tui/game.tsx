// Generated support code: shows a game session in the terminal, with a timer and the keyboard.
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Box, Text, useApp, useInput, useWindowSize } from 'ink'
import { bindings, keyFor, keyName, splitInput } from './keys.js'
import { borderStyle, cellProps, colorEnabled, resolveRole } from './theme.js'
import type { ThemeDef, ThemeOptions } from './theme.js'
import type { GameSession } from './game-core.js'
import type { LoopDef, ProjectDef } from './types.js'
import type { KeymapDef } from './keys.js'
import { fit } from './layout.js'

export interface GameAppProps {
  session: GameSession
  loop: LoopDef
  project: ProjectDef
  keymaps: KeymapDef[]
  theme: ThemeDef
  themeOptions: ThemeOptions
}

export function GameApp({ session, loop, project, keymaps, theme, themeOptions }: GameAppProps) {
  const { exit } = useApp()
  const { columns: W, rows: H } = useWindowSize()
  const [, render] = useState(0)
  const last = useRef(Date.now())
  const failed = useRef<Error | null>(null)
  const binds = useMemo(() => bindings(keymaps, [loop.name, 'global']), [])

  const tooSmall = W < session.width + 2 || H < session.height + 4

  const finish = () => {
    if (failed.current) exit(failed.current)
    else {
      if (session.quitCode) process.exitCode = session.quitCode
      exit()
    }
  }

  useInput((input, key) => {
    for (const piece of splitInput(input, key)) session.press(keyName(piece.input, piece.key))
    if (session.quitCode !== null) finish()
    else render(n => n + 1)
  })

  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now()
      const elapsed = (now - last.current) / 1000
      last.current = now
      try {
        if (!tooSmall) session.tick(session.step(elapsed))
      } catch (error) {
        failed.current = error instanceof Error ? error : new Error(String(error))
        finish()
        return
      }
      if (session.quitCode !== null) { finish(); return }
      render(n => n + 1)
    }, Math.max(1, Math.round(1000 / loop.tickRate)))
    return () => clearInterval(timer)
  }, [tooSmall])

  const ascii = project.unicode === 'ascii'
  const border = borderStyle(theme, project.unicode)
  const borderColor = colorEnabled(themeOptions) ? resolveRole(theme, 'border', themeOptions).color : undefined
  const title = project.title ?? project.name
  const hint = [keyFor(binds, 'pause') ? `${keyFor(binds, 'pause')} pause` : session.paused ? null : null, keyFor(binds, 'quit') ? `${keyFor(binds, 'quit')} quit` : null].filter(Boolean).join('  ')

  if (tooSmall) {
    return <Text>{`Terminal too small: ${session.width + 2}x${session.height + 4} needed, this is ${W}x${H}. Enlarge it, or press ${keyFor(binds, 'quit') ?? 'ctrl+c'} to quit.`}</Text>
  }

  const frame = session.draw()
  const left = ' '.repeat(Math.max(0, Math.floor((W - session.width - 2) / 2)))
  return (
    <Box flexDirection="column" width={W} height={H}>
      <Text {...(colorEnabled(themeOptions) ? cellProps(theme, { color: 'primary' }, themeOptions) : { bold: true })} wrap="truncate">{fit(left + title, W)}</Text>
      <Box marginLeft={left.length} borderStyle={border} borderColor={borderColor} width={session.width + 2} height={session.height + 2} flexDirection="column">
        {frame.runs().map((runs, y) => (
          <Text key={y} wrap="truncate">
            {runs.map((run, i) => <Text key={i} {...cellProps(theme, run.style, themeOptions)}>{run.text}</Text>)}
          </Text>
        ))}
      </Box>
      <Text dimColor wrap="truncate">{fit(left + hint, W)}</Text>
    </Box>
  )
}
