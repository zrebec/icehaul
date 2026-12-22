import { MAX_LATERAL_V, REFERENCE_MASS_T, TRAILER_FULL_YAW_RAD, TRAILER_PULL } from '../config.ts'

export interface Rig {
  speed: number
  vx: number
  /** Heading relative to the road in radians, positive to the right. */
  trailerYaw: number
  /** Trailer angular velocity in radians per second. */
  trailerYawRate: number
}

export function trailerSettled(v: Rig): boolean {
  return Math.abs(v.trailerYaw) < 0.045 && Math.abs(v.trailerYawRate) < 0.12
}

/**
 * A damped joint tracks the tractor's heading. Rapid changes of lateral
 * velocity load the joint without any knowledge of the steering keys. The
 * residual angle pulls the tractor back towards the moving trailer. Subtract
 * the steady bend angle so holding a line never costs a second drift force.
 */
export function advanceTrailer(
  v: Rig, grip: number, curvature: number, massT: number, underPower: boolean, dt: number,
): void {
  if (dt <= 0) return
  const load = Math.sqrt(massT / REFERENCE_MASS_T)
  const pace = Math.min(1.25, v.speed / 90)
  const rolling = Math.min(1, v.speed / 20)
  const bend = 0.035 * curvature * pace
  const target = TRAILER_FULL_YAW_RAD * v.vx / MAX_LATERAL_V * rolling + bend
  const omega = (4.4 + 4.6 * grip) / load
  const damping = (0.32 + grip * 0.52 + (underPower ? 0 : 0.3)) / (0.82 + 0.35 * pace)
  const steps = Math.ceil(dt * 80)
  const h = dt / steps
  for (let i = 0; i < steps; i++) {
    const restoring = omega * omega * (target - v.trailerYaw)
    v.trailerYawRate += (restoring - 2 * damping * omega * v.trailerYawRate) * h
    v.trailerYaw += v.trailerYawRate * h
  }
  const lag = (v.trailerYaw - target) / TRAILER_FULL_YAW_RAD
  const pull = TRAILER_PULL * load * pace * pace * (underPower ? 1 : 0.65)
  v.vx += lag * pull * dt
}
