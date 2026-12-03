// Generated support code: the grid of characters a game draws on.

/** How a cell looks. A color is a theme role (success), a palette name, an ANSI name (red, bright-blue) or a hex value. */
export interface CellStyle {
  color?: string
  bold?: boolean
  dim?: boolean
  inverse?: boolean
  underline?: boolean
}

export interface Cell {
  char: string
  style?: CellStyle
}

export class Frame {
  readonly width: number
  readonly height: number
  /** Whether box() draws with plain + - | characters. */
  readonly ascii: boolean
  private cells: Cell[][]

  constructor(width: number, height: number, ascii = false) {
    this.width = Math.max(0, Math.floor(width))
    this.height = Math.max(0, Math.floor(height))
    this.ascii = ascii
    this.cells = []
    this.clear()
  }

  /** Empties the grid, or fills it with one character. */
  clear(char = ' ', style?: CellStyle): void {
    this.cells = Array.from({ length: this.height }, () => Array.from({ length: this.width }, () => ({ char, style })))
  }

  /** Puts one character. Anything outside the grid is ignored. */
  put(x: number, y: number, char: string, style?: CellStyle): void {
    const ix = Math.floor(x), iy = Math.floor(y)
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height || char === '') return
    this.cells[iy][ix] = { char: Array.from(char)[0], style }
  }

  /** Writes text from a position to the right. What does not fit is cut off. */
  text(x: number, y: number, text: string, style?: CellStyle): void {
    let col = Math.floor(x)
    for (const char of text) this.put(col++, y, char, style)
  }

  /** Writes text centered on a row. */
  center(y: number, text: string, style?: CellStyle): void {
    this.text(Math.floor((this.width - Array.from(text).length) / 2), y, text, style)
  }

  fill(x: number, y: number, w: number, h: number, char = ' ', style?: CellStyle): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(x + i, y + j, char, style)
  }

  /** A rectangle outline. */
  box(x: number, y: number, w: number, h: number, style?: CellStyle): void {
    if (w < 2 || h < 2) return
    const [tl, tr, bl, br, hz, vt] = this.ascii ? ['+', '+', '+', '+', '-', '|'] : ['┌', '┐', '└', '┘', '─', '│']
    this.put(x, y, tl, style); this.put(x + w - 1, y, tr, style)
    this.put(x, y + h - 1, bl, style); this.put(x + w - 1, y + h - 1, br, style)
    for (let i = 1; i < w - 1; i++) { this.put(x + i, y, hz, style); this.put(x + i, y + h - 1, hz, style) }
    for (let j = 1; j < h - 1; j++) { this.put(x, y + j, vt, style); this.put(x + w - 1, y + j, vt, style) }
  }

  /** What is at a position, for tests and for games that read the screen back. */
  at(x: number, y: number): Cell | undefined {
    return this.cells[Math.floor(y)]?.[Math.floor(x)]
  }

  /** The grid as plain text, one string per row. */
  lines(): string[] {
    return this.cells.map(row => row.map(c => c.char).join(''))
  }

  /** Each row as runs of cells that share a style, which is how it is drawn. */
  runs(): { text: string; style?: CellStyle }[][] {
    return this.cells.map(row => {
      const runs: { text: string; style?: CellStyle }[] = []
      for (const cell of row) {
        const last = runs[runs.length - 1]
        if (last && sameStyle(last.style, cell.style)) last.text += cell.char
        else runs.push({ text: cell.char, style: cell.style })
      }
      return runs
    })
  }

  /** A copy, so an overlay can be drawn without changing the game's own frame. */
  copy(): Frame {
    const next = new Frame(this.width, this.height, this.ascii)
    next.cells = this.cells.map(row => row.map(c => ({ ...c })))
    return next
  }
}

function sameStyle(a?: CellStyle, b?: CellStyle): boolean {
  return (a?.color ?? '') === (b?.color ?? '') && !!a?.bold === !!b?.bold && !!a?.dim === !!b?.dim && !!a?.inverse === !!b?.inverse && !!a?.underline === !!b?.underline
}
