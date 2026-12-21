import { C, CELL, drawText, setupCanvas, type SpectrumColor } from 'zx-kit'
import { CANVAS_SCALE, COLS, GAME_HEIGHT, GAME_WIDTH } from '../config.ts'
import { createMenuInput } from './menuInput.ts'
import { colorBars } from './menuScreen.ts'

interface Report<T extends string> {
  pages: readonly T[]
  revealMs: number
  seed: number
  distanceM: number
  draw(ctx: CanvasRenderingContext2D, page: T | null): void
  advance(): void
}

/** Hold the picture first, then leave every page in place for a photograph.
 * An Enter from the reveal, even on its last frame, cannot dismiss the report. */
export function createReportPages<T extends string>(view: Report<T>) {
  const input = createMenuInput()
  let elapsed = 0
  let page = 0
  let done = false
  const current = () => elapsed < view.revealMs ? null : view.pages[page]!

  function save(event: KeyboardEvent): void {
    if (event.key.toLowerCase() !== 's' || event.repeat || event.isComposing ||
      event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
    const name = current()
    if (!name || done) return
    // Draw the same frozen figures offscreen, without CRT stripes or controls.
    // The full picture stays pixel-exact all the way to its last row.
    const canvas = document.createElement('canvas')
    const ctx = setupCanvas(canvas, CANVAS_SCALE, GAME_WIDTH, GAME_HEIGHT)
    view.draw(ctx, name)
    if (name !== 'PICTURE') {
      ctx.fillStyle = C.BLACK
      ctx.fillRect(0, 22 * CELL, GAME_WIDTH, 2 * CELL)
      reportLine(ctx, 22, 'ICE HAUL', 'NORTHERN LIGHTS', C.B_CYAN)
      colorBars(ctx, 10, 22)
    }
    const link = document.createElement('a')
    link.download = `ice-haul-${view.seed}-${Math.floor(view.distanceM)}m-${name.toLowerCase()}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  return {
    open() {
      input.open(true)
      window.addEventListener('keydown', save)
    },
    close() {
      window.removeEventListener('keydown', save)
      input.close()
    },
    render(ctx: CanvasRenderingContext2D) {
      const name = current()
      view.draw(ctx, name)
      if (name && name !== 'PICTURE') {
        reportLine(ctx, 22, 'S SAVE PNG', 'ICE HAUL     ', C.CYAN)
        colorBars(ctx, 27, 22)
      }
    },
    update(dt: number) {
      const { enter, dir, key } = input.read(dt)
      if (elapsed < view.revealMs) {
        elapsed += dt
        return
      }
      if (done) return
      if (enter) {
        done = true
        view.advance()
      } else if (key && dir) {
        const step = dir === 'left' || dir === 'up' ? -1 : 1
        page = (page + step + view.pages.length) % view.pages.length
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
