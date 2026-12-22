import { bitmapPixelMask, C, mirrorBitmap, type Bitmap } from 'zx-kit'
import { describe, expect, it } from 'vitest'
import { createVehicle, tickVehicle } from '../../game/vehicle.ts'
import { MAX_LATERAL_V, TRAILER_FULL_YAW_RAD } from '../../config.ts'
import {
  PLAYER_TRUCK_ANGLES,
  PLAYER_TRUCK_COLLISION_BITMAPS,
  PLAYER_TRUCK_COLLISION_MASKS,
  PLAYER_TRUCK_H,
  PLAYER_TRUCK_LAMP_COLORS,
  PLAYER_TRUCK_LAYOUT,
  PLAYER_TRUCK_POSES,
  PLAYER_TRUCK_W,
  createPlayerTruckArticulation,
  drawPlayerTruck,
  getPlayerTruckCollisionBitmap,
  getPlayerTruckCollisionMask,
  getPlayerTruckLampPositions,
  getPlayerTruckRoadMask,
  getPlayerTruckWheelPositions,
  quantizeTruckAngle,
  updatePlayerTruckArticulation,
  type PlayerTruckArticulation,
  type PlayerTruckLayer,
  type TruckAngle,
} from '../sprites/playerTruck.ts'

function bit(bitmap: Bitmap, x: number, y: number): boolean {
  const bytesPerRow = bitmap.width / 8
  return (bitmap.data[y * bytesPerRow + (x >> 3)]! & (0x80 >> (x & 7))) !== 0
}

function state(cabAngle: TruckAngle, trailerAngle: TruckAngle): PlayerTruckArticulation {
  return { cabYaw: cabAngle / 4, trailerYaw: trailerAngle / 4, cabAngle, trailerAngle }
}

function renderedPixels(articulation: PlayerTruckArticulation, braking: boolean): ReadonlyMap<string, string> {
  const pixels = new Map<string, string>()
  let fillStyle = ''
  const ctx = {
    get fillStyle() { return fillStyle },
    set fillStyle(value: string | CanvasGradient | CanvasPattern) { fillStyle = String(value) },
    fillRect(x: number, y: number, width: number, height: number) {
      for (let py = y; py < y + height; py++) {
        for (let px = x; px < x + width; px++) pixels.set(`${px},${py}`, fillStyle)
      }
    },
  } as unknown as CanvasRenderingContext2D
  drawPlayerTruck(ctx, PLAYER_TRUCK_W / 2, PLAYER_TRUCK_H, articulation, braking)
  return pixels
}

function layersOf(pose: object): readonly PlayerTruckLayer[] {
  return Object.values(pose) as PlayerTruckLayer[]
}

