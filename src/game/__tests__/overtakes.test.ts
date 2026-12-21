import { describe, expect, it } from 'vitest'
import { createTripMeter } from '../runStats.ts'
import { createOvertakeLog, passGrade, type PassVehicle } from '../overtakes.ts'

function road() {
  const meter = createTripMeter()
  const bus: PassVehicle & { id: number } = { id: 11, type: 'bus', dir: 'same', distM: 0, speed: 36, forcedBrake: false }
  const car: PassVehicle = { ...bus, type: 'car', id: 12, dir: 'oncoming' }
  const truck = { distance: 1000, speed: 72, x: -0.5 }
  // 50 ms at 72 vs 36 km/h: the relative distance closes by 0.5 m.
  function sample(gap: number, x = -0.5, oncomingM?: number, extra?: PassVehicle) {
    truck.distance++
    truck.x = x
    bus.distM = truck.distance + gap
    car.distM = truck.distance + (oncomingM ?? 0)
    const traffic: PassVehicle[] = [bus]
    if (oncomingM !== undefined) traffic.push(car)
    if (extra) traffic.push(extra)
    meter.observe(truck, traffic, false, 50)
    return meter.total()
  }
  return { meter, truck, sample, bus }
}

describe('the pass a driver will remember', () => {
  it('counts distinct cars actually crossed, including a pass without a bonus', () => {
    const { sample, bus } = road()
    expect(sample(-0.7, 0.5, -0.1).overtakes).toBe(0) // already behind + oncoming
    expect(sample(0.25).riskiest).toBeNull()
    expect(sample(-0.25).overtakes).toBe(1)
    expect(sample(-0.75).overtakes).toBe(1)
    sample(-30, 0.5)
    sample(21)
    expect(sample(-0.2).overtakes).toBe(1)
    bus.id++
    expect(sample(0).overtakes).toBe(2)
  })

  it('keeps the smallest time to oncoming traffic while exposed, even before drawing level', () => {
    const { sample } = road()
    sample(5, 0.5, 3) // safely in our lane
    sample(4, -0.3, 42) // 42 m at a combined 108 km/h
    sample(-0.1, -0.5, 60)
    const pass = sample(-30, 0.5, 2).riskiest!
    expect(pass).toMatchObject({ type: 'bus', distanceM: 1003, hazard: { kind: 'oncoming', seconds: expect.closeTo(1.4, 10) } })
    expect(passGrade(pass)).toBe('TIGHT')
  })

  it('checks both sides of the actual merge and ranks by the fraction of the safe gap', () => {
    const { sample, truck, bus } = road()
    sample(-0.1)
    const first = sample(-16, 0.5, undefined, { ...bus, id: 30, distM: truck.distance + 1 + 18 }).riskiest!
    expect(first.hazard).toEqual({ kind: 'ahead', metres: 18, safeM: 40 })
    expect(passGrade(first)).toBe('DANGER')
    bus.id++
    sample(-0.1)
    expect(sample(-20, 0.5).riskiest).toEqual(first)
    bus.id++
    sample(-0.1)
    expect(sample(-8, 0.5).riskiest?.hazard).toEqual({ kind: 'behind', metres: 8, safeM: 20 })
  })

  it('recognises shoulder passes and a forced brake after crossing back', () => {
    const { sample, bus } = road()
    const pass = sample(-0.25, -0.9).riskiest!
    expect(pass.hazard.kind).toBe('shoulder')
    expect(passGrade(pass)).toBe('TIGHT')
    sample(-12, 0.5)
    bus.forcedBrake = true
    const cut = sample(-13, 0.5).riskiest!
    expect(passGrade(cut)).toBe('DANGER')
    expect(cut.hazard.kind).toBe('brake')
    expect(pass.hazard.kind).toBe('shoulder') // an earlier photograph stays intact
  })

  it('does not turn a near miss without a pass into a record', () => {
    const { sample } = road()
    sample(12, -0.45, 4)
    expect(sample(10, 0.45).riskiest).toBeNull()
    sample(-0.25)
    const pass = sample(-23, 0.5).riskiest!
    expect(passGrade(pass)).toBe('CLEAR')
    expect(pass.hazard).toEqual({ kind: 'behind', metres: 23, safeM: 20 })
  })

  it('freezes a crossing at the line, then completes its risk assessment only in the run', () => {
    const log = createOvertakeLog()
    const other: PassVehicle = { type: 'car', id: 21, dir: 'same', speed: 36, distM: 4999.8, forcedBrake: false }
    log.observe({ distance: 5000, speed: 72, x: -0.5 }, [other], false, 50)
    const first = log.finishLeg()
    log.observe({ distance: 5010, speed: 72, x: 0.4 }, [{ ...other, distM: 5005 }], false, 50)
    expect(first.overtakes).toBe(1)
    expect(first.riskiest?.hazard.kind).toBe('open')
    expect(log.total().riskiest?.hazard.kind).toBe('behind')
    expect(log.finishLeg()).toEqual({ overtakes: 0, riskiest: null })
  })

  it('reports off-road tyres on a bend even if the cab centre is in its lane at re-entry', () => {
    const { meter, bus, truck, sample } = road()
    sample(-0.2)
    meter.observe({ ...truck, x: 0.8 }, [{ ...bus, distM: truck.distance - 32 }], true, 50)
    expect(meter.total().riskiest?.hazard.kind).toBe('shoulder')
  })
})
