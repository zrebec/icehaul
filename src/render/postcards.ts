import { drawBitmapAttrs, parseSCR } from 'zx-kit'
import { inlineBytes } from '../assets/bytes.ts'
import { ALBUM, POSTCARDS, type Postcard } from '../game/postcards.ts'

const files = import.meta.glob<string>('../assets/postcards/*.scr', {
  eager: true, import: 'default', query: '?url&inline',
})
const cache = new Map<Postcard, ReturnType<typeof parseSCR>>()
const file = (id: Postcard) => files[`../assets/postcards/${id}.scr`]

export const availableCards = ALBUM.filter(id => file(id) !== undefined)

export function screenFor(id: Postcard): ReturnType<typeof parseSCR> {
  const cached = cache.get(id)
  if (cached) return cached
  const screen = parseSCR(inlineBytes(file(id)!))
  cache.set(id, screen)
  return screen
}

export function drawPostcard(ctx: CanvasRenderingContext2D, id: Postcard, y = 0): void {
  const { bitmap, attrs } = screenFor(id)
  drawBitmapAttrs(ctx, bitmap, attrs, 0, y)
}

export function cardFromSearch(search: string): Postcard | undefined {
  const key = new URLSearchParams(search).get('postcard')
  return availableCards.find(id => id === key || (POSTCARDS[id].km !== null && String(POSTCARDS[id].km) === key))
}
