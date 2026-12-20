import {
  C, beep, flashBorder, isHeld, getAudioContext, consumePause,
  playPattern, drawTextCentered,
  createParticleSystem, emitParticles, tickParticles, renderParticles,
  type ParticleSystem, type Scene, type SpectrumColor,
} from 'zx-kit'

import {
  GAME_HEIGHT, GAME_WIDTH, VIEWPORT_BOTTOM, VIEWPORT_TOP, PERSPECTIVE_K,
  SCENERY_VIEW_DISTANCE_M, TRAFFIC_VIEW_DISTANCE_M,
  COLS, BLINK_MS, SCREECH_COOLDOWN_S, OFFROAD_BEEP_COOLDOWN_S,
  EDGE_MARGIN_WARN_PX,
  LOW_FUEL_WARN, LOW_FUEL_CRITICAL,
  LOW_FUEL_BEEP_COOLDOWN_S, LOW_FUEL_CRIT_BEEP_COOLDOWN_S,
  OFFROAD_CRASH_SEVERITY, OFFROAD_TIMEOUT_S, CRASH_ANIM_MS,
  TRAFFIC_COLLISION_DEPTH_M, FOLLOW_BONUS, PASS_BONUS,
  CRANK_NEEDED_MS, CANISTER_TIME_BONUS_S,
  TRUCK_WEIGHT_T, TRUCK_WEIGHTS_T,
} from '../config.ts'
import {
  createVehicle, tickVehicle, massAccelMult,
  type Vehicle, type VehicleInput,
} from '../game/vehicle.ts'
import { getSurfaceAt, getGripAt, accelFor, isDangerAhead, sharpCurveAhead, getCurvatureAt, resetRoad, type Surface } from '../game/road.ts'
import {
  drawRoad, drawStarField, drawCanisters, drawRoadsideObjects, drawTraffic,
  projectTrafficVehicle,
} from '../render/road3d.ts'
import {
  createPlayerTruckArticulation,
  PLAYER_TRUCK_ANGLES,
  drawPlayerTruck,
  getPlayerTruckCollisionMask,
  getPlayerTruckRoadMask,
  getPlayerTruckWheelPositions,
  playerTruckOrigin,
  pushPlayerTruckLampSpots,
  updatePlayerTruckArticulation,
  type PlayerTruckPoint,
} from '../render/sprites/playerTruck.ts'
import { clearPendingGlow, pendingGlow } from '../render/vehicleGlow.ts'
import { drawHUD } from '../render/hud.ts'
import { brakeWarning } from '../game/braking.ts'
import { drawBrakeSigns } from '../render/brakeSigns.ts'
import { drawTopBar, fuelGuide } from '../render/topbar.ts'
import { startEngine, updateEngine, stopEngine, muteEngine, unmuteEngine } from '../audio/engine.ts'
import { checkCanisterPickup, getVisibleCanisters, resetCanisters } from '../game/canisters.ts'
import { getRoadsideObjects } from '../game/roadside.ts'
import { tickTraffic, getVisibleTraffic, resetTraffic } from '../game/traffic.ts'
import { computeRoadEdges } from '../game/roadgeometry.ts'
import {
  isMissionExpired, remainingM,
} from '../game/mission.ts'
import type { RoadSampler } from '../game/routeplan.ts'
import { createManeuvers, trackManeuvers } from '../game/maneuvers.ts'
import { createProgress, advanceProgress, type DeliveryReceipt } from '../game/progress.ts'
import { earnedStamps } from '../game/stamps.ts'
import type { RunStats, RunSummary } from '../game/runStats.ts'
import {
  aabbOverlap, checkTruckOffroad, checkTruckTrafficCollision, pixelMaskBounds, rasterBounds,
  type Bounds, type OffroadResult,
} from '../game/offroad.ts'
import { debugMode, debugWantsCollision, pushDebugBox, setDebugFacts } from '../render/debug/overlay.ts'
import { rearApproach, trafficClosingPerFrame, trafficSweepDepths } from '../game/collisionSweep.ts'

function hash(n: number): number {
  let x = (n + 0x9E3779B9) | 0
  x = Math.imul(x ^ (x >>> 16), 0x85EBCA6B)
  x = Math.imul(x ^ (x >>> 13), 0xC2B2AE35)
  return ((x ^ (x >>> 16)) >>> 0) / 0x100000000
}

function emitWheelSpray(
  particles: ParticleSystem,
  truckDrawX: number,
  truckDrawY: number,
  wheelPositions: readonly PlayerTruckPoint[],
  lateralV: number,
  count: number,
  color: readonly SpectrumColor[],
  speed: readonly [number, number],
  life: readonly [number, number],
  size = 1,
): void {
  if (count <= 0) return

  const sideBias = Math.max(-0.45, Math.min(0.45, lateralV * 0.22))
  for (let index = 0; index < wheelPositions.length; index++) {
    const wheel = wheelPositions[index]!
    const wheelCount = index === 0 ? Math.ceil(count / 2) : Math.floor(count / 2)
    if (wheelCount <= 0) continue
    emitParticles(particles, {
      x: truckDrawX + wheel.dx,
      y: truckDrawY + wheel.dy,
      count: wheelCount,
      color,
      speed,
      angle: (index === 0 ? -Math.PI * 0.78 : -Math.PI * 0.22) + sideBias,
      spread: Math.PI * 0.7,
      life,
      size,
    })
  }
}

