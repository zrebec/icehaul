import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RunStats } from '../runStats.ts'
import { openLogbook } from '../logbook.ts'

const key = 'zxkit:iceroads-logbook:default'
const first: RunStats = {
  seed: 42, distance: 5000.4, deliveries: 1, elapsedMs: 300000,
  canisters: 2, score: 1200, stamps: ['first', 'eco'],
  driving: { topKph: 70, fuelUsed: 1.32, overtakes: 0, riskiest: null },
  maneuvers: { best: null, passes: 0, follows: 0 },
}

beforeEach(() => localStorage.clear())
afterEach(() => { vi.restoreAllMocks() })

describe('the driver logbook', () => {
  it('saves at the depot and settles only the remainder at the next depot and at a crash', () => {
    const save = openLogbook().startRun()
    save(first)
    expect(openLogbook().data).toEqual({
      totalM: 5000.4, longestM: 5000.4, deliveries: 1, stamps: ['first', 'eco'],
      cards: ['last-bend'], routes: { 42: 1200 },
    })
    save(first)
    const second = { ...first, distance: 10000, deliveries: 2, score: 3000 }
    save(second)
    expect(save({ ...second, reason: 'crash', distance: 14700 })).toEqual({ best: 3000, newBest: true })
    expect(openLogbook().data).toEqual({
      totalM: 14700, longestM: 14700, deliveries: 2, stamps: ['first', 'eco'],
      cards: ['last-bend', 'the-crossing', 'recovery'], routes: { 42: 3000 },
    })
  })

  it('counts later runs on the same road, keeps ties and never awards a loss for ESC', () => {
    const log = openLogbook()
    log.startRun()({ ...first, reason: 'quit' })
    expect(log.startRun()({ ...first, reason: 'quit' })).toEqual({ best: 1200, newBest: false })
    expect(log.startRun()({ ...first, score: 800, reason: 'timeout' })).toEqual({ best: 1200, newBest: false })
    expect(log.data.totalM).toBeCloseTo(15001.2)
    expect(log.data.longestM).toBe(5000.4)
    expect(log.data.cards).toEqual(['last-bend', 'closed'])
    expect(log.data.stamps).toEqual(['first', 'eco'])
  })

  it('keeps individual route records beyond the top five, including seed zero', () => {
    const log = openLogbook()
    for (let seed = 0; seed < 8; seed++) log.startRun()({ ...first, seed, score: seed + 1 })
    expect(Object.keys(openLogbook().data.routes)).toHaveLength(8)
    expect(log.data.routes[0]).toBe(1)
    expect(localStorage.length).toBe(1)
  })

  it('merges two tabs without overwriting a delivery by another driver', () => {
    const saveA = openLogbook().startRun()
    const saveB = openLogbook().startRun()
    saveA(first)
    saveB({ ...first, seed: 3, reason: 'fuel' })
    saveA({ ...first, distance: 5250, reason: 'offroad' })
    expect(openLogbook().data).toMatchObject({
      totalM: 10250.4, longestM: 5250, deliveries: 2, routes: { 3: 1200, 42: 1200 },
      cards: ['last-bend', 'recovery', 'empty'],
    })
  })

  it('rebases outstanding checkpoints on another tab without adding either distance twice', () => {
    const tab = openLogbook()
    const save = tab.startRun()
    save(first)
    const quota = () => { throw new DOMException('Full', 'QuotaExceededError') }
    const writes = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(quota)
    save({ ...first, deliveries: 2, distance: 10000, score: 2550, stamps: ['pass'] })
    expect(tab.temporary).toBe(true)
    const other = openLogbook()
    other.startRun()({ ...first, distance: 250, deliveries: 0, seed: 77, score: 20, stamps: ['ice'], reason: 'crash' })
    writes.mockImplementationOnce(quota)
    save({ ...first, deliveries: 2, distance: 10050, score: 2560 })
    expect(tab.data.totalM).toBeCloseTo(10300)
    expect(tab.data.routes).toEqual({ 42: 2560, 77: 20 })
    other.startRun()({ ...first, distance: 5100, score: 3000, reason: 'fuel' })
    expect(save({ ...first, deliveries: 2, distance: 10100, score: 2570, reason: 'timeout' }))
      .toEqual({ best: 3000, newBest: false })
    expect(tab.temporary).toBe(false)
    const stored = openLogbook().data
    expect(stored.totalM).toBeCloseTo(15450)
    expect(stored.longestM).toBe(10100)
    expect(stored.deliveries).toBe(3)
    expect(stored.routes).toEqual({ 42: 3000, 77: 20 })
    expect(stored.stamps).toEqual(['first', 'ice', 'pass', 'eco'])
    expect(stored.cards).toEqual(['last-bend', 'the-crossing', 'recovery', 'empty', 'closed'])
  })

  it('never retries over a newer save format written during a quota failure', () => {
    const tab = openLogbook()
    const save = tab.startRun()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })
    save(first)
    const future = '{"version":9,"timestamp":0,"data":{"new":true}}'
    localStorage.setItem(key, future)
    save({ ...first, distance: 5100, reason: 'offroad' })
    expect(localStorage.getItem(key)).toBe(future)
    expect(tab.temporary).toBe(true)
    expect(tab.data.totalM).toBeCloseTo(5100)
    expect(tab.data.cards).toEqual(['last-bend', 'recovery'])
  })

  it('recovers valid fields, ignores foreign ids and drops invalid counts and seeds', () => {
    localStorage.setItem(key, JSON.stringify({ version: 1, timestamp: 0, data: {
      totalM: -1, longestM: 'x', deliveries: 1.5, cards: ['empty', 'empty', 'constructor', null],
      stamps: ['ice', 'ice', 'unknown'], routes: { 0: 140, '01': 7, '-1': 3, foo: 44, 99: '10', 23: -1 },
    } }))
    expect(openLogbook().data).toEqual({
      totalM: 0, longestM: 0, deliveries: 0, stamps: ['ice'], cards: ['empty'], routes: { 0: 140 },
    })
    for (const raw of ['{', 'null', '{"version":1,"timestamp":0,"data":null}']) {
      localStorage.setItem(key, raw)
      expect(openLogbook().data.cards).toEqual([])
    }
  })

  it('keeps the session playable if localStorage cannot be read or written', () => {
    const fail = () => { throw new DOMException('Denied', 'SecurityError') }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(fail)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(fail)
    const log = openLogbook()
    log.startRun()({ ...first, reason: 'fuel' })
    expect(log.temporary).toBe(true)
    expect(log.data.cards).toEqual(['last-bend', 'empty'])
  })

  it('keeps an unsaved delivery if the quota is exceeded, and preserves a newer format', () => {
    const log = openLogbook()
    const save = log.startRun()
    save(first)
    const fail = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Full', 'QuotaExceededError') })
    save({ ...first, deliveries: 2, distance: 10000 })
    expect(log.temporary).toBe(true)
    expect(log.data.deliveries).toBe(2)
    fail.mockRestore()
    save({ ...first, deliveries: 2, distance: 10200, reason: 'crash' })
    expect(openLogbook().data.totalM).toBe(10200)
    const future = '{"version":9,"timestamp":0,"data":{}}'
    localStorage.setItem(key, future)
    const older = openLogbook()
    older.startRun()(first)
    expect(older.temporary).toBe(true)
    expect(localStorage.getItem(key)).toBe(future)
  })
})
