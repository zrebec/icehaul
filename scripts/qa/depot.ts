/** Vite dev only. No high score or logbook writes at any point in this run. */
import {
  C, currentScene, drawScanlines, initAudio, renderScenes, replaceScene,
  resetInput, resumeAudio, setupCanvas, updateScenes,
} from 'zx-kit'
import { CANVAS_SCALE, GAME_HEIGHT, GAME_WIDTH, SCANLINE_ALPHA } from '../../src/config.ts'
import { center, pageHeader } from '../../src/scenes/menuScreen.ts'
import { createGameOverScene } from '../../src/scenes/gameover.ts'
import { showDelivery } from '../../src/scenes/delivery.ts'
import { loadPrefs } from '../../src/game/prefs.ts'
import { renderPendingLampGlow } from '../../src/render/vehicleGlow.ts'
import { runTrafficRoute } from './liveDrive.ts'

const canvas = document.querySelector<HTMLCanvasElement>('#game')!
const ctx = setupCanvas(canvas, CANVAS_SCALE, GAME_WIDTH, GAME_HEIGHT)
canvas.style.width = canvas.style.height = ''
const stop = new URLSearchParams(location.search).get('stop')
const collision = stop === 'crash'
const seed = collision ? 128560 : 534501
const legs = stop === '10' ? 2 : 1
const target = (legs * 5) + ' KM'
const volume = loadPrefs(location.search).volume
pageHeader(ctx, 'DEPOT TEST')
center(ctx, collision ? 'DRIVING TO COLLISION...' : 'DRIVING TO ' + target + '...', 10, C.B_YELLOW)
requestAnimationFrame(() => requestAnimationFrame(prepare))

function prepare(): void {
  const trip = runTrafficRoute(seed, legs)
  const { scenes, loads, drive } = trip
  const receipt = loads[legs - 1]
  if (collision ? trip.end?.reason !== 'crash' : !receipt) throw new Error(trip.report())
  resetInput()
  pageHeader(ctx, 'DEPOT TEST', collision ? 'COLLISION' : target)
  center(ctx, 'SEED ' + seed, 7, C.WHITE)
  center(ctx, collision ? 'PRESS ENTER FOR RESULT' : 'PRESS ENTER FOR DELIVERY', 10, C.B_YELLOW)
  center(ctx, collision ? 'S SAVES A PICTURE' : 'TAKE OVER AFTER 3-2-1', 12, C.B_GREEN)
  center(ctx, 'PRACTICE ONLY - NO SAVES', 18, C.CYAN)
  drawScanlines(ctx, SCANLINE_ALPHA)
  console.log(trip.report())

  let last = 0
  function leave() {
    trip.dispose()
    location.assign('/?tape=0&seed=' + seed)
  }
  function frame(now: number) {
    updateScenes(scenes, Math.min(50, now - last))
    last = now
    if (trip.end && currentScene(scenes) === drive) {
      if (trip.end.reason === 'quit') return leave()
      replaceScene(scenes, createGameOverScene(trip.end, { best: null, rank: null, newBest: false }, leave))
    }
    const top = currentScene(scenes)
    if (top?.name === 'delivery') top.render(ctx)
    else renderScenes(scenes, ctx)
    drawScanlines(ctx, SCANLINE_ALPHA)
    renderPendingLampGlow(ctx)
    requestAnimationFrame(frame)
  }
  function start(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.repeat) return
    window.removeEventListener('keydown', start)
    if (typeof AudioContext !== 'undefined') {
      initAudio(volume)
      resumeAudio()
    }
    if (receipt) showDelivery(scenes, receipt)
    last = performance.now()
    requestAnimationFrame(frame)
  }
  window.addEventListener('keydown', start)
}
