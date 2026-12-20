import {
  C, blinkVisible, consumeAnyKey, drawBitmapAttrs, drawTapeStripes, drawText,
  getAudioContext, getMasterGain, parseSCR, resetInput, tickMovement,
  type Scene,
} from 'zx-kit'
import { sideA, screenRow, tapeAt, tapePCM } from '../audio/tape.ts'
import { GAME_WIDTH, GAME_HEIGHT } from '../config.ts'

const HOLD_PICTURE_S = 0.8

/** The tape and screen follow the same clock, including after a hidden tab. */
function playTape() {
  const audio = getAudioContext()
  const master = getMasterGain()
  if (!audio || !master || audio.state === 'closed') {
    const start = performance.now()
    return { position: () => (performance.now() - start) / 1000, stop() {} }
  }
  const pcm = tapePCM(sideA, audio.sampleRate)
  const buffer = audio.createBuffer(1, pcm.length, audio.sampleRate)
  buffer.copyToChannel(pcm, 0)
  const source = audio.createBufferSource()
  source.buffer = buffer
  const level = audio.createGain()
  level.gain.value = 0.25 // Strana B WAV peak, before the player's volume
  source.connect(level).connect(master)
  const start = audio.currentTime
  source.start(start)
  return {
    position: () => audio.currentTime - start,
    stop() {
      source.stop()
      source.disconnect()
      level.disconnect()
    },
  }
}

function pictureLayers() {
  const { bitmap, attrs } = parseSCR(sideA.screen)
  function layer(map: typeof attrs) {
    const canvas = document.createElement('canvas')
    canvas.width = GAME_WIDTH
    canvas.height = GAME_HEIGHT
    drawBitmapAttrs(canvas.getContext('2d')!, bitmap, map, 0, 0)
    return canvas
  }
  const color = layer(attrs)
  const mono = layer({ ...attrs, inks: Array(768).fill(C.WHITE), papers: Array(768).fill(C.BLACK) })
  return { color, mono }
}

/** Only a cold boot creates this scene. The border is outside screen RAM. */
export function createLoadingScene(showMenu: () => void): Scene {
  let player: ReturnType<typeof playTape> | undefined
  let layers: ReturnType<typeof pictureLayers> | undefined
  let border: HTMLCanvasElement | undefined
  let elapsedMs = 0
  let seconds = 0
  return {
    name: 'loading',
    onEnter() {
      border = document.createElement('canvas')
      border.width = GAME_WIDTH + 32
      border.height = GAME_HEIGHT + 32
      border.id = 'tape-border'
      document.getElementById('game')?.before(border)
    },
    update(dt) {
      elapsedMs += dt
      tickMovement(dt)
      if (consumeAnyKey()) {
        if (player) {
          showMenu()
          return
        }
        player = playTape()
      }
      if (!player) return
      seconds = player.position()
      if (seconds >= sideA.duration + HOLD_PICTURE_S) showMenu()
    },
    onExit() {
      player?.stop()
      border?.remove()
      resetInput()
    },
    render(ctx) {
      ctx.fillStyle = C.BLACK
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)
      if (!player) {
        drawText(ctx, 'LOAD ""', 0, 184, C.WHITE, C.BLACK)
        if (blinkVisible(elapsedMs, 320)) drawText(ctx, 'L', 56, 184, C.BLACK, C.WHITE)
        return
      }

      const { phase, bytes } = tapeAt(sideA, seconds)
      const pilot = phase === 'pilot'
      if (border) drawTapeStripes(border.getContext('2d')!, seconds * 1000, {
        side: 'border', band: 16, width: border.width, height: border.height,
        colors: pilot ? [C.RED, C.CYAN] : phase === 'data' ? [C.BLUE, C.YELLOW] : [C.BLACK],
        speed: pilot ? 6 : 9, stripeHeight: pilot ? 8 : 4,
      })
      if (bytes === 0) return
      const { mono, color } = layers ??= pictureLayers()
      if (bytes < 6144) {
        for (let i = 0; i < bytes; i += 32) {
          const y = screenRow(i >> 5)
          const w = Math.min(32, bytes - i) * 8
          ctx.drawImage(mono, 0, y, w, 1, 0, y, w, 1)
        }
        return
      }

      // Attributes arrive left to right, eight raster lines at a time.
      ctx.drawImage(mono, 0, 0)
      const h = ((bytes - 6144) >> 5) * 8
      const w = (bytes & 31) * 8
      if (h) ctx.drawImage(color, 0, 0, GAME_WIDTH, h, 0, 0, GAME_WIDTH, h)
      if (w) ctx.drawImage(color, 0, h, w, 8, 0, h, w, 8)
    },
  }
}
