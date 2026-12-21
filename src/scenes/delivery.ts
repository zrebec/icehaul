import {
  C, consumeAnyKey, consumeFlag, consumePause, getCharRow, playPattern,
  popScene, pushScene, replaceScene, type Scene, type SceneManager,
} from 'zx-kit'
import { LEG_DISTANCE_M } from '../config.ts'
import { deliveryCard, POSTCARDS } from '../game/postcards.ts'
import { formatClock, type DeliveryReport } from '../game/runStats.ts'
import { formatSeedRoute } from '../game/seed.ts'
import { drawFigures, drawReportArt } from './drivingReport.ts'
import { createReportPages, reportLine, reportPanel } from './report.ts'

const REVEAL_MS = 1100
const pct = (amount: number) => Math.round(amount * 100) + '%'

function drawReceipt(ctx: CanvasRenderingContext2D, r: DeliveryReport, showTotal: boolean): void {
  const title = POSTCARDS[deliveryCard(r.index)].title
  reportPanel(ctx, title, r.distanceM / 1000 + ' KM', C.B_YELLOW)
  const { run } = r
  if (showTotal) {
    drawFigures(ctx, 'RUN TOTAL', run.seed, run, run.distance, 'SCORE ' + run.score)
    reportLine(ctx, 18, 'ROUTE', formatSeedRoute(run.seed), C.B_WHITE)
    reportLine(ctx, 19, 'DELIVERIES ' + run.deliveries, 'STAMPS ' + run.stamps.length, C.B_GREEN)
    reportLine(ctx, 20, 'NEXT DEPOT', (r.distanceM + LEG_DISTANCE_M) / 1000 + ' KM', C.B_YELLOW)
    reportLine(ctx, 23, '< PIC  LEG >', 'ENTER DRIVE', C.B_CYAN)
    return
  }
  drawFigures(ctx, 'LOAD ' + r.index, run.seed, r, LEG_DISTANCE_M, '+' + r.points + ' PTS')
  reportLine(ctx, 18, '+' + pct(r.fuelAdded) + ' FUEL', 'TANK ' + pct(r.tank), C.B_GREEN)
  // Match the HUD at both ends of the transaction. Rounding each term
  // separately can leave a one-second discrepancy on the receipt.
  const bank = Math.ceil(r.carriedMs / 1000) * 1000
  const total = Math.ceil(r.timeLeftMs / 1000) * 1000
  reportLine(ctx, 19, 'BANK ' + formatClock(bank), 'NEXT +' + formatClock(total - bank), C.WHITE)
  const depotKm = (r.distanceM + LEG_DISTANCE_M) / 1000
  reportLine(ctx, 20, 'NEXT TIME ' + formatClock(total), 'DEPOT ' + depotKm + ' KM', C.B_WHITE)
  reportLine(ctx, 23, '< TOTAL  PIC >', 'ENTER DRIVE', C.B_CYAN)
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

export function showDelivery(scenes: SceneManager, receipt: DeliveryReport): void {
  const pages = createReportPages({
    pages: ['RECEIPT', 'PICTURE', 'TOTAL'], revealMs: REVEAL_MS,
    seed: receipt.run.seed, distanceM: receipt.distanceM,
    advance() { replaceScene(scenes, countdown(scenes)) },
    draw(ctx, current) {
      const report = current === 'RECEIPT' || current === 'TOTAL'
      drawReportArt(ctx, deliveryCard(receipt.index), report)
      if (report) drawReceipt(ctx, receipt, current === 'TOTAL')
    },
  })
  pushScene(scenes, {
    name: 'delivery',
    onEnter() {
      pages.open()
      playPattern([
        { freq: 523, dur: 80 }, { freq: 0, dur: 20 },
        { freq: 659, dur: 80 }, { freq: 0, dur: 20 },
        { freq: 784, dur: 120 }, { freq: 0, dur: 40 },
        { freq: 1047, dur: 240 },
      ])
    },
    update: pages.update,
    onExit: pages.close,
    render: pages.render,
  })
}
