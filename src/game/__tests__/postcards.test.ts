import { describe, it, expect } from 'vitest'
import { deliveryCard, endingCard, POSTCARDS } from '../postcards.ts'

describe('the infinite route and its album', () => {
  it('gives each of the first ten loads a different illustration', () => {
    const first = Array.from({ length: 10 }, (_, i) => deliveryCard(i + 1))
    expect(new Set(first).size).toBe(10)
    expect(first[0]).toBe('last-bend')
    expect(first[9]).toBe('northern-dawn')
    expect(POSTCARDS[deliveryCard(5)].title).toBe('LIGHTS OF HOME')
  })

  it('cycles by 50 km with a single special delivery at exactly 100 km', () => {
    for (let leg = 11; leg <= 2000; leg++) {
      expect(deliveryCard(leg)).toBe(leg === 20 ? 'ice-road-legend' : deliveryCard((leg - 1) % 10 + 1))
    }
    expect(deliveryCard(30)).toBe('northern-dawn')
    expect(deliveryCard(40)).toBe('northern-dawn')
  })

  it('keeps three endings, including a common recovery truck after losing control', () => {
    expect(endingCard('crash')).toBe('recovery')
    expect(endingCard('offroad')).toBe('recovery')
    expect(endingCard('fuel')).toBe('empty')
    expect(endingCard('timeout')).toBe('closed')
    expect(endingCard('quit')).toBeNull()
    expect(Object.keys(POSTCARDS)).toHaveLength(14)
  })
})
