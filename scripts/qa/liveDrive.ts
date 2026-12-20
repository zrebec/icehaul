import {
  createSceneManager, currentScene, initInput, popScene, pushScene, resetInput, updateScenes,
} from 'zx-kit'
import { CRANK_NEEDED_MS } from '../../src/config.ts'
import { createDriveScene } from '../../src/scenes/drive.ts'
import { showDelivery } from '../../src/scenes/delivery.ts'
import { getVisibleTraffic } from '../../src/game/traffic.ts'
import { getVisibleCanisters } from '../../src/game/canisters.ts'
import type { RunSummary } from '../../src/game/runStats.ts'
import type { DeliveryReceipt } from '../../src/game/progress.ts'
import { createDriver, hold, STEP_MS } from './driver.ts'

/** Stop at the final handover, so a browser can take over from this exact tick. */
export function runTrafficRoute(seed: number, legs: number) {
  const scenes = createSceneManager()
  const driver = createDriver()
  const loads: DeliveryReceipt[] = []
  let end: RunSummary | null = null
  let resumes = 0
  initInput()
  resetInput()
  const drive = createDriveScene(stats => { end = stats }, seed, receipt => {
    loads.push(receipt)
    if (loads.length !== legs) showDelivery(scenes, receipt)
  })
  pushScene(scenes, drive)
  hold('Enter', true)
  for (let ms = 0; ms <= CRANK_NEEDED_MS; ms += STEP_MS) updateScenes(scenes, STEP_MS)
  hold('Enter', false)

  function state() {
    const m = drive.vehicle.distance
    return JSON.stringify([
      drive.vehicle, drive.stats, drive.mission,
      getVisibleTraffic(m, 500, 100), getVisibleCanisters(m, 200),
    ])
  }
  for (let i = 0; !end && loads.length < legs && i < legs * 30000; i++) {
    if (currentScene(scenes) !== drive) {
      const frozen = state()
      updateScenes(scenes, 12000)
      hold('Enter', true)
      updateScenes(scenes, STEP_MS)
      hold('Enter', false)
      for (let t = 0; t < 3000; t += STEP_MS) updateScenes(scenes, STEP_MS)
      if (currentScene(scenes) !== drive || state() !== frozen) throw new Error('Drive changed during delivery')
      resumes++
    }
    driver.drive(drive.vehicle)
    updateScenes(scenes, STEP_MS)
  }
  return {
    scenes, drive, loads, resumes,
    get end(): RunSummary | null { return end },
    oncoming: driver.oncoming.size,
    buses: driver.buses.size,
    report() {
      const { distance, canisters, score, maneuvers, elapsedMs } = drive.stats
      const receipts = loads.map(r => [r.canisters, Math.round(r.carriedMs / 1000), Math.round((r.tank - r.fuelAdded) * 100)])
      return `route ${seed} ${end?.reason ?? 'arrived'} ${Math.round(distance)}m ${Math.round(elapsedMs / 1000)}s ` +
        `${canisters} cans ${score}pts ${maneuvers.follows}f ${maneuvers.passes}p ${driver.oncoming.size}on ${driver.buses.size}bus ${JSON.stringify(receipts)}`
    },
    dispose() {
      while (currentScene(scenes)) popScene(scenes)
      resetInput()
    },
  }
}
