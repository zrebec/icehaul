import { describe, it, expect } from 'vitest'
import { ALBUM, POSTCARDS } from '../../game/postcards.ts'
import { cardFromSearch, screenFor, availableCards } from '../postcards.ts'

describe('native postcard reader', () => {
  it('loads the milestone plates and memoizes each parsed bitmap', () => {
    expect(availableCards.slice(0, 5)).toEqual(ALBUM.slice(0, 5))
    for (const card of availableCards) {
      const parsed = screenFor(card)
      expect(parsed.bitmap.width).toBe(256)
      expect(parsed.bitmap.height).toBe(192)
      expect(screenFor(card)).toBe(parsed)
      expect(cardFromSearch('?postcard=' + card)).toBe(card)
      if (POSTCARDS[card].km !== null) expect(cardFromSearch('?postcard=' + POSTCARDS[card].km)).toBe(card)
    }
  })
  it('leaves normal boot and unknown keys alone', () => {
    for (const s of ['', '?seed=42', '?postcard=0', '?postcard=null', '?postcard=constructor']) {
      expect(cardFromSearch(s)).toBeUndefined()
    }
  })
})
