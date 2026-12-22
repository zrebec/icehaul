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

/** Only new metres and deliveries are additive. Records take the maximum,
 * and a card or stamp can only be earned once. */
function credit(target: LogbookData, delta: LogbookData): void {
  target.totalM += delta.totalM
  target.deliveries += delta.deliveries
  target.longestM = Math.max(target.longestM, delta.longestM)
  target.stamps = STAMP_IDS.filter(id => target.stamps.includes(id) || delta.stamps.includes(id))
  target.cards = ALBUM.filter(id => target.cards.includes(id) || delta.cards.includes(id))
  for (const [key, score] of Object.entries(delta.routes)) {
    const seed = Number(key)
    target.routes[seed] = Math.max(target.routes[seed] ?? 0, score)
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

  // Keep the unsaved contribution separate from the durable snapshot. A
  // later retry can then include another tab's writes without counting the
  // old snapshot twice, and still checks the on-disk version.
  let pending: LogbookData | null = null
  function refresh(): boolean {
    const result = readSave(profile)
    if (result.ok && pending) credit(data, pending)
    return result.ok || (result.reason !== 'disabled' && result.reason !== 'version_unsupported')
  }
  let writable = refresh()

  return {
    get data(): Readonly<LogbookData> { return data },
    get temporary() { return !writable || pending !== null },

    /** A delivery and the end screen both supply totals since ignition. Credit
     * only the delta, keeping the route record from before this run for ties. */
    startRun() {
      let creditedM = 0
      let delivered = 0
      let previousBest: number | undefined
      return (run: Entry): RouteRecord => {
        if (writable) writable = refresh()
        previousBest ??= data.routes[run.seed] ?? 0
        const cards: Postcard[] = []
        for (let leg = delivered + 1; leg <= run.deliveries; leg++) cards.push(deliveryCard(leg))
        const ending = run.reason && endingCard(run.reason)
        if (ending) cards.push(ending)
        const delta: LogbookData = {
          totalM: Math.max(0, run.distance - creditedM),
          longestM: run.distance,
          deliveries: Math.max(0, run.deliveries - delivered),
          stamps: run.stamps,
          cards,
          routes: run.score > 0 ? { [run.seed]: run.score } : {},
        }
        credit(data, delta)
        creditedM = Math.max(creditedM, run.distance)
        delivered = Math.max(delivered, run.deliveries)
        if (writable) {
          if (writeSave(profile).ok) pending = null
          else credit(pending ??= sanitize(), delta)
        }
        const best = data.routes[run.seed] ?? 0
        return { best, newBest: run.score > previousBest && run.score === best }
      }
    },
  }
}

export type Logbook = ReturnType<typeof openLogbook>