/** Pose index as `n/5`, so the debug readout says how many steps exist. */
function state(angle: number): string {
  return `${angle > 0 ? '+' : ''}${angle}/${PLAYER_TRUCK_ANGLES.length}`
}

type DriveState = 'waiting' | 'playing' | 'paused' | 'crashing' | 'confirmQuit'

/** The key that ends a run early. Asked twice, so one stray press costs nothing. */
export const QUIT_KEY = 'Escape'

/**
 * @param onRunEnd - Called once, when the run is over: by a game over, or by
 *   the player ending it with {@link QUIT_KEY} (`reason: 'quit'`).
 */
export function createDriveScene(
  onRunEnd: (stats: RunSummary) => void,
  gameSeed: number,
  onDelivery?: (receipt: DeliveryReceipt, stats: RunStats) => void,
): Scene {
  const v: Vehicle = createVehicle()
  const truckArticulation = createPlayerTruckArticulation()
  let elapsedMs = 0
  let iceM = 0
  let fewestCans = Infinity
  let blinkPhase = true
  let blinkAccum = 0
  let engineStarted = false
  let lastScreechAtS = -1
  let lastOffroadBeepS = -1
  let lastFuelBeepS = -1
  let wasOffRoad = false
  let offroadAccumS = 0
  let gameOverFired = false
  const surfaceParticles = createParticleSystem(420)
  let snowSprayAccum = 0
  let skidSprayAccum = 0

  let lastOffroad: OffroadResult = {
    offRoadPixels: 0, totalPixels: 1, severity: 0,
    leftOff: 0, rightOff: 0, marginLeft: Infinity, marginRight: Infinity,
  }
  let crashTimerMs = 0
  let crashReason: 'offroad' | 'crash' | null = null
  // Every procedural stream hangs off the route seed, so a seed reproduces the
  // whole run. The offsets keep the streams independent: changing traffic must
  // not reshape the road. `>>> 0` keeps them inside the hash's unsigned range.
  resetRoad(gameSeed)
  resetTraffic((gameSeed + 1) >>> 0)
  resetCanisters((gameSeed + 2) >>> 0)

  let driveState: DriveState = 'waiting'
  // Where to go back to when the player answers no to "end this run?".
  let stateBeforeQuit: 'playing' | 'paused' = 'playing'
  // Set by the key listener, acted on in update(), so a scene change never
  // happens in the middle of a DOM event.
  let quitKeyPressed = false
  let quitCancelPressed = false
  // Manual gearbox — D = shift up, A = shift down. Edge-triggered (ignore key-repeat).
  // Both are inert unless the clutch (SHIFT) is held; see game/vehicle.ts.
  let shiftUpQueued = false
  let shiftDownQueued = false
  // Clutch pedal. A LEVEL, not an edge: the skill is *when you let it out*, so the
  // physics needs the held state every tick, not a one-shot. Read from the event
  // rather than isHeld() because zx-kit's input map is arrow/letter keys only.
  let clutchHeld = false
  // ENTER ignition — crank the engine (hold to start). wasStalled tracks audio transition.
  let restartQueued = false
  let wasStalled = false
  let isCranking = false
  let crankMs = 0
  let lastCrankBeepMs = 0
  let lastCoughS = -1
  let lastBuzzS = -1
  let gearBlockFlashMs = 0
  let braking = false
  // Debug: W cycles gross weight (10/20/30 t) so the mass→accel effect is feelable
  // before the cargo system exists. 20 t = default = today's tuned feel.
  let weightT: number = TRUCK_WEIGHT_T

  // Every listener below is removed in onExit. Before the game could return to
  // the menu the page was reloaded after each run, so they never had to be; now
  // a second run would otherwise still hear the first one's keys.
  const listeners = new AbortController()
  const { signal } = listeners

  // Only Enter or S starts the game — not Command, not any random key.
  // While playing, A/D queue a gear shift; ENTER cranks a stalled engine.
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    // Checked first: the quit question has to be answerable in every state.
    if (e.key === QUIT_KEY) {
      if (!e.repeat) quitKeyPressed = true
      return
    }
    if (driveState === 'confirmQuit') {
      // Any other key means no. Nothing it would normally do happens.
      if (!e.repeat) quitCancelPressed = true
      return
    }
    if (driveState === 'waiting') {
      if (e.key === 'Enter' || e.key === 's' || e.key === 'S') isCranking = true
      return
    }
    if (driveState === 'playing' && v.stalled && e.key === 'Enter') {
      isCranking = true
      return
    }
    // Tracked before the key-repeat guard: holding SHIFT fires repeats, and an
    // early return there would leave the clutch stuck out while the player is
    // very much standing on it.
    if (e.key === 'Shift') clutchHeld = true
    if (e.repeat) return
    if (e.key === 'a' || e.key === 'A') shiftDownQueued = true
    else if (e.key === 'd' || e.key === 'D') shiftUpQueued = true
    else if (e.key === 'w' || e.key === 'W') {
      // Debug weight cycle: 10 → 20 → 30 → 10 t.
      const i = TRUCK_WEIGHTS_T.indexOf(weightT as typeof TRUCK_WEIGHTS_T[number])
      weightT = TRUCK_WEIGHTS_T[(i + 1) % TRUCK_WEIGHTS_T.length]!
    }
  }, { signal })

  window.addEventListener('keyup', (e: KeyboardEvent) => {
    if (e.key === 'Shift') clutchHeld = false
    if (e.key === 'Enter' || e.key === 's' || e.key === 'S') {
      if (crankMs < CRANK_NEEDED_MS) { isCranking = false; crankMs = 0; lastCrankBeepMs = 0 }
    }
  }, { signal })

  // Alt-tabbing away with SHIFT down would otherwise leave the clutch held for
  // ever — the browser never sends the keyup. Coasting in neutral until the
  // player notices is a nasty way to lose a delivery.
  window.addEventListener('blur', () => { clutchHeld = false }, { signal })

  /**
   * The road, as the mission planner asks about it. The clock is built from what
   * is actually coming — see `game/routeplan.ts` — so this is the one place the
   * two systems meet.
   */
  const road: RoadSampler = {
    surfaceAt: (d) => getSurfaceAt(d),
    gripAt: (d) => getGripAt(d),
    curvatureAt: (d) => getCurvatureAt(d),
  }
  const maneuvers = createManeuvers()
  const progress = createProgress(gameSeed, road)
  const { mission, score } = progress

  /** What the run was worth so far — the same numbers however it ends. */
  const snapshot = (): RunStats => ({
    distance: v.distance,
    elapsedMs,
    canisters: progress.canisters,
    deliveries: mission.deliveryCount,
    maneuvers: { ...maneuvers.stats },
    score: score.points,
    stamps: earnedStamps({ deliveries: mission.deliveryCount, ...maneuvers.stats, iceM, fewestCans }),
    seed: gameSeed,
  })

  /** Ends the run on the player's word. The score counts as for any other end. */
  const quitRun = (): void => {
    gameOverFired = true
    stopEngine()
    onRunEnd({ ...snapshot(), reason: 'quit' })
  }

  /** Centre-screen note with its own life, in ms: NEW LOAD, +10s and the like. */
  let flashText: string | null = null
  let flashMs = 0
  const flash = (text: string, ms = 2200) => { flashText = text; flashMs = ms }

  return {
    name: 'drive',

    update(dt) {
      // Blink always ticks (for PRESS ENTER / PAUSED overlay)
      blinkAccum += dt
      while (blinkAccum >= BLINK_MS) { blinkAccum -= BLINK_MS; blinkPhase = !blinkPhase }

      // ── Ending the run early: ESC asks, a second ESC confirms ──
      if (gameOverFired) return
      if (driveState === 'confirmQuit') {
        if (quitKeyPressed) {
          quitKeyPressed = false
          quitRun()
        } else if (quitCancelPressed) {
          quitCancelPressed = false
          driveState = stateBeforeQuit
          // A P that answered no must not also pause or unpause the game.
          consumePause()
          if (driveState === 'playing') unmuteEngine()
        }
        return
      }
      if (quitKeyPressed) {
        quitKeyPressed = false
        if (driveState === 'waiting') {
          // Nothing driven yet, so nothing to lose and nothing to ask.
          quitRun()
          return
        }
        if (driveState === 'playing' || driveState === 'paused') {
          stateBeforeQuit = driveState
          driveState = 'confirmQuit'
          quitCancelPressed = false
          muteEngine()
          return
        }
        // Crashing: the run is already ending, the results screen follows.
      }

      // ── Waiting state: hold Enter/S to crank the engine ──
      if (driveState === 'waiting') {
        if (isCranking && (isHeld('Enter') || isHeld('s'))) {
          crankMs += dt
          const ctxCrank = getAudioContext()
          if (ctxCrank && crankMs - lastCrankBeepMs > 200) {
            lastCrankBeepMs = crankMs
            beep(80 + Math.random() * 25, 25, ctxCrank.currentTime)
          }
          if (crankMs >= CRANK_NEEDED_MS) {
            isCranking = false; crankMs = 0; lastCrankBeepMs = 0
            driveState = 'playing'
            if (!engineStarted && getAudioContext() != null) {
              startEngine()
              engineStarted = true
            }
            const ctxStart = getAudioContext()
            if (ctxStart) beep(220, 60, ctxStart.currentTime)
          }
        } else if (!isHeld('Enter') && !isHeld('s')) {
          crankMs = 0; lastCrankBeepMs = 0
        }
        return
      }

      // ── Paused state: only P unpauses ──
      if (driveState === 'paused') {
        if (consumePause()) { driveState = 'playing'; unmuteEngine() }
        return
      }

      // ── Crashing state: slide + shake until animation ends ──
      if (driveState === 'crashing') {
        if (gameOverFired) return
        crashTimerMs += dt
        tickParticles(surfaceParticles, dt, 0.00025)
        v.speed = Math.max(0, v.speed - v.speed * 3 * (dt / 1000))
        v.x += v.vx * (dt / 1000) * 0.3
        v.vx *= 0.95
        if (crashTimerMs >= CRASH_ANIM_MS) {
          triggerGameOver(crashReason ?? 'crash')
        }
        return
      }

      // ── Playing state: check for pause ──
      if (consumePause()) {
        driveState = 'paused'
        muteEngine()
        return
      }

      if (gameOverFired) return
      elapsedMs += dt
      gearBlockFlashMs = Math.max(0, gearBlockFlashMs - dt)
      if (flashMs > 0) { flashMs = Math.max(0, flashMs - dt); if (flashMs === 0) flashText = null }

      if (!engineStarted && getAudioContext() != null) {
        startEngine()
        engineStarted = true
      }

      // ── Crank tick (stalled engine restart) ──
      if (v.stalled && isCranking && isHeld('Enter')) {
        crankMs += dt
        const ctxCrank = getAudioContext()
        if (ctxCrank && crankMs - lastCrankBeepMs > 200) {
          lastCrankBeepMs = crankMs
          beep(80 + Math.random() * 25, 25, ctxCrank.currentTime)
        }
        if (crankMs >= CRANK_NEEDED_MS) {
          isCranking = false; crankMs = 0; lastCrankBeepMs = 0
          restartQueued = true
        }
      } else if (!isHeld('Enter')) {
        if (!v.stalled) { isCranking = false; crankMs = 0; lastCrankBeepMs = 0 }
        else { crankMs = 0; lastCrankBeepMs = 0 }
      }

      // The previous contact measurement is the starting position for this tick.
      let offroadReturnDir = 0
      if (lastOffroad.severity > 0) {
        offroadReturnDir = lastOffroad.rightOff > lastOffroad.leftOff ? -1 : 1
      }

      const input: VehicleInput = {
        throttle: isHeld('ArrowUp'),
        brake: isHeld('ArrowDown'),
        steerLeft: isHeld('ArrowLeft'),
        steerRight: isHeld('ArrowRight'),
        shiftUp: shiftUpQueued,
        shiftDown: shiftDownQueued,
        restart: restartQueued,
        clutch: clutchHeld,
      }
      shiftUpQueued = false
      shiftDownQueued = false
      restartQueued = false
      // Remembered for the render pass: the tail lamps brighten on the brake, and
      // input belongs to the update tick rather than being polled again below.
      braking = input.brake
      const gearBefore = v.gear

      const previousM = v.distance
      const surface: Surface = getSurfaceAt(v.distance)
      const grip = getGripAt(v.distance)
      // Engine pull = surface grip × mass: a heavier truck accelerates slower.
      const accel = accelFor(surface) * massAccelMult(weightT)
      const curvature = getCurvatureAt(v.distance)
      tickVehicle(v, input, surface, grip, accel, dt, curvature,
        lastOffroad.severity, offroadReturnDir, weightT)
      // Resolve this frame's geometry after integration so the truck drawn,
      // both collision masks, the lights and the wheel spray agree.
      updatePlayerTruckArticulation(truckArticulation, v, dt)
      const truckCollisionMask = getPlayerTruckCollisionMask(truckArticulation)
      const truckRoadMask = getPlayerTruckRoadMask(truckArticulation)
      const truckWheelPositions = getPlayerTruckWheelPositions(truckArticulation)

      const truckScreenX = GAME_WIDTH / 2 + v.x * 50
      const truckOrigin = playerTruckOrigin(truckScreenX, VIEWPORT_BOTTOM - 2, -v.vx * 1.5)
      const truckDrawX = truckOrigin.x
      const truckDrawY = truckOrigin.y
      const edgesLookup = computeRoadEdges(v.distance, v.x, (d) => getCurvatureAt(d))
      lastOffroad = checkTruckOffroad(truckDrawX, truckDrawY, edgesLookup, truckRoadMask)

      // The truck's own AABB, tight around what the mask occupies rather than
      // the mask's declared size — an articulated 40-wide truck has no 40-wide
      // row, and using the declared size would flatter the cheap test.
      const truckBounds = pixelMaskBounds(truckCollisionMask)
      const truckAabb: Bounds | null = truckBounds === null ? null : {
        left: truckDrawX + truckBounds.left, top: truckDrawY + truckBounds.top,
        w: truckBounds.w, h: truckBounds.h,
      }

      if (debugWantsCollision()) {
        // Three boxes, and the labels say what each one *is*. The first version
        // wrote ROAD over the truck, which is the name of the test rather than
        // the name of the thing, and reading it back that is simply wrong.
        if (truckAabb) {
          pushDebugBox({
            x: truckAabb.left, y: truckAabb.top, w: truckAabb.w, h: truckAabb.h,
            color: C.B_YELLOW, kind: 'aabb', label: 'TRUCK',
          })
        }
        // The silhouette the pixel test actually walks. Where it sits inside the
        // yellow rectangle is the margin the box model would have thrown away.
        pushDebugBox({
          x: truckDrawX, y: truckDrawY,
          w: truckCollisionMask.width, h: truckCollisionMask.height,
          color: C.B_GREEN, kind: 'pixel', columns: truckCollisionMask.rows,
        })
        // The off-road footprint is a different mask answering a different
        // question, so it gets its own name and turns red when it is off.
        pushDebugBox({
          x: truckDrawX, y: truckDrawY,
          w: truckRoadMask.width, h: truckRoadMask.height,
          color: lastOffroad.severity > 0 ? C.B_RED : C.CYAN,
          kind: 'pixel', columns: truckRoadMask.rows,
        })
      }

      tickParticles(surfaceParticles, dt, 0.00022)

      if (engineStarted) updateEngine(v.speed, v.rpm, surface, input.brake, !v.stalled)

      const ctxAudio = getAudioContext()

      // Gear-shift feedback beep — only when a shift actually changed gear.
      if (v.gear !== gearBefore && !v.stalled && ctxAudio) {
        beep(v.gear > gearBefore ? 320 : 200, 35, ctxAudio.currentTime)
      }

      // Synchro refused a downshift — grind/clunk + flash the GEAR readout red.
      if (v.shiftBlocked) {
        gearBlockFlashMs = 300
        if (ctxAudio) {
          const now = ctxAudio.currentTime
          beep(80, 70, now); beep(52, 90, now + 0.05)
        }
      }

      // Engine stall / restart audio cues
      if (v.stalled && !wasStalled && ctxAudio) {
        const now = ctxAudio.currentTime
        beep(120, 120, now); beep(70, 200, now + 0.1); beep(45, 260, now + 0.25)
        flashBorder(C.B_RED, 2, 120)
      } else if (!v.stalled && wasStalled && ctxAudio) {
        beep(180, 70, ctxAudio.currentTime)  // ignition crank
      }
      wasStalled = v.stalled

      // Engine stalling — periodic cough/splutter while lugging (grace period)
      if (v.stallWarning && ctxAudio) {
        const now = ctxAudio.currentTime
        if (now - lastCoughS > 0.4) {
          beep(60 + Math.random() * 30, 55, now)
          lastCoughS = now
        }
      }

      // Redline — insistent high buzzer while over-revving (before burn-out)
      if (v.redlineWarning && ctxAudio) {
        const now = ctxAudio.currentTime
        if (now - lastBuzzS > 0.16) {
          beep(540, 35, now)
          lastBuzzS = now
        }
      }

      // Traffic — move vehicles, then visual screen-space collision.
      tickTraffic(v.distance, v.x, v.speed, dt, road)

      // Counted every frame the overlay is on collision: how many vehicles a
      // boxed collision would have called a crash, against how many the real one
      // does. The gap between them is the whole reason the pixel test exists.
      let aabbTouching = 0
      let pixelTouching = 0
      for (const tv of getVisibleTraffic(v.distance, TRAFFIC_COLLISION_DEPTH_M)) {
        // Close up the sprite crosses far more of the screen per frame than it
        // does of the road, so one test at its new position is not enough: an
        // oncoming car covers 18 scanlines between two frames at three metres.
        // Sweep the gap it just closed instead. Far away, and for anything not
        // approaching, this yields exactly one depth — today's cost.
        const closing = trafficClosingPerFrame(v.speed, tv.speed, tv.dir === 'oncoming', dt)
        if (rearApproach(tv.dir, tv.distM - v.distance, closing)) continue
        let hit = false
        const sweptDepths = trafficSweepDepths(tv.distM - v.distance, closing)

        for (const worldZ of sweptDepths) {
          // projectTrafficVehicle derives worldZ as `distM - cameraDistance`, so
          // asking for a depth means handing it the camera distance that produces one.
          const projected = projectTrafficVehicle(
            VIEWPORT_TOP, VIEWPORT_BOTTOM, tv.distM - worldZ, v.x, tv,
            (d) => getCurvatureAt(d),
          )
          if (!projected) continue

          // One frame drawn per swept depth, so the overlay shows the gap the
          // check actually closed rather than only where the vehicle ended up.
          if (debugWantsCollision()) {
            // Every swept depth as a dim ghost, so the gap the check closed is
            // visible; the vehicle's own position gets the pair that matters.
            const nearest = worldZ === sweptDepths[sweptDepths.length - 1]
            if (nearest) {
              const shape = rasterBounds(projected.raster)
              const vehicleAabb: Bounds | null = shape === null ? null : {
                left: projected.left + shape.left, top: projected.top + shape.top,
                w: shape.w, h: shape.h,
              }
              const boxed = vehicleAabb !== null && truckAabb !== null
                && aabbOverlap(truckAabb, vehicleAabb)
              if (boxed) aabbTouching++
              if (vehicleAabb) {
                pushDebugBox({
                  x: vehicleAabb.left, y: vehicleAabb.top, w: vehicleAabb.w, h: vehicleAabb.h,
                  color: boxed ? C.B_RED : C.B_YELLOW,
                  kind: 'aabb', label: tv.type.toUpperCase(),
                })
              }
              pushDebugBox({
                x: projected.left, y: projected.top, w: projected.w, h: projected.h,
                color: C.B_CYAN, kind: 'pixel', raster: projected.raster,
              })
            } else {
              pushDebugBox({
                x: projected.left, y: projected.top, w: projected.w, h: projected.h,
                color: C.CYAN, kind: 'plain',
              })
            }
          }

          if (checkTruckTrafficCollision(
            truckDrawX, truckDrawY,
            projected.left, projected.top, projected.w, projected.h,
            projected.raster,
            truckCollisionMask,
          )) {
            hit = true
            pixelTouching++
            break
          }
        }

        if (hit) {
          startCrash('crash')
          return
        }
      }

      // What a bug report needs and a screenshot cannot carry. SEED first: the
      // route is a pure function of it, so a seed plus a distance reproduces any
      // frame exactly. OFF is the off-road severity the physics is actually
      // being handed, not a redraw of the same thing the GRIP bar shows.
      //
      // Gated, and not for the arithmetic: `getVisibleTraffic` and
      // `getRoadsideObjects` each allocate an array, and a profile of a normal
      // drive already shows a minor GC on nearly every frame. A debug readout
      // must not be the thing that adds two more allocations to a frame that is
      // not displaying it.
      if (debugMode() !== 'off') setDebugFacts({
        seed: gameSeed,
        dist: `${v.distance.toFixed(0)}m`,
        surf: surface,
        grip: grip.toFixed(2),
        off: lastOffroad.severity.toFixed(2),
        // Pose against yaw, because they are the pair that explains the one
        // complaint a frame-time graph cannot: the yaw moves every frame and the
        // pose is one of nine, so a turn is smooth in the model and stepped on
        // the glass. Seeing both numbers at once is the whole point.
        cab: `${state(truckArticulation.cabAngle)} ${truckArticulation.cabYaw.toFixed(2)}`,
        trl: `${state(truckArticulation.trailerAngle)} ${truckArticulation.trailerYaw.toFixed(2)}`,
        traf: getVisibleTraffic(v.distance, TRAFFIC_VIEW_DISTANCE_M).length,
        // The pair Fox asked for: a boxed collision would have crashed `aabb`
        // times this frame; the real one crashed `pix` times. They should differ
        // whenever you brush past a vehicle, and `pix` should never lead.
        aabb: aabbTouching,
        pix: pixelTouching,
        scen: getRoadsideObjects(
          (gameSeed + 3) >>> 0, v.distance - 10, v.distance + SCENERY_VIEW_DISTANCE_M,
        ).length,
      })

      // Tire screech — steering on slippery surfaces
      if (ctxAudio && (surface === 'ice' || surface === 'snow') && v.speed > 45 && (input.steerLeft || input.steerRight)) {
        const now = ctxAudio.currentTime
        if (now - lastScreechAtS > SCREECH_COOLDOWN_S) {
          beep(160 + Math.random() * 60, 60, now)
          lastScreechAtS = now
        }
      }

      const skidIntensity = Math.min(1, Math.max(0, (Math.abs(v.vx) - 0.08) / 0.65))
      if (surface === 'snow' && v.speed > 8) {
        snowSprayAccum += dt * (0.085 + v.speed * 0.0016 + skidIntensity * 0.12)
        const count = Math.floor(snowSprayAccum)
        snowSprayAccum -= count
        emitWheelSpray(
          surfaceParticles, truckDrawX, truckDrawY, truckWheelPositions, v.vx, count,
          [C.CYAN, C.B_CYAN, C.B_WHITE],
          [0.07, 0.2],
          [360, 850],
        )
      }

      if ((surface === 'ice' || surface === 'snow') && skidIntensity > 0 && v.speed > 25) {
        skidSprayAccum += dt * skidIntensity * (input.brake ? 0.22 : 0.12)
        const count = Math.floor(skidSprayAccum)
        skidSprayAccum -= count
        emitWheelSpray(
          surfaceParticles, truckDrawX, truckDrawY, truckWheelPositions, v.vx, count,
          surface === 'ice' ? [C.B_CYAN, C.B_WHITE, C.B_YELLOW] : [C.B_WHITE, C.B_YELLOW],
          [0.13, 0.34],
          [180, 420],
          surface === 'ice' ? 2 : 1,
        )
      }

      if ((surface === 'sand' || surface === 'mud') && v.speed > 10) {
        snowSprayAccum += dt * (0.05 + v.speed * 0.001 + skidIntensity * 0.08)
        const count = Math.floor(snowSprayAccum)
        snowSprayAccum -= count
        emitWheelSpray(
          surfaceParticles, truckDrawX, truckDrawY, truckWheelPositions, v.vx, count,
          surface === 'sand' ? [C.YELLOW, C.B_YELLOW, C.WHITE] : [C.RED, C.B_RED, C.YELLOW],
          [0.045, 0.16],
          [300, 700],
        )
      }

      // ── Off-road warnings (pixel-perfect) ──
      const isOffRoad = lastOffroad.severity > 0
      const nearEdge = !isOffRoad && Math.min(lastOffroad.marginLeft, lastOffroad.marginRight) < EDGE_MARGIN_WARN_PX
      if (isOffRoad) offroadAccumS += dt / 1000
      else offroadAccumS = 0

      if (ctxAudio && v.speed > 10) {
        const now = ctxAudio.currentTime
        if (isOffRoad) {
          if (now - lastOffroadBeepS > OFFROAD_BEEP_COOLDOWN_S) {
            beep(80 + lastOffroad.severity * 120, 100, now)
            lastOffroadBeepS = now
          }
          if (!wasOffRoad) flashBorder(C.B_RED, 2, 120)
        } else if (nearEdge) {
          if (now - lastOffroadBeepS > 0.5) {
            beep(200, 30, now)
            lastOffroadBeepS = now
          }
        }
      }
      wasOffRoad = isOffRoad

      // A crash on the depot line must never also grant a new load.
      if (lastOffroad.severity >= OFFROAD_CRASH_SEVERITY || offroadAccumS > OFFROAD_TIMEOUT_S) {
        startCrash('offroad')
        return
      }

      // Low fuel
      if (ctxAudio && v.fuel > 0) {
        const now = ctxAudio.currentTime
        if (v.fuel < LOW_FUEL_CRITICAL) {
          if (now - lastFuelBeepS > LOW_FUEL_CRIT_BEEP_COOLDOWN_S) {
            beep(300, 40, now); beep(200, 40, now + 0.05)
            lastFuelBeepS = now
          }
        } else if (v.fuel < LOW_FUEL_WARN) {
          if (now - lastFuelBeepS > LOW_FUEL_BEEP_COOLDOWN_S) {
            beep(260, 60, now)
            lastFuelBeepS = now
          }
        }
      }

      if (surface === 'ice' && !isOffRoad) iceM += v.distance - previousM
      const award = trackManeuvers(maneuvers, score, v,
        getVisibleTraffic(v.distance, TRAFFIC_VIEW_DISTANCE_M, 100), isOffRoad, dt)
      if (award) {
        flash(award === 'pass' ? `CLEAN PASS +${PASS_BONUS}` : `STEADY HAND +${FOLLOW_BONUS}`, 1400)
        if (ctxAudio) beep(660, 75, ctxAudio.currentTime)
      }

      // Canister pickup
      const fuelGained = checkCanisterPickup(v.distance, v.x)
      const delivered = advanceProgress(progress, v, road, dt, fuelGained)
      if (fuelGained > 0) {
        flash(`+FUEL  +${CANISTER_TIME_BONUS_S}s`, 900)
        if (ctxAudio) beep(880, 40, ctxAudio.currentTime)
        flashBorder(C.B_YELLOW, 1, 100)
      }

      if (delivered) {
        fewestCans = Math.min(fewestCans, delivered.canisters)
        onDelivery?.(delivered, snapshot())
        // The new leg's budget, shown once. Without this the clock only ever
        // counts down and a veteran cannot read what the route is going to be —
        // which is half the reason the budget knows the road at all.
        const budgetS = Math.round(mission.lastBudgetMs / 1000)
        const bm = Math.floor(budgetS / 60).toString().padStart(2, '0')
        const bs = (budgetS % 60).toString().padStart(2, '0')
        flash(`NEW LOAD  ${bm}:${bs}`)
        if (ctxAudio) {
          playPattern([
            { freq: 523, dur: 80 }, { freq: 0, dur: 20 },
            { freq: 659, dur: 80 }, { freq: 0, dur: 20 },
            { freq: 784, dur: 120 },
          ])
        }
        flashBorder(C.B_GREEN, 3, 150)
      }

      // Game over
      if (v.fuel <= 0 && v.speed < 1) triggerGameOver('fuel')
      else if (isMissionExpired(mission)) triggerGameOver('timeout')

      function startCrash(reason: 'offroad' | 'crash') {
        crashReason = reason
        crashTimerMs = 0
        driveState = 'crashing'
        muteEngine()
        const audio = getAudioContext()
        if (audio) {
          beep(100, 200, audio.currentTime)
          beep(60, 300, audio.currentTime + 0.1)
          beep(40, 400, audio.currentTime + 0.3)
        }
        flashBorder(C.B_RED, 6, 80)
      }

      function triggerGameOver(reason: 'fuel' | 'offroad' | 'timeout' | 'crash') {
        gameOverFired = true
        stopEngine()
        onRunEnd({ ...snapshot(), reason })
      }
    },

    onExit() {
      listeners.abort()
      // Already silent after a game over or a quit; this covers any other exit.
      stopEngine()
    },

    render(ctx) {
      ctx.fillStyle = C.BLACK
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)

      const fuelWarn = v.fuel < LOW_FUEL_WARN
      const fuelCrit = v.fuel < LOW_FUEL_CRITICAL

      const visible = getVisibleCanisters(v.distance, PERSPECTIVE_K)
      const warning = brakeWarning(v.distance, v.speed, weightT, road)
      drawTopBar(ctx, {
        brakeWarning: warning,
        followingM: maneuvers.followingM,
        fuelGuide: visible[0] ? fuelGuide(visible[0], v.distance, v.x) : null,
        distance: v.distance, score: score.points, elapsedMs,
        dangerAhead: isDangerAhead(v.distance),
        curveAhead: sharpCurveAhead(v.distance),
        iceAheadBlink: blinkPhase,
        lowFuel: fuelWarn,
        lowFuelBlink: fuelCrit ? blinkPhase : (fuelWarn && !blinkPhase),
      })

      drawStarField(ctx, VIEWPORT_TOP, VIEWPORT_BOTTOM)
      drawRoad(ctx, VIEWPORT_TOP, VIEWPORT_BOTTOM, v.distance, v.x,
        (d) => getSurfaceAt(d), (d) => getCurvatureAt(d))

      const roadside = getRoadsideObjects(
        (gameSeed + 3) >>> 0,
        v.distance - 10,
        v.distance + SCENERY_VIEW_DISTANCE_M,
      )
      drawRoadsideObjects(ctx, VIEWPORT_TOP, VIEWPORT_BOTTOM, v.distance, v.x, roadside,
        (d) => getCurvatureAt(d))

      if (warning) drawBrakeSigns(ctx, warning, v.distance, v.x, getCurvatureAt)

      clearPendingGlow()
      const glowSpots = pendingGlow()
      const traffic = getVisibleTraffic(v.distance, TRAFFIC_VIEW_DISTANCE_M)
      drawTraffic(ctx, VIEWPORT_TOP, VIEWPORT_BOTTOM, v.distance, v.x, traffic,
        (d) => getCurvatureAt(d), glowSpots)

      drawCanisters(ctx, VIEWPORT_TOP, VIEWPORT_BOTTOM, v.distance, v.x, visible,
        (d) => getCurvatureAt(d))
      renderParticles(ctx, surfaceParticles)

      const truckX = GAME_WIDTH / 2 + v.x * 50
      let shakeX = 0
      let shakeY = 0
      if (driveState === 'crashing') {
        const tick = Math.floor(crashTimerMs / 33)
        shakeX = ((hash(tick) * 8) | 0) - 4
        shakeY = ((hash(tick + 7) * 4) | 0) - 2
      }
      // The brake reaches the sprite as well as the glow: the lamps go BRIGHT in
      // the framebuffer, so it reads with `?glow=0` too. Only while actually
      // driving — a paused or crashing frame is not the player standing on the
      // pedal. The stalled engine is deliberately not a condition: pressing the
      // brake lights the lamps whether or not the engine is running.
      const brakeLightsOn = driveState === 'playing' && braking
      drawPlayerTruck(
        ctx, truckX + shakeX, VIEWPORT_BOTTOM - 2 + shakeY,
        truckArticulation, brakeLightsOn, -v.vx * 1.5,
      )

      // The truck's own lamps are dead metal while the engine is out — a stalled
      // truck on the ice is exactly the moment the game should stop reassuring.
      if (driveState === 'playing' && !v.stalled) {
        pushPlayerTruckLampSpots(
          glowSpots, truckX + shakeX, VIEWPORT_BOTTOM - 2 + shakeY,
          truckArticulation, braking, -v.vx * 1.5,
        )
      }
      // Nothing is blitted here. The lights are handed to `main.ts`, which lays
      // them over the frame *after* the scanlines — see `vehicleGlow.ts`.

      const timeLeftSec = Math.ceil(mission.timerMs / 1000)
      const tlMin = Math.floor(timeLeftSec / 60).toString().padStart(2, '0')
      const tlSec = (timeLeftSec % 60).toString().padStart(2, '0')

      const currentGrip = getGripAt(v.distance)
      drawHUD(ctx, {
        speed: v.speed,
        rpm: v.rpm,
        gear: v.gear,
        gearAlert: gearBlockFlashMs > 0,
        fuelPct: v.fuel,
        gripPct: currentGrip,
        missionText: 'DELIVER',
        missionDist: remainingM(mission, v.distance) / 1000,
        missionTimeLeft: `${tlMin}:${tlSec}`,
        buildNumber: __BUILD_NUMBER__,
        weightT,
        clutchIn: v.clutchIn,
        targetRpm: v.targetRpm,
      })

      // ── Overlays ──
      if (flashText && driveState === 'playing') {
        drawTextCentered(ctx, flashText, 36, COLS, C.B_GREEN, C.BLACK)
      }
      if (driveState === 'waiting') {
        if (isCranking) {
          drawTextCentered(ctx, 'STARTING...', 56, COLS, C.B_GREEN, C.BLACK)
        } else if (blinkPhase) {
          drawTextCentered(ctx, 'HOLD ENTER', 56, COLS, C.B_YELLOW, C.BLACK)
        }
      }
      if (driveState === 'playing' && v.stalled) {
        drawTextCentered(ctx, 'ENGINE STALLED', 44, COLS, C.B_RED, C.BLACK)
        if (isCranking) {
          drawTextCentered(ctx, 'STARTING...', 60, COLS, C.B_GREEN, C.BLACK)
        } else if (blinkPhase) {
          drawTextCentered(ctx, 'HOLD ENTER', 60, COLS, C.B_YELLOW, C.BLACK)
        }
      } else if (driveState === 'playing' && v.stallWarning && blinkPhase) {
        drawTextCentered(ctx, 'ENGINE STALLING', 44, COLS, C.B_YELLOW, C.BLACK)
        drawTextCentered(ctx, 'SHIFT DOWN  A', 60, COLS, C.B_YELLOW, C.BLACK)
      } else if (driveState === 'playing' && v.redlineWarning && blinkPhase) {
        drawTextCentered(ctx, 'ENGINE REDLINE', 44, COLS, C.B_RED, C.BLACK)
        drawTextCentered(ctx, 'SHIFT UP  D', 60, COLS, C.B_YELLOW, C.BLACK)
      }
      if (driveState === 'paused') {
        if (blinkPhase) drawTextCentered(ctx, 'PAUSED', 56, COLS, C.B_RED, C.B_YELLOW)
        drawTextCentered(ctx, 'ESC - END RUN', 72, COLS, C.B_WHITE, C.BLACK)
      }
      if (driveState === 'confirmQuit') {
        drawTextCentered(ctx, 'END THIS RUN?', 44, COLS, C.B_YELLOW, C.BLACK)
        drawTextCentered(ctx, 'ESC = YES   OTHER KEY = NO', 60, COLS, C.B_WHITE, C.BLACK)
      }
    },
  }
}
