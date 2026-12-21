# Route seeds worth keeping

A seed is the whole route: road, surfaces, traffic stream and canister layout are
all deterministic functions of one number. Replay any of these with `?seed=N`.

## You cannot lose a daily seed

The daily route seed is **the date itself**, as `YYYYMMDD` — `dailyRoadSeed()` in
`src/game/seed.ts` builds it from local calendar components and nothing else.

So a route from any day is recoverable from the calendar alone:

| Day | Seed |
|---|---|
| 25 August 2026 | `20260825` |
| 1 January 2027 | `20270101` |

`?seed=20260825` replays that day's road exactly, on any machine, forever.

That also means daily seeds are a narrow, predictable slice of the seed space —
every one is a number near 20 million with a date's shape. The hand-picked seeds
below come from sweeping the full 32-bit space and are not reachable by waiting.

## Catalogue

| Seed | Why it is worth keeping | Verified |
|---|---|---|
| `20260825` | **Traffic density.** The daily route for 25 Aug 2026; noted during the title-screen work for how busy the road felt. Density not yet measured — see below. | Owner, by feel |
| `1443866` | **Worst-case ice.** 48.5% ice over the first 5 km, 56.5% non-asphalt, 475 m of ice inside bends of \|c\| >= 1.5. The difficulty benchmark. | Owner, completed end to end |
| `534501` | 725 m of ice in sharp bends. | Confirmed completable |
| `1399375` | 650 m of ice in sharp bends. | Confirmed completable |
| `52662` | 625 m of ice in sharp bends. | Confirmed completable |

The four ice seeds are the survivors of a two-million-seed sweep for 35–60% ice
with at least 300 m of it in a sharp curve; the full reasoning lives in
`src/game/seed.ts` beside `ICE_PLAYTEST_SEED`.

## Northern Lights reference drives

For a quick comparison use [42](http://localhost:5174/?seed=42&tape=0).
[1443866](http://localhost:5174/?seed=1443866&tape=0) tests the first deadline,
[1327161](http://localhost:5174/?seed=1327161&tape=0) the queue and second deadline.
[534501](http://localhost:5174/?seed=534501&tape=0) is also the starting point for the
[practice depot](http://localhost:5174/scripts/qa/depot.html) on the development server.

```bash
npx vitest run src/game/__tests__/liveTraffic.test.ts --disable-console-intercept
```

This runs the same driver on 42, 133104, 1443866, 534501, 1327161 and 52662.
For each delivery the three numbers in brackets give the cans collected,
seconds carried and tank percentage just before the refill. The log also counts
paid follows and passes, distinct oncoming vehicles and braking buses. Crossing
a line happens on the first update that reaches it. The receipt always uses
the exact distance of the depot, while the odometer includes the rest of that
update. The [benchmarks](../AGENTS.md#northern-lights-road-tests--2026-12-20)
describe the conditions of the run.

## The 100 km picture

[1256032](http://localhost:5174/?seed=1256032&tape=0) reaches the anniversary
with the same 20 t driver and traffic rules as the six short drives. It was
chosen from a search for favourable stretches of road. This is a long-distance
test, so run it separately.

```bash
VITE_ENDURANCE=1 npx vitest run src/game/__tests__/liveTraffic.test.ts -t "105 km" --testTimeout=300000 --disable-console-intercept
```

The test drives all 21 legs, compares each receipt with the running totals and
reads the logbook back after every stop. ICE ROAD LEGEND first appears on the
20th delivery. At 105 km the cycle returns to LAST BEND and the next depot is
110 km away from the starting line. This uses a separate test profile in jsdom.

For a much quicker check, the development server has two short replays.
[The 10 km stop](http://localhost:5174/scripts/qa/depot.html?stop=10)
uses 534501. [The crash](http://localhost:5174/scripts/qa/depot.html?stop=crash)
uses 128560 and reproduces a collision around 590 m. Both go through the
live driver and leave your saves alone.

## Adding one

Note the seed, what makes it interesting, and how you know. "Felt busy" is a
perfectly good entry — it is a lead for a later measurement, and an unrecorded
route is gone once the day turns.

What is missing for `20260825` is a number: vehicles per kilometre, or seconds
between overtakes. There is no traffic-density sweep yet, the way there is one
for ice. If density becomes a thing worth tuning, that sweep is the tool, and
this seed is its first reference point.
