import type { RunSummary } from './runStats.ts'

export const POSTCARDS = {
  'last-bend':      { title: 'LAST BEND', km: 5 },
  'the-crossing':   { title: 'THE CROSSING', km: 10 },
  'mountain-pass':  { title: 'MOUNTAIN PASS', km: 15 },
  'night-shift':    { title: 'NIGHT SHIFT', km: 20 },
  'lights-of-home': { title: 'LIGHTS OF HOME', km: 25 },
  'whiteout':       { title: 'WHITEOUT', km: 30 },
  'the-bridge':     { title: 'THE BRIDGE', km: 35 },
  'convoy':         { title: 'CONVOY', km: 40 },
  'last-ferry':     { title: 'LAST FERRY', km: 45 },
  'northern-dawn':  { title: 'NORTHERN DAWN', km: 50 },
  'ice-road-legend': { title: 'ICE ROAD LEGEND', km: 100 },
  recovery: { title: 'LOST CONTROL', km: null },
  empty:    { title: 'OUT OF FUEL', km: null },
  closed:   { title: 'MISSED DELIVERY', km: null },
} as const

export type Postcard = keyof typeof POSTCARDS
export const ALBUM = Object.keys(POSTCARDS) as Postcard[]
const cycle = ALBUM.filter(id => (POSTCARDS[id].km ?? Infinity) <= 50)

/** One-based delivery count. The centenary is a one-off, even at 200 km. */
export function deliveryCard(leg: number): Postcard {
  if (!Number.isSafeInteger(leg) || leg < 1) throw new RangeError('Expected a positive delivery number')
  return leg === 20 ? 'ice-road-legend' : cycle[(leg - 1) % cycle.length]!
}

export function endingCard(reason: RunSummary['reason']): Postcard | null {
  switch (reason) {
    case 'crash':
    case 'offroad': return 'recovery'
    case 'fuel': return 'empty'
    case 'timeout': return 'closed'
    case 'quit': return null
  }
}
