import { C, CELL, drawText, type SpectrumColor } from 'zx-kit'
import { COLS, GAME_WIDTH } from '../config.ts'
import { createMenuInput } from './menuInput.ts'

/** Hold the picture first, then leave every page in place for a photograph.
 * An Enter from the reveal, even on its last frame, cannot dismiss the report. */
export function createReportPages<T extends string>(
  pages: readonly T[], revealMs: number, advance: () => void,
) {
  const input = createMenuInput()
  let elapsed = 0
  let page = 0
  let done = false
  return {
    open() { input.open(true) },
    close: input.close,
    get current() { return elapsed < revealMs ? null : pages[page]! },
    update(dt: number) {
      const { enter, dir, key } = input.read(dt)
      if (elapsed < revealMs) {
        elapsed += dt
        return
      }
      if (done) return
      if (enter) {
        done = true
        advance()
      } else if (key && dir) {
        const step = dir === 'left' || dir === 'up' ? -1 : 1
        page = (page + step + pages.length) % pages.length
      }
    },
  }
}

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
