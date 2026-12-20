import { C, CELL, drawText, type SpectrumColor } from 'zx-kit'
import { COLS, GAME_WIDTH } from '../config.ts'

/** Text occupies whole attribute cells, with the drawing visible between the strips. */
export function reportPanel(
  ctx: CanvasRenderingContext2D, title: string, distance: string, paper: SpectrumColor,
): void {
  drawText(ctx, (' ' + title).padEnd(COLS - distance.length - 1) + distance + ' ', 0, 0, C.BLACK, paper)
  ctx.fillStyle = C.BLACK
  ctx.fillRect(0, 18 * CELL, GAME_WIDTH, 6 * CELL)
}

export function reportLine(
  ctx: CanvasRenderingContext2D, row: number, left: string, right: string, ink: SpectrumColor,
): void {
  const width = left.length + right.length <= COLS - 3 ? COLS - 2 : COLS
  const gap = Math.max(1, width - left.length - right.length)
  const text = left + ' '.repeat(gap) + right
  drawText(ctx, text, (width === COLS ? 0 : CELL), row * CELL, ink, C.BLACK)
}
