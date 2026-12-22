import { beforeEach, describe, expect, it, vi } from 'vitest'
import { bestLine, createGameOverScene } from '../gameover.ts'
import type { RunSummary } from '../../game/runStats.ts'

const lines = vi.hoisted(() => [] as string[])
const art = vi.hoisted(() => [] as string[])
vi.mock('../../render/postcards.ts', () => ({
  drawPostcard: (_: unknown, id: string) => art.push(id),
}))
const ctx = { fillRect: () => undefined } as unknown as CanvasRenderingContext2D
const input = vi.hoisted(() => ({ anyKey: false, dir: null as 'right' | 'left' | null }))

vi.mock('zx-kit', async (importOriginal) => {
  const actual = await importOriginal<typeof import('zx-kit')>()
  return {
    ...actual,
    consumeAnyKey: () => {
      const k = input.anyKey
      input.anyKey = false
      return k
    },
    resetInput: vi.fn(),
    tickMovement: () => input.dir,
    drawText: (_: unknown, text: string) => lines.push(text),
    drawTextCentered: (_: unknown, text: string) => lines.push(text),
  }
})

beforeEach(() => {
  lines.length = art.length = 0
  input.dir = null
  input.anyKey = false
})

const BEST = { name: 'DRIVER', score: 1500, seed: 20_261_104 }

describe('game over — the best-run line', () => {
  it('announces a new best', () => {
    expect(bestLine({ newBest: true, rank: 1, best: BEST })).toBe('NEW BEST SCORE!')
  })

  it('shows the best this run did not beat, with its seed', () => {
    expect(bestLine({ newBest: false, rank: 2, best: BEST })).toBe('BEST: 1500  SEED 20261104')
  })

  it('says nothing before anything has been stored', () => {
    expect(bestLine({ newBest: false, rank: null, best: null })).toBeNull()
  })

  it('fits the 32-column screen even for the largest seed', () => {
    const line = bestLine({ newBest: false, rank: null, best: { ...BEST, score: 999_999, seed: 0xffff_ffff } })!
    expect(line.length).toBeLessThanOrEqual(32)
  })
})

describe('game over — leaving the screen', () => {
  const STATS: RunSummary = {
    driving: { topKph: 70, fuelUsed: 1.32, overtakes: 0, riskiest: null },
    stamps: ['first', 'follow'], deliveries: 1, maneuvers: { follows: 1, passes: 0, best: 'follow' },
    distance: 5200, elapsedMs: 480_000, canisters: 3, score: 1500, reason: 'fuel', seed: 42,
  }
  const OUTCOME = { newBest: true, rank: 1, best: BEST }

  it('ignores keys during the guard, so the last steering input cannot skip the results', () => {
    const onContinue = vi.fn()
    const scene = createGameOverScene(STATS, OUTCOME, onContinue)

    input.anyKey = true
    scene.update(1000)
    scene.update(600)
    expect(onContinue).not.toHaveBeenCalled()
  })

  it.each(['crash', 'offroad', 'timeout', 'fuel'] as const)(
    'holds %s results indefinitely until a fresh Enter, even across a slow reveal frame', reason => {
      const onContinue = vi.fn()
      const scene = createGameOverScene({ ...STATS, reason }, OUTCOME, onContinue)
      const enter = (repeat = false) => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat }))
      scene.onEnter?.(null)
      try {
        scene.update(1490)
        enter()
        input.anyKey = true
        scene.update(50)
        enter(true)
        scene.update(60000)
        expect(onContinue).not.toHaveBeenCalled()
        for (const key of [' ', 'a', 'd', 'f', 'Escape', 'p', 'Shift']) {
          window.dispatchEvent(new KeyboardEvent('keydown', { key }))
          input.anyKey = true
          scene.update(16)
        }
        expect(onContinue).not.toHaveBeenCalled()
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter' }))
        enter()
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter' }))
        scene.update(16)
        enter()
        scene.update(16)
        expect(onContinue).toHaveBeenCalledOnce()
      } finally { scene.onExit?.(null) }
    },
  )

  it('reveals the intact picture, then shows the gap, route best, maneuver and earned stamps', () => {
    const onContinue = vi.fn()
    const scene = createGameOverScene({ ...STATS, distance: 14700, deliveries: 2 },
      OUTCOME, onContinue, { best: 1750, newBest: false })
    scene.render(ctx)
    expect(art).toEqual(['empty'])
    expect(lines).toHaveLength(0)
    scene.update(1600)
    scene.render(ctx)
    expect(lines.join(' ')).toContain('300 M')
    expect(lines.join(' ')).toContain('1750')
    expect(lines.join(' ')).toContain('STEADY HAND')
    expect(lines.join(' ')).toContain('2 LOADS')
    input.anyKey = true
    input.dir = 'right'
    scene.update(16)
    scene.render(ctx)
    expect(lines.join(' ')).toContain('FIRST DELIVERY')
    expect(onContinue).not.toHaveBeenCalled()
  })

  it('leaves time, speed, fuel, passes and the reason for the tightest pass together after a crash', () => {
    const scene = createGameOverScene({
      ...STATS, reason: 'crash', seed: 1327161,
      driving: { topKph: 89.9, fuelUsed: 1.455, overtakes: 4, riskiest: {
        distanceM: 3812, type: 'car', hazard: { kind: 'behind', metres: 5.2, safeM: 20 },
      } },
    }, OUTCOME, vi.fn())
    scene.update(1500)
    scene.update(90000)
    scene.render(ctx)
    const page = lines.join(' ')
    for (const label of ['COLLISION', '5.200 KM', '1 LOAD', 'SEED 1327161', '08:00',
      'TOP 90 KM/H', 'AVG 39 KM/H', 'CANS 3', 'FUEL USED 145.5%', 'PASSED 4', 'CLEAN 0',
      'FOLLOW 1', 'RISKIEST PASS', 'CAR 3.812 KM', 'DANGER', 'REAR GAP 5.2 M', 'ENTER MENU']) {
      expect(page).toContain(label)
    }
  })

  it('keeps shortfalls under a metre visible and all text inside the ZX grid', () => {
    const scene = createGameOverScene({
      ...STATS, distance: 99999.91, deliveries: 19, reason: 'crash', seed: 0xffff_ffff,
      score: 999999, stamps: ['first', 'ice', 'pass', 'follow', 'eco', 'club'],
    }, OUTCOME, vi.fn(), { best: 999999, newBest: true })
    scene.update(1600)
    for (let i = 0; i < 4; i++) {
      scene.render(ctx)
      input.anyKey = true
      input.dir = 'right'
      scene.update(16)
    }
    expect(art).toContain('recovery')
    expect(lines.join(' ')).toContain('1 M')
    expect(lines.join(' ')).toContain('50 KM CLUB')
    expect(lines.join(' ')).toContain('4294967295')
    for (const line of lines) expect(line).toMatch(/^[ -~]{0,32}$/)
  })
})
