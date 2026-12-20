import { createSaveProfile, readSave, writeSave } from 'zx-kit'
import { ALBUM, deliveryCard, endingCard, type Postcard } from './postcards.ts'
import type { RunStats, RunSummary } from './runStats.ts'
import { isRouteSeed } from './seed.ts'
import { STAMP_IDS, type Stamp } from './stamps.ts'

export interface LogbookData {
  totalM: number
  longestM: number
  deliveries: number
  stamps: Stamp[]
  cards: Postcard[]
  routes: Record<number, number>
}

export interface RouteRecord {
  best: number
  newBest: boolean
}

type Entry = RunStats & { reason?: RunSummary['reason'] }

function meters(value: unknown): number {
  return typeof value === 'number' && value > 0 && value <= Number.MAX_SAFE_INTEGER ? value : 0
}

function sanitize(raw?: Partial<LogbookData> | null): LogbookData {
  const routes: Record<number, number> = {}
  for (const [key, score] of Object.entries(raw?.routes ?? {})) {
    const seed = Number(key)
    if (isRouteSeed(seed) && key === String(seed) && Number.isSafeInteger(score) && score > 0) {
      routes[seed] = score
    }
  }
  const count = raw?.deliveries ?? 0
  return {
    totalM: meters(raw?.totalM),
    longestM: meters(raw?.longestM),
    deliveries: Number.isSafeInteger(count) && count > 0 ? count : 0,
    stamps: STAMP_IDS.filter(id => Array.isArray(raw?.stamps) && raw.stamps.includes(id)),
    cards: ALBUM.filter(id => Array.isArray(raw?.cards) && raw.cards.includes(id)),
    routes,
  }
}

/** Open once at boot. Memory stays authoritative if the browser blocks storage. */
export function openLogbook() {
  let data = sanitize()
  const profile = createSaveProfile<LogbookData>({
    key: 'iceroads-logbook',
    version: 1,
    serialize: () => data,
    deserialize: raw => { data = sanitize(raw) },
  })

  function canWrite(): boolean {
    const result = readSave(profile)
    return result.ok || (result.reason !== 'disabled' && result.reason !== 'version_unsupported')
  }
  let writable = canWrite()
  let dirty = false

  return {
    get data(): Readonly<LogbookData> { return data },
    get temporary() { return !writable || dirty },

    /** A delivery and the end screen both supply totals since ignition. Credit
     * only the delta, keeping the route record from before this run for ties. */
    startRun() {
      let creditedM = 0
      let delivered = 0
      let previousBest: number | undefined
      return (run: Entry): RouteRecord => {
        // Incorporate checkpoints from another tab, unless this tab has an
        // unsaved entry (e.g. after a quota failure).
        if (writable && !dirty) writable = canWrite()
        previousBest ??= data.routes[run.seed] ?? 0
        data.totalM += Math.max(0, run.distance - creditedM)
        data.longestM = Math.max(data.longestM, run.distance)
        data.deliveries += Math.max(0, run.deliveries - delivered)
        data.stamps = STAMP_IDS.filter(id => data.stamps.includes(id) || run.stamps.includes(id))
        const cards = new Set(data.cards)
        for (let leg = delivered + 1; leg <= run.deliveries; leg++) cards.add(deliveryCard(leg))
        const ending = run.reason && endingCard(run.reason)
        if (ending) cards.add(ending)
        data.cards = ALBUM.filter(id => cards.has(id))
        creditedM = Math.max(creditedM, run.distance)
        delivered = Math.max(delivered, run.deliveries)
        const best = Math.max(data.routes[run.seed] ?? 0, run.score)
        if (best > 0) data.routes[run.seed] = best
        if (writable) dirty = !writeSave(profile).ok
        return { best, newBest: run.score > previousBest && run.score === best }
      }
    },
  }
}

export type Logbook = ReturnType<typeof openLogbook>
