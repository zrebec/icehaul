import { beforeEach, describe, expect, it, vi } from 'vitest'
import { openLogbook } from '../../game/logbook.ts'
import { STAMP_IDS, STAMPS } from '../../game/stamps.ts'
import { createLogbookView } from '../logbook.ts'

const calls = vi.hoisted(() => ({ text: [] as string[], art: [] as string[] }))
vi.mock('zx-kit', async original => {
  const zx = await original<typeof import('zx-kit')>()
  const print = (_: unknown, line: string) => calls.text.push(line)
  return { ...zx, drawText: print, drawTextCentered: print }
})
vi.mock('../../render/postcards.ts', () => ({
  drawPostcard: (_: unknown, id: string) => calls.art.push(id),
}))
const ctx = { fillRect: () => undefined } as unknown as CanvasRenderingContext2D
const run = {
  driving: { topKph: 70, fuelUsed: 1.32, overtakes: 0, riskiest: null },
  deliveries: 1, distance: 5200, elapsedMs: 200000, canisters: 2, score: 4200,
  stamps: [], maneuvers: { best: null, passes: 0, follows: 0 }, seed: 42,
}

beforeEach(() => {
  calls.text = []
  calls.art = []
  localStorage.clear()
})

describe('logbook pages', () => {
  it('explains every stamp while it is still locked and keeps locked cards closed', () => {
    const view = createLogbookView(openLogbook(), 42)
    view.update('right', false, false)
    view.render(ctx)
    for (const id of STAMP_IDS) expect(calls.text).toContain(STAMPS[id].condition)
    view.update('right', false, false)
    expect(view.update(null, true, false)).toBe(false)
    view.render(ctx)
    expect(calls.art).toEqual([])
    expect(view.update(null, false, true)).toBe(true)
  })

  it('opens only owned illustrations, skips locked entries and backs out one level at a time', () => {
    const book = openLogbook()
    book.startRun()({ ...run, reason: 'timeout' })
    const view = createLogbookView(book, 42)
    view.update('right', false, false)
    view.update('right', false, false)
    view.update(null, true, false)
    view.render(ctx)
    view.update('right', false, false)
    view.render(ctx)
    expect(calls.art).toEqual(['last-bend', 'closed'])
    expect(view.update(null, false, true)).toBe(false)
    expect(view.update(null, false, true)).toBe(true)
  })

  it('shows the route best even beyond the leaderboards, and can scroll to every seed', () => {
    const book = openLogbook()
    for (let seed = 0; seed <= 25; seed++) book.startRun()({ ...run, seed, score: 1200 + seed })
    const view = createLogbookView(book, 0)
    view.render(ctx)
    expect(calls.text.join(' ')).toContain('1200')
    view.update('left', false, false)
    view.render(ctx)
    expect(calls.text).toContain('HISTORICAL')
    view.update('left', false, false)
    calls.text = []
    for (let i = 0; i < 30; i++) {
      view.render(ctx)
      view.update('down', false, false)
    }
    for (let i = 0; i <= 25; i++) expect(calls.text.join(' ')).toContain(String(1200 + i))
  })
})