describe('player road-train packed sprite data', () => {
  it('uses a 40x64 logical frame and only small Uint8Array bitmaps', () => {
    expect(PLAYER_TRUCK_W).toBe(40)
    expect(PLAYER_TRUCK_H).toBe(64)
    expect(PLAYER_TRUCK_ANGLES).toEqual([-4, -3, -2, -1, 0, 1, 2, 3, 4])

    for (const angle of PLAYER_TRUCK_ANGLES) {
      for (const layer of layersOf(PLAYER_TRUCK_POSES.cab[angle])) {
        expect(layer.bitmap.data).toBeInstanceOf(Uint8Array)
        expect(layer.bitmap.width % 8).toBe(0)
        expect(layer.bitmap.width).toBeLessThanOrEqual(PLAYER_TRUCK_LAYOUT.cab.width)
        expect(layer.bitmap.height).toBeLessThanOrEqual(PLAYER_TRUCK_LAYOUT.cab.height)
        expect(layer.x + layer.bitmap.width).toBeLessThanOrEqual(PLAYER_TRUCK_LAYOUT.cab.width)
        expect(layer.y + layer.bitmap.height).toBeLessThanOrEqual(PLAYER_TRUCK_LAYOUT.cab.height)
      }
      for (const layer of layersOf(PLAYER_TRUCK_POSES.trailer[angle])) {
        expect(layer.bitmap.data).toBeInstanceOf(Uint8Array)
        expect(layer.bitmap.width % 8).toBe(0)
        expect(layer.bitmap.width).toBeLessThanOrEqual(PLAYER_TRUCK_LAYOUT.trailer.width)
        expect(layer.bitmap.height).toBeLessThanOrEqual(PLAYER_TRUCK_LAYOUT.trailer.height)
        expect(layer.x + layer.bitmap.width).toBeLessThanOrEqual(PLAYER_TRUCK_LAYOUT.trailer.width)
        expect(layer.y + layer.bitmap.height).toBeLessThanOrEqual(PLAYER_TRUCK_LAYOUT.trailer.height)
      }
    }
  })

  it('derives all right-hand component poses by pixel-exact mirroring', () => {
    for (const [leftAngle, rightAngle] of [[-1, 1], [-2, 2], [-3, 3], [-4, 4]] as const) {
      for (const [kind, width] of [['cab', 24], ['trailer', 40]] as const) {
        const left = PLAYER_TRUCK_POSES[kind][leftAngle]
        const right = PLAYER_TRUCK_POSES[kind][rightAngle]
        for (const key of Object.keys(left) as Array<keyof typeof left>) {
          const leftLayer = left[key]
          const rightLayer = right[key]
          expect(rightLayer.x).toBe(width - leftLayer.x - leftLayer.bitmap.width)
          expect(rightLayer.y).toBe(leftLayer.y)
          expect(rightLayer.bitmap.data).toEqual(mirrorBitmap(leftLayer.bitmap).data)
        }
      }
    }
  })

  it('paints exactly the occupied pixels in every collision mask', () => {
    const poses = new Set<string>()
    for (const cab of PLAYER_TRUCK_ANGLES) {
      for (const trailer of PLAYER_TRUCK_ANGLES) {
        const pose = state(cab, trailer)
        const pixels = renderedPixels(pose, false)
        const mask = getPlayerTruckCollisionMask(pose)
        expect(pixels.size).toBe(mask.totalPixels)
        for (const [y, row] of mask.rows.entries()) {
          expect(row.every(x => pixels.has(`${x},${y}`))).toBe(true)
        }
        if (cab === trailer) poses.add(JSON.stringify([...pixels].sort()))
      }
    }
    expect(poses.size).toBe(9)
  })

  it('reveals the red cab as a side wedge during transient and settled turns', () => {
    const straight = renderedPixels(state(0, 0), true)
    const enteringLeft = renderedPixels(state(-4, 0), true)
    const enteringRight = renderedPixels(state(4, 0), true)
    const settledLeft = renderedPixels(state(-4, -4), true)
    const settledRight = renderedPixels(state(4, 4), true)
    const countRed = (pixels: ReadonlyMap<string, string>) =>
      [...pixels.values()].filter((color) => color === C.RED).length

    expect(countRed(straight)).toBe(0)
    expect(countRed(enteringLeft)).toBeGreaterThan(10)
    expect(countRed(enteringRight)).toBe(countRed(enteringLeft))
    expect(countRed(settledLeft)).toBeGreaterThan(10)
    expect(countRed(settledRight)).toBe(countRed(settledLeft))
  })

  it('brightens only the two lamp masks when braking', () => {
    expect(PLAYER_TRUCK_LAMP_COLORS).toEqual({ rolling: C.RED, braking: C.B_RED })
    const rolling = renderedPixels(state(0, 0), false)
    const braking = renderedPixels(state(0, 0), true)
    const changed: string[] = []
    for (const [key, color] of braking) if (rolling.get(key) !== color) changed.push(key)
    expect(changed.length).toBeGreaterThan(0)
    for (const key of changed) {
      expect(rolling.get(key)).toBe(C.RED)
      expect(braking.get(key)).toBe(C.B_RED)
    }
  })
})

describe('player road-train articulation', () => {
  it('quantises symmetrically into exactly nine angles, including half-step ties', () => {
    for (const angle of PLAYER_TRUCK_ANGLES) expect(quantizeTruckAngle(angle / 4)).toBe(angle)
    expect(quantizeTruckAngle(-9)).toBe(-4)
    expect(quantizeTruckAngle(-0.125)).toBe(-1)
    expect(quantizeTruckAngle(0.125)).toBe(1)
    expect(quantizeTruckAngle(9)).toBe(4)
  })

  it('reads physical trailer yaw independently of the cab, even during countersteer', () => {
    const pose = createPlayerTruckArticulation()
    const rig = { vx: -MAX_LATERAL_V, trailerYaw: TRAILER_FULL_YAW_RAD / 2 }
    expect(updatePlayerTruckArticulation(pose, rig, 50)).toBe(pose)
    expect(pose.cabAngle).toBe(-2)
    expect(pose.trailerAngle).toBe(2)
    for (let i = 0; i < 30; i++) updatePlayerTruckArticulation(pose, rig, 16)
    expect(pose.cabAngle).toBe(-4)
    expect(pose.trailerAngle).toBe(2)
  })

  it('clamps dt to 50ms and ignores negative dt', () => {
    const a = createPlayerTruckArticulation()
    const b = createPlayerTruckArticulation()
    const rig = { vx: 2, trailerYaw: 0.1 }
    updatePlayerTruckArticulation(a, rig, 10_000)
    updatePlayerTruckArticulation(b, rig, 50)
    expect(a).toEqual(b)
    const before = { ...a }
    updatePlayerTruckArticulation(a, { vx: -2, trailerYaw: -0.2 }, -100)
    expect(a).toEqual(before)
  })
})

