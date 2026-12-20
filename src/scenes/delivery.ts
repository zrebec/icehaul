import {
  C, consumeAnyKey, consumeFlag, consumePause, getCharRow, isHeld, playPattern,
  popScene, pushScene, replaceScene, resetInput, tickMovement, type Scene, type SceneManager,
} from 'zx-kit'
import { LEG_DISTANCE_M } from '../config.ts'
import { deliveryCard, POSTCARDS } from '../game/postcards.ts'
import type { DeliveryReceipt } from '../game/progress.ts'
import { formatClock } from '../game/runStats.ts'
import { drawPostcard } from '../render/postcards.ts'
import { reportLine, reportPanel } from './report.ts'

const REVEAL_MS = 1100
const pct = (amount: number) => Math.round(amount * 100) + '%'

function drawReceipt(ctx: CanvasRenderingContext2D, r: DeliveryReceipt): void {
  const title = POSTCARDS[deliveryCard(r.index)].title
  reportPanel(ctx, title, r.distanceM / 1000 + ' KM', C.B_YELLOW)
  reportLine(ctx, 18, `LOAD ${r.index}   ${formatClock(r.elapsedMs)}`, '+' + r.points + ' PTS', C.B_YELLOW)
  reportLine(ctx, 19, 'CANS ' + r.canisters, `+${pct(r.fuelAdded)}   TANK ${pct(r.tank)}`, C.B_GREEN)
  // Match the HUD at both ends of the transaction. Rounding each term
  // separately can leave a one-second discrepancy on the receipt.
  const bank = Math.ceil(r.carriedMs / 1000) * 1000
  const total = Math.ceil(r.timeLeftMs / 1000) * 1000
  reportLine(ctx, 20, 'BANK ' + formatClock(bank), 'NEXT +' + formatClock(total - bank), C.WHITE)
  const depotKm = (r.distanceM + LEG_DISTANCE_M) / 1000
  reportLine(ctx, 21, 'TIME ' + formatClock(total), 'DEPOT ' + depotKm + ' KM', C.B_WHITE)
  reportLine(ctx, 23, '< > PICTURE', 'ENTER DRIVE', C.B_CYAN)
}

/** Replacing the top scene keeps the same drive frozen under the countdown.
 * Only popScene resumes it. Fresh throttle/steering during the count survive. */
function countdown(scenes: SceneManager): Scene {
  let remaining = 3000
  return {
    name: 'countdown',
    update(dt) {
      remaining -= dt
      if (remaining <= 0) popScene(scenes)
    },
    onExit() {
      consumePause()
      consumeAnyKey()
      consumeFlag()
    },
    render(ctx) {
      const n = Math.ceil(remaining / 1000)
      ctx.save()
      // A double-size ROM numeral, still in native game coordinates.
      ctx.fillStyle = n === 1 ? C.B_GREEN : C.B_YELLOW
      ctx.fillRect(104, 48, 48, 16)
      ctx.fillStyle = C.BLACK
      for (let y = 0; y < 8; y++) {
        const bits = getCharRow(48 + n, y)
        for (let x = 0; x < 8; x++) {
          if (bits & (128 >> x)) ctx.fillRect(120 + x * 2, 48 + y * 2, 2, 2)
        }
      }
      ctx.restore()
    },
  }
}

export function showDelivery(scenes: SceneManager, receipt: DeliveryReceipt): void {
  let elapsed = 0
  let enterHeld = false
  let picture = false
  pushScene(scenes, {
    name: 'delivery',
    onEnter() {
      resetInput()
      playPattern([
        { freq: 523, dur: 80 }, { freq: 0, dur: 20 },
        { freq: 659, dur: 80 }, { freq: 0, dur: 20 },
        { freq: 784, dur: 120 }, { freq: 0, dur: 40 },
        { freq: 1047, dur: 240 },
      ])
    },
    update(dt) {
      elapsed += dt
      const dir = tickMovement(dt)
      const enter = isHeld('Enter')
      const confirm = consumeFlag() || (enter && !enterHeld)
      enterHeld = enter
      const key = consumeAnyKey()
      if (elapsed < REVEAL_MS) return
      if (confirm) replaceScene(scenes, countdown(scenes))
      else if (key && dir) picture = !picture
    },
    onExit: resetInput,
    render(ctx) {
      drawPostcard(ctx, deliveryCard(receipt.index))
      if (elapsed >= REVEAL_MS && !picture) drawReceipt(ctx, receipt)
    },
  })
}
