import { drawScanlines } from 'zx-kit'
import { GAME_HEIGHT, GAME_WIDTH, SCANLINE_ALPHA } from '../../config.ts'
import { POSTCARDS, type Postcard } from '../../game/postcards.ts'
import { availableCards, drawPostcard } from '../postcards.ts'

/** Standalone art inspection. Never opens a run, profile or leaderboard. */
export function previewPostcards(canvas: HTMLCanvasElement, first: Postcard): void {
  canvas.width = GAME_WIDTH
  canvas.height = GAME_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('postcards: missing 2d context')
  const url = new URL(window.location.href)
  let index = availableCards.indexOf(first)
  const paint = () => {
    const id = availableCards[index]!
    document.title = POSTCARDS[id].title + ' · Ice Haul'
    drawPostcard(ctx, id)
    if (url.searchParams.get('scanlines') === '1') drawScanlines(ctx, SCANLINE_ALPHA)
  }
  paint()
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      url.searchParams.delete('postcard')
      url.searchParams.set('tape', '0')
      window.location.assign(url)
      return
    }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    const n = availableCards.length
    index = (index + (e.key === 'ArrowLeft' ? -1 : 1) + n) % n
    const id = availableCards[index]!
    url.searchParams.set('postcard', String(POSTCARDS[id].km ?? id))
    window.history.replaceState(null, '', url)
    paint()
  })
}