describe('player road-train collision and anchors', () => {
  it('shares identical immutable scanlines and tyre patches across cab poses', () => {
    const rows = new Set(PLAYER_TRUCK_COLLISION_MASKS.flat().flatMap(mask => mask.rows))
    expect(rows.size).toBeLessThan(PLAYER_TRUCK_ANGLES.length * PLAYER_TRUCK_H)
    for (const cab of PLAYER_TRUCK_ANGLES) {
      for (const trailer of PLAYER_TRUCK_ANGLES) {
        const pose = state(cab, trailer)
        expect(getPlayerTruckRoadMask(pose)).toBe(getPlayerTruckRoadMask(state(0, trailer)))
        expect(getPlayerTruckCollisionMask(pose)).toEqual(bitmapPixelMask(getPlayerTruckCollisionBitmap(pose)))
      }
    }
  })

  it('precomputes all 81 compact bitmap and pixel-mask combinations', () => {
    expect(PLAYER_TRUCK_COLLISION_BITMAPS).toHaveLength(9)
    expect(PLAYER_TRUCK_COLLISION_MASKS).toHaveLength(9)
    for (let cab = 0; cab < 9; cab++) {
      expect(PLAYER_TRUCK_COLLISION_BITMAPS[cab]).toHaveLength(9)
      expect(PLAYER_TRUCK_COLLISION_MASKS[cab]).toHaveLength(9)
      for (let trailer = 0; trailer < 9; trailer++) {
        const bitmap = PLAYER_TRUCK_COLLISION_BITMAPS[cab]![trailer]!
        const mask = PLAYER_TRUCK_COLLISION_MASKS[cab]![trailer]!
        expect(bitmap.width).toBe(PLAYER_TRUCK_W)
        expect(bitmap.height).toBe(PLAYER_TRUCK_H)
        expect(bitmap.data).toBeInstanceOf(Uint8Array)
        expect(bitmap.data).toHaveLength((PLAYER_TRUCK_W / 8) * PLAYER_TRUCK_H)
        expect(mask.width).toBe(PLAYER_TRUCK_W)
        expect(mask.height).toBe(PLAYER_TRUCK_H)
        expect(mask.totalPixels).toBeGreaterThan(500)
      }
    }
  })

  it('builds every collision bitmap as the exact union of cab and trailer bases', () => {
    for (const cabAngle of PLAYER_TRUCK_ANGLES) {
      for (const trailerAngle of PLAYER_TRUCK_ANGLES) {
        const expected = new Set<string>()
        const add = (source: PlayerTruckLayer, ox: number, oy: number) => {
          for (let y = 0; y < source.bitmap.height; y++) {
            for (let x = 0; x < source.bitmap.width; x++) {
              if (bit(source.bitmap, x, y)) expected.add(`${ox + source.x + x},${oy + source.y + y}`)
            }
          }
        }
        add(
          PLAYER_TRUCK_POSES.cab[cabAngle].base,
          PLAYER_TRUCK_LAYOUT.cab.xByAngle[cabAngle],
          PLAYER_TRUCK_LAYOUT.cab.y,
        )
        add(
          PLAYER_TRUCK_POSES.trailer[trailerAngle].base,
          PLAYER_TRUCK_LAYOUT.trailer.x,
          PLAYER_TRUCK_LAYOUT.trailer.y,
        )

        const actual = getPlayerTruckCollisionBitmap(state(cabAngle, trailerAngle))
        const occupied = new Set<string>()
        for (let y = 0; y < PLAYER_TRUCK_H; y++) {
          for (let x = 0; x < PLAYER_TRUCK_W; x++) if (bit(actual, x, y)) occupied.add(`${x},${y}`)
        }
        expect(occupied, `${cabAngle}/${trailerAngle}`).toEqual(expected)
        expect(getPlayerTruckCollisionBitmap(state(cabAngle, trailerAngle))).toBe(actual)
        expect(getPlayerTruckCollisionMask(state(cabAngle, trailerAngle)))
          .toBe(PLAYER_TRUCK_COLLISION_MASKS[cabAngle + 4]![trailerAngle + 4])
      }
    }
  })

  it('keeps two mirrored lamps and two lower wheel anchors in the frame', () => {
    for (const angle of PLAYER_TRUCK_ANGLES) {
      const lamps = getPlayerTruckLampPositions(state(0, angle))
      const wheels = getPlayerTruckWheelPositions(state(0, angle))
      expect(lamps).toHaveLength(2)
      expect(wheels).toHaveLength(2)
      expect(lamps[0]!.dx).toBeLessThan(PLAYER_TRUCK_W / 2)
      expect(lamps[1]!.dx).toBeGreaterThan(PLAYER_TRUCK_W / 2)
      for (const point of [...lamps, ...wheels]) {
        expect(point.dx).toBeGreaterThanOrEqual(0)
        expect(point.dx).toBeLessThan(PLAYER_TRUCK_W)
        expect(point.dy).toBeGreaterThan(PLAYER_TRUCK_H * 0.65)
        expect(point.dy).toBeLessThan(PLAYER_TRUCK_H)
      }
    }
    const left = getPlayerTruckLampPositions(state(0, -2))
    const right = getPlayerTruckLampPositions(state(0, 2))
    expect(PLAYER_TRUCK_W - left[0]!.dx).toBeCloseTo(right[1]!.dx)
    expect(PLAYER_TRUCK_W - left[1]!.dx).toBeCloseTo(right[0]!.dx)
  })
})

