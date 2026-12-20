/** Conditions are also printed in the logbook before the stamp is earned. */
export const STAMPS = {
  first:  { title: 'FIRST DELIVERY', condition: 'DELIVER YOUR FIRST LOAD' },
  ice:    { title: 'ICE MASTER',     condition: 'DRIVE 1 KM ON ICE IN ONE RUN' },
  pass:   { title: 'CLEAN PASS',     condition: 'PASS AND RETURN SAFELY' },
  follow: { title: 'STEADY HAND',    condition: 'FOLLOW 200 M, GAP 2-4 SEC' },
  eco:    { title: 'ECO DRIVER',     condition: 'DELIVER WITH 2 CANS OR LESS' },
  club:   { title: '50 KM CLUB',     condition: 'DELIVER 10 LOADS IN ONE RUN' },
} as const

export type Stamp = keyof typeof STAMPS
export const STAMP_IDS = Object.keys(STAMPS) as Stamp[]

interface StampProgress {
  deliveries: number
  iceM: number
  passes: number
  follows: number
  /** Minimum across completed legs only. */
  fewestCans: number
}

export function earnedStamps(run: StampProgress): Stamp[] {
  return STAMP_IDS.filter(id => {
    switch (id) {
      case 'first': return run.deliveries >= 1
      case 'ice': return run.iceM >= 1000
      case 'pass': return run.passes > 0
      case 'follow': return run.follows > 0
      case 'eco': return run.deliveries > 0 && run.fewestCans <= 2
      case 'club': return run.deliveries >= 10
    }
  })
}
