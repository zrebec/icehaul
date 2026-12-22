import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createSceneManager, currentScene, initInput, pushScene, resetInput, updateScenes,
  consumePause, getCharRow, isHeld, playPattern,
} from 'zx-kit'
import { showDelivery } from '../delivery.ts'
import type { DeliveryReport } from '../../game/runStats.ts'
import { createDriveScene } from '../drive.ts'
import { CRANK_NEEDED_MS } from '../../config.ts'
import { muteEngine, unmuteEngine } from '../../audio/engine.ts'

const printed = vi.hoisted(() => [] as string[])
const art = vi.hoisted(() => [] as string[])
vi.mock('../../render/postcards.ts', () => ({
  drawPostcard: (_: unknown, id: string) => art.push(id),
}))
vi.mock('zx-kit', async original => {
  const zx = await original<typeof import('zx-kit')>()
  return { ...zx, playPattern: vi.fn(), drawText: (_: unknown, text: string) => printed.push(text) }
})
vi.mock('../../audio/engine.ts', () => ({
  muteEngine: vi.fn(), unmuteEngine: vi.fn(), stopEngine: vi.fn(), updateEngine: vi.fn(),
  startEngine: vi.fn(),
}))

const receipt: DeliveryReport = {
  driving: { topKph: 108.7, fuelUsed: 1.357, overtakes: 5, riskiest: {
    distanceM: 52817, type: 'bus', hazard: { kind: 'oncoming', seconds: 1.43 },
  } },
  maneuvers: { best: 'pass', passes: 2, follows: 1 },
  run: {
    distance: 55000.1, deliveries: 11, score: 15345, seed: 534501, elapsedMs: 5400000,
    stamps: ['first', 'club'], canisters: 33, maneuvers: { best: 'pass', passes: 31, follows: 9 },
    driving: { topKph: 117, fuelUsed: 14.233, overtakes: 53, riskiest: {
      distanceM: 11753, type: 'mini', hazard: { kind: 'brake' },
    } },
  },
  index: 11, distanceM: 55000, elapsedMs: 214000, canisters: 3, points: 1490,
  carriedMs: 3710000, nextBudgetMs: 240000, timeLeftMs: 3950000, fuelAdded: 0.41, tank: 1,
}
const ctx = { fillRect: vi.fn(), save: vi.fn(), scale: vi.fn(), restore: vi.fn() } as unknown as CanvasRenderingContext2D
const key = (key: string, type = 'keydown') => window.dispatchEvent(new KeyboardEvent(type, { key }))

beforeEach(() => {
  vi.clearAllMocks()
  initInput()
  resetInput()
  printed.length = art.length = 0
})

