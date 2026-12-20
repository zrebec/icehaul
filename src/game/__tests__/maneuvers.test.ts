import { describe, expect, it } from 'vitest'
import { createManeuvers, trackManeuvers, type RoadUser } from '../maneuvers.ts'
import { createVehicle } from '../vehicle.ts'
import { createScore } from '../score.ts'

function scenario() {
  const score = createScore()
  const track = createManeuvers()
  const v = { ...createVehicle(), speed: 36, x: 0.45 }
  const bus: RoadUser = { id: 21, dir: 'same', speed: 36, distM: 30, forcedBrake: false, gone: false }
  const others: RoadUser[] = []
  function tick(gap: number, x = v.x, offroad = false) {
    v.distance += v.speed / 3.6 * 0.05
    v.x = x
    bus.distM = v.distance + gap
    return trackManeuvers(track, score, v, [bus, ...others], offroad, 50)
  }
  function follow(metres: number, gap = 30) {
    for (let i = 0; i < metres * 2; i++) tick(gap, 0.5)
  }
  function pass(clearance = 28, x = -0.5) {
    v.speed = 72
    tick(35, 0.45)
    tick(29, 0.08)
    tick(22, x)
    tick(6, x)
    tick(-1, x)
    tick(-clearance, x)
    tick(-clearance, 0)
    for (let i = 0; i < 12; i++) tick(-clearance, 0.4)
  }
  return { score, track, bus, others, v, tick, follow, pass }
}

describe('one reward per traffic identity', () => {
  it.each([20, 30, 40])('requires 200 continuous metres of matched pace at %i m headway', gap => {
    const s = scenario()
    s.tick(gap)
    s.follow(199.5, gap)
    expect(s.score.points).toBe(0)
    expect(s.tick(gap)).toBe('follow')
    expect(s.score.points).toBe(20)
    s.follow(250, gap)
    s.pass()
    expect(s.score.points).toBe(20)
    expect(s.track.stats).toEqual({ follows: 1, passes: 0, best: 'follow' })
  })

  it('resets for a braking bus, following too close, falling back or leaving the road', () => {
    const s = scenario()
    s.follow(150)
    s.bus.speed = 22
    s.follow(205)
    s.bus.speed = 36
    s.follow(110)
    s.tick(19)
    s.follow(110)
    s.tick(41)
    s.follow(110)
    s.tick(30, 0.45, true)
    s.follow(110)
    expect(s.score.points).toBe(0)
    s.follow(91)
    expect(s.score.points).toBe(20)
  })

  it('never counts a more distant car through a nearer one', () => {
    const s = scenario()
    s.others.push({ ...s.bus, id: 100 })
    for (let i = 0; i < 500; i++) {
      s.others[0]!.distM = s.v.distance + 12
      s.tick(30)
    }
    expect(s.score.points).toBe(0)
  })

  it('waits for the return and trailer to settle, and pays a clean pass only once', () => {
    const s = scenario()
    s.v.trailerYaw = 0.1
    s.pass()
    expect(s.score.points).toBe(0)
    s.v.trailerYaw = 0
    s.v.trailerYawRate = 0.3
    for (let i = 0; i < 20; i++) s.tick(-32)
    expect(s.score.points).toBe(0)
    s.v.trailerYawRate = 0
    for (let i = 0; i < 12; i++) s.tick(-36)
    expect(s.score.points).toBe(25)
    s.pass()
    expect(s.track.stats).toEqual({ follows: 0, passes: 1, best: 'pass' })
  })

  it('allows different rewards on different cars in the same run', () => {
    const s = scenario()
    s.follow(201)
    s.others.push({ ...s.bus, id: 99 })
    s.others[0]!.distM = s.v.distance + 18
    s.tick(36)
    for (const [gap, x] of [[15, -0.4], [-1, -0.4], [-28, -0.4], [-32, 0.4]] as const) {
      s.others[0]!.distM = s.v.distance + gap
      s.tick(50, x)
    }
    for (let i = 0; i < 12; i++) s.tick(60, 0.4)
    expect(s.score.points).toBe(45)
    expect(s.track.stats.best).toBe('pass')
  })

  it.each(['tight', 'forced', 'oncoming', 'shoulder', 'right', 'late', 'traffic ahead'] as const)(
    'denies an unsafe pass even after the gap opens (%s)', reason => {
      const s = scenario()
      if (reason === 'oncoming') s.others.push({ ...s.bus, id: 91, dir: 'oncoming', distM: 54, speed: 86 })
      if (reason === 'traffic ahead') s.others.push({ ...s.bus, id: 92, distM: 40 })
      if (reason === 'forced') s.bus.forcedBrake = true
      if (reason === 'late') {
        s.tick(22, -0.4)
        s.tick(-2, -0.4)
      } else {
        s.pass(reason === 'tight' ? 8 : 32, reason === 'shoulder' ? -0.98 : reason === 'right' ? 0.9 : -0.5)
      }
      s.others.length = 0
      for (let i = 0; i < 50; i++) s.tick(-45, 0.4)
      expect(s.score.points).toBe(0)
    },
  )
})