// ── Articulation driven by lateral velocity ──────────────────────────────────

function holdSteer(kmh: number, ms: number, sign = 1) {
  const pose = createPlayerTruckArticulation()
  const rig = createVehicle()
  const cab = new Set<number>()
  const trailer = new Set<number>()
  rig.gear = 5
  for (let t = 0; t < ms; t += 1000 / 60) {
    rig.speed = kmh
    tickVehicle(rig, { steerRight: sign > 0, steerLeft: sign < 0, throttle: true, brake: false },
      'asphalt', 1, 1, 1000 / 60)
    updatePlayerTruckArticulation(pose, rig, 1000 / 60)
    cab.add(pose.cabAngle)
    trailer.add(pose.trailerAngle)
  }
  return { pose, cab, trailer }
}

describe('articulation driven by the vehicle', () => {
  it('keeps a short tap straight, then reveals intermediate steps before full lock', () => {
    expect(holdSteer(90, 33).pose.cabAngle).toBe(0)
    expect(holdSteer(90, 350).pose.cabAngle).toBe(1)
    expect(holdSteer(90, 700).pose.cabAngle).toBeLessThan(4)
    expect(holdSteer(90, 1700).pose.cabAngle).toBe(4)
  })

  it('rests in every intermediate pose on both components and both turns', () => {
    for (const sign of [-1, 1]) {
      const { cab, trailer } = holdSteer(90, 2200, sign)
      const steps = [0, sign, 2 * sign, 3 * sign, 4 * sign]
      expect([...cab]).toEqual(steps)
      expect([...trailer]).toEqual(steps)
    }
  })

  it('articulates less at speed and the cab leads', () => {
    expect(holdSteer(40, 1000).pose.cabAngle).toBeGreaterThan(holdSteer(120, 1000).pose.cabAngle)
    const { pose } = holdSteer(90, 700)
    expect(pose.trailerYaw).toBeLessThan(pose.cabYaw)
  })

  it('holds a pose around each threshold without hiding a real turn', () => {
    for (let i = -4; i < 4; i++) {
      const edge = (i + 0.5) / 4
      expect(quantizeTruckAngle(edge + 0.01, i as TruckAngle)).toBe(i)
      expect(quantizeTruckAngle(edge - 0.01, (i + 1) as TruckAngle)).toBe(i + 1)
      expect(quantizeTruckAngle(edge + 0.04, i as TruckAngle)).toBe(i + 1)
      expect(quantizeTruckAngle(edge - 0.04, (i + 1) as TruckAngle)).toBe(i)
    }
    expect(quantizeTruckAngle(1, -4)).toBe(4)
    expect(quantizeTruckAngle(-1, 4)).toBe(-4)
  })
})