describe('depot stop', () => {
  it('reveals the intact cyclic card and the actual refill, balance, carry and next budget', () => {
    const stack = createSceneManager()
    showDelivery(stack, receipt)
    const scene = currentScene(stack)!
    scene.render(ctx)
    expect(art).toEqual(['last-bend'])
    expect(printed).toEqual([])
    key('Enter')
    updateScenes(stack, 50)
    updateScenes(stack, 5000)
    expect(currentScene(stack)).toBe(scene)
    scene.render(ctx)
    const lines = printed.join(' ')
    for (const value of ['LAST BEND', '55 KM', '03:34', '1490', '3', '+41%', '100%', '61:50', '04:00', '65:50', '60 KM']) {
      expect(lines).toContain(value)
    }
    for (const line of printed) expect(line.length).toBeLessThanOrEqual(32)
    printed.length = 0
    key('ArrowRight')
    updateScenes(stack, 16)
    scene.render(ctx)
    expect(printed).toEqual([])
    expect(playPattern).toHaveBeenCalledOnce()
    scene.onExit?.(null)
  })

  it('shows the signed leg first, lets the driver compare the run, then restores the same page', () => {
    const stack = createSceneManager()
    showDelivery(stack, receipt)
    const stop = currentScene(stack)!
    const show = () => {
      printed.length = 0
      stop.render(ctx)
      for (const line of printed) expect(line).toMatch(/^[ -~]{0,32}$/)
      return printed.join(' ')
    }
    const turn = (button: string) => {
      key(button)
      key(button, 'keyup')
      updateScenes(stack, 16)
      return show()
    }
    try {
      updateScenes(stack, 1100)
      const leg = show()
      for (const label of ['LOAD 11', 'SEED 534501', '03:34', 'TOP 109 KM/H', 'AVG 84 KM/H',
        'CANS 3', 'FUEL USED 135.7%', 'PASSED 5', 'CLEAN 2', 'FOLLOW 1',
        'RISKIEST PASS', 'BUS 52.817 KM', 'TIGHT', 'ONCOMING 1.4 S', 'ENTER DRIVE']) {
        expect(leg).toContain(label)
      }
      const total = turn('ArrowLeft')
      for (const label of ['RUN TOTAL', '90:00', 'TOP 117 KM/H', 'AVG 37 KM/H',
        'CANS 33', 'FUEL USED 1423.3%', 'PASSED 53', 'CLEAN 31', 'FOLLOW 9',
        'MINI 11.753 KM', 'DANGER', 'FORCED BRAKING', '15345']) {
        expect(total).toContain(label)
      }
      expect(turn('ArrowRight')).toBe(leg)
      expect(turn('ArrowRight')).toBe('')
      expect(turn('ArrowLeft')).toBe(leg)
      expect(currentScene(stack)).toBe(stop)
    } finally { stop.onExit?.(null) }
  })

  it('exports only the requested page as a PNG and keeps the report open', () => {
    const stack = createSceneManager()
    showDelivery(stack, receipt)
    const stop = currentScene(stack)!
    const files: string[] = []
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      files.push(this.download)
      expect(this.href).toBe('data:image/png;base64,QQ==')
    })
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx)
    const encode = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,QQ==')
    const tap = (button: string) => {
      key(button)
      key(button, 'keyup')
      updateScenes(stack, 16)
    }
    try {
      tap('s')
      updateScenes(stack, 1500)
      for (const modifier of ['metaKey', 'ctrlKey', 'altKey', 'shiftKey', 'repeat']) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', [modifier]: true }))
      }
      expect(files).toHaveLength(0)
      tap('s')
      expect(printed.join(' ')).toContain('TOP 109 KM/H')
      expect(printed.join(' ')).toContain('ICE HAUL')
      tap('ArrowLeft')
      tap('s')
      expect(printed.join(' ')).toContain('RUN TOTAL')
      tap('ArrowLeft')
      printed.length = 0
      tap('s')
      expect(printed).toEqual([])
      expect(files).toEqual([
        'ice-haul-534501-55000m-receipt.png',
        'ice-haul-534501-55000m-total.png',
        'ice-haul-534501-55000m-picture.png',
      ])
      expect(currentScene(stack)).toBe(stop)
      tap('Enter')
      tap('s')
      expect(files).toHaveLength(3)
      expect(currentScene(stack)?.name).toBe('countdown')
    } finally {
      click.mockRestore()
      getContext.mockRestore()
      encode.mockRestore()
      currentScene(stack)?.onExit?.(null)
    }
  })

  it('consumes an early tap and accepts a fresh Enter even if released between frames', () => {
    const stack = createSceneManager()
    showDelivery(stack, receipt)
    key('Enter')
    key('Enter', 'keyup')
    updateScenes(stack, 16)
    updateScenes(stack, 1200)
    expect(currentScene(stack)?.name).toBe('delivery')
    key('Enter')
    key('Enter', 'keyup')
    updateScenes(stack, 16)
    expect(currentScene(stack)?.name).toBe('countdown')
  })

  it('keeps the truck parked for screenshots until a new Enter, even if F confirms menus', () => {
    const stack = createSceneManager()
    showDelivery(stack, receipt)
    const stop = currentScene(stack)!
    try {
      updateScenes(stack, 1090)
      key('Enter')
      updateScenes(stack, 50)
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true }))
      updateScenes(stack, 60000)
      expect(currentScene(stack)).toBe(stop)
      key('Enter', 'keyup')
      for (const button of [' ', 'f', 'Escape', 'Shift', 'a', 'p', 'ArrowRight', 'F']) {
        key(button)
        key(button, 'keyup')
        updateScenes(stack, 16)
        expect(currentScene(stack)).toBe(stop)
      }
      key('Enter')
      updateScenes(stack, 16)
      expect(currentScene(stack)?.name).toBe('countdown')
    } finally { currentScene(stack)?.onExit?.(null) }
  })

  it('balances the displayed bank and budget to the same rounded second as the HUD', () => {
    const stack = createSceneManager()
    showDelivery(stack, { ...receipt, carriedMs: 65800, nextBudgetMs: 501300, timeLeftMs: 567100 })
    updateScenes(stack, 1200)
    currentScene(stack)!.render(ctx)
    expect(printed.join(' ')).toContain('BANK 01:06')
    expect(printed.join(' ')).toContain('NEXT +08:22')
    expect(printed.join(' ')).toContain('TIME 09:28')
    currentScene(stack)!.onExit?.(null)
  })

  it('runs the clock on the overlay alone and gives the exact same scene back after 3, 2, 1', () => {
    const stack = createSceneManager()
    const base = { name: 'drive', update: vi.fn(), render: vi.fn(), onPause: vi.fn(), onResume: vi.fn() }
    pushScene(stack, base)
    showDelivery(stack, receipt)
    updateScenes(stack, 42000)
    key('Enter')
    updateScenes(stack, 20)
    for (const n of [3, 2, 1]) {
      expect(currentScene(stack)?.name).toBe('countdown')
      const rect = vi.mocked(ctx.fillRect)
      rect.mockClear()
      currentScene(stack)!.render(ctx)
      expect(ctx.scale).not.toHaveBeenCalled()
      expect(rect.mock.calls[0]).toEqual([104, 48, 48, 16])
      const digit = Array<number>(8).fill(0)
      for (const [x, y, w, h] of rect.mock.calls.slice(1)) {
        expect([w, h]).toEqual([2, 2])
        const row = (y - 48) / 2
        digit[row] = digit[row]! | (128 >> ((x - 120) / 2))
      }
      expect(digit).toEqual(digit.map((_, row) => getCharRow(48 + n, row)))
      updateScenes(stack, 999)
      expect(base.onResume).not.toHaveBeenCalled()
      updateScenes(stack, 1)
    }
    expect(base.update).not.toHaveBeenCalled()
    expect(currentScene(stack)).toBe(base)
    expect(base.onPause).toHaveBeenCalledOnce()
    expect(base.onResume).toHaveBeenCalledOnce()
    updateScenes(stack, 16)
    expect(base.update).toHaveBeenCalledExactlyOnceWith(16)
  })

  it.each(['held', 'released', 'blurred', 'new press'] as const)(
    'tracks the physical clutch through the receipt and countdown when %s', action => {
      const stack = createSceneManager()
      const drive = createDriveScene(vi.fn(), 42)
      pushScene(stack, drive)
      function step(ms: number) {
        for (let t = 0; t < ms; t += 50) updateScenes(stack, 50)
      }
      try {
        key('Enter')
        step(CRANK_NEEDED_MS + 50)
        key('Enter', 'keyup')
        key('ArrowUp')
        step(8000)
        if (action !== 'new press') {
          key('Shift')
          key('d')
          step(450)
          key('d', 'keyup')
          expect(drive.vehicle.clutchIn).toBe(true)
          expect(drive.vehicle.gear).toBe(2)
        }
        const frozen = { ...drive.vehicle }
        showDelivery(stack, receipt)
        if (action === 'released') key('Shift', 'keyup')
        step(1200)
        key('Enter')
        step(50)
        key('Enter', 'keyup')
        if (action === 'new press') key('Shift')
        if (action === 'blurred') window.dispatchEvent(new Event('blur'))
        step(3000)
        expect(currentScene(stack)).toBe(drive)
        expect(drive.vehicle).toEqual(frozen)
        step(50)
        const pedalDown = action === 'held' || action === 'new press'
        expect(drive.vehicle.clutchIn).toBe(pedalDown)
        if (pedalDown) expect(drive.vehicle.lastBite).toBe(0)
      } finally {
        key('Shift', 'keyup')
        key('ArrowUp', 'keyup')
        drive.onExit?.(null)
      }
    },
  )

  it('mutes the engine once, consumes stray pause/quit and accepts fresh gas held during countdown', () => {
    const stack = createSceneManager()
    const ended = vi.fn()
    const drive = createDriveScene(ended, 42)
    pushScene(stack, drive)
    try {
      showDelivery(stack, receipt)
      expect(muteEngine).toHaveBeenCalledOnce()
      key('Escape')
      key('p')
      updateScenes(stack, 3000)
      key('Enter')
      updateScenes(stack, 10)
      key('p')
      key('Escape')
      key('ArrowUp')
      updateScenes(stack, 3000)
      expect(currentScene(stack)).toBe(drive)
      expect(unmuteEngine).toHaveBeenCalledOnce()
      expect(consumePause()).toBe(false)
      expect(isHeld('ArrowUp')).toBe(true)
      updateScenes(stack, 16)
      expect(ended).not.toHaveBeenCalled()
    } finally { drive.onExit?.(null) }
  })
})
