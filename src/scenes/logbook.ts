import { C, CELL, drawText, type Direction } from 'zx-kit'
import type { Logbook, LogbookData } from '../game/logbook.ts'
import { storedRuns, historicalRuns, type RunRecord } from '../game/hiscore.ts'
import { ALBUM, POSTCARDS, type Postcard } from '../game/postcards.ts'
import { STAMPS, STAMP_IDS } from '../game/stamps.ts'
import { formatSeedRoute } from '../game/seed.ts'
import { drawPostcard } from '../render/postcards.ts'
import { center, pageHeader, pageFooter } from './menuScreen.ts'

const PAGES = ['DRIVER', 'STAMPS', 'ALBUM', 'ROUTES', 'SCORES'] as const
const ROUTE_ROWS = 13

function summary(ctx: CanvasRenderingContext2D, log: Logbook, seed: number): void {
  const d = log.data
  const km = (distance: number) => (distance / 1000).toFixed(2) + ' KM'
  const rows = [
    ['TOTAL', km(d.totalM)],
    ['LONGEST', km(d.longestM)],
    ['DELIVERIES', String(d.deliveries)],
    ['STAMPS', d.stamps.length + ' / ' + STAMP_IDS.length],
    ['PICTURES', d.cards.length + ' / ' + ALBUM.length],
  ] as const
  rows.forEach(([label, value], i) => {
    const y = (4 + 2 * i) * CELL
    drawText(ctx, label, 2 * CELL, y, C.WHITE)
    drawText(ctx, value, (30 - value.length) * CELL, y, C.B_YELLOW)
  })
  center(ctx, 'ROUTE  ' + formatSeedRoute(seed), 15, C.B_CYAN)
  center(ctx, 'SEED ' + seed, 16, C.WHITE)
  center(ctx, 'PERSONAL BEST  ' + (d.routes[seed] ?? '---'), 18, C.B_GREEN)
  if (log.temporary) center(ctx, 'STORAGE OFF - SESSION ONLY', 20, C.B_RED)
}

function stamps(ctx: CanvasRenderingContext2D, d: LogbookData): void {
  STAMP_IDS.forEach((id, i) => {
    const { title, condition } = STAMPS[id]
    const earned = d.stamps.includes(id)
    const y = (4 + i * 3) * CELL
    drawText(ctx, earned ? ' * ' : '[ ]', 2 * CELL, y,
      earned ? C.BLACK : C.CYAN, earned ? C.B_GREEN : C.BLACK)
    drawText(ctx, title, 6 * CELL, y, earned ? C.B_YELLOW : C.WHITE)
    drawText(ctx, condition, 2 * CELL, y + CELL, earned ? C.B_WHITE : C.CYAN)
  })
}

function gallery(ctx: CanvasRenderingContext2D, d: LogbookData, selected: Postcard): void {
  ALBUM.forEach((id, i) => {
    const open = d.cards.includes(id)
    const { km, title } = POSTCARDS[id]
    const y = (4 + i) * CELL
    const label = (km === null ? 'END' : km + ' KM').padEnd(8) + title
    if (id === selected) drawText(ctx, '>', CELL, y, C.B_YELLOW)
    drawText(ctx, label, 3 * CELL, y, id === selected ? C.B_YELLOW : open ? C.B_WHITE : C.WHITE)
    drawText(ctx, open ? ' * ' : '[ ]', 27 * CELL, y, open ? C.BLACK : C.CYAN, open ? C.B_GREEN : C.BLACK)
  })
  center(ctx, d.cards.includes(selected) ? 'ENTER TO VIEW' : 'LOCKED', 19, C.B_GREEN)
  center(ctx, 'UP / DOWN TO SELECT', 20, C.WHITE)
}

function records(ctx: CanvasRenderingContext2D, runs: RunRecord[], archive: RunRecord[]): void {
  for (const [index, table] of [runs, archive].entries()) {
    const row = 4 + index * 8
    center(ctx, index === 0 ? 'NORTHERN LIGHTS' : 'HISTORICAL', row, C.B_YELLOW)
    if (!table.length) center(ctx, 'NO RUNS YET', row + 3, C.WHITE)
    table.forEach(({ score, seed }, i) => {
      const line = `${i + 1} ${String(score).padStart(8)}  SEED ${seed}`
      drawText(ctx, line, 2 * CELL, (row + 2 + i) * CELL, i === 0 ? C.B_YELLOW : C.WHITE)
    })
  }
}

/** Navigation belongs to this view. The containing menu owns keyboard edges. */
export function createLogbookView(log: Logbook, seed: number) {
  const d = log.data
  const runs = storedRuns()
  const archive = historicalRuns()
  const routes = Object.entries(d.routes).sort((a, b) => b[1] - a[1])
  let page = 0
  let selected = d.cards[0] ?? ALBUM[0]!
  let viewing = false
  let offset = 0

  return {
    /** True when the player wants to return to the title. */
    update(dir: Direction | null, enter: boolean, back: boolean): boolean {
      const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0
      const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0
      if (viewing) {
        const { cards } = d
        selected = cards[(cards.indexOf(selected) + dx + cards.length) % cards.length]!
        if (enter || back) viewing = false
        return false
      }
      if (back) return true
      page = (page + dx + PAGES.length) % PAGES.length
      if (PAGES[page] === 'ALBUM') {
        selected = ALBUM[(ALBUM.indexOf(selected) + dy + ALBUM.length) % ALBUM.length]!
        if (enter) viewing = d.cards.includes(selected)
      } else if (PAGES[page] === 'ROUTES') {
        offset = Math.max(0, Math.min(routes.length - ROUTE_ROWS, offset + dy))
      }
      return false
    },

    render(ctx: CanvasRenderingContext2D) {
      if (viewing) return drawPostcard(ctx, selected)
      const title = PAGES[page]!
      pageHeader(ctx, 'LOGBOOK', `${title}  ${page + 1}/${PAGES.length}`)
      switch (title) {
        case 'DRIVER': summary(ctx, log, seed); break
        case 'STAMPS': stamps(ctx, d); break
        case 'ALBUM': gallery(ctx, d, selected); break
        case 'ROUTES':
          center(ctx, 'SEED            BEST SCORE', 4, C.B_YELLOW)
          if (!routes.length) center(ctx, 'NO RUNS YET', 12, C.WHITE)
          routes.slice(offset, offset + ROUTE_ROWS).forEach(([id, score], i) => {
            const line = id.padEnd(14) + String(score).padStart(12)
            drawText(ctx, line, 3 * CELL, (6 + i) * CELL, id === String(seed) ? C.B_GREEN : C.WHITE)
          })
          if (routes.length > ROUTE_ROWS) center(ctx, 'UP / DOWN TO SCROLL', 20, C.WHITE)
          break
        case 'SCORES': records(ctx, runs, archive)
      }
      pageFooter(ctx, '< > PAGES     ESC BACK')
    },
  }
}
