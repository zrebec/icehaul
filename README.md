# Ice Haul

Drive a 20-tonne articulated truck through the polar night. Every five kilometres a
depot is waiting for its cargo. Stay behind a braking bus for a steady-hand bonus
or look for a gap in the oncoming headlights and risk a pass.

Built with [zx-kit](https://github.com/zrebec/zx-kit) (`^0.46.1`).

## Play

**[Play in browser](https://zrebec.github.io/icehaul/)** (GitHub Pages)

> **CI note (2026-07-03):** GitHub Pages deploys require `actions/upload-pages-artifact@v5+` and
> `actions/deploy-pages@v5+`. The Pages backend started rejecting v3-era artifacts on 2026-07-03 —
> the deploy fails seconds after creation with a generic *"Deployment failed, try again later"*
> while build and tests stay green. If a Pages deploy ever fails like that, check these two action
> versions FIRST.

For local play use Node 22.12+ and open [localhost:5174](http://localhost:5174/).

```bash
npm ci
npm run dev
```

At **LOAD ""** press a key to play the original side A. Its 52.586 seconds of
audio, border transitions and screen writes follow the same tape pulses. A second
press skips to the menu. The tape plays only on cold boot.

**First drive** — select START, release Enter, then hold it again for 1.8 s to
start the engine. Accelerate with Up. Before first gear runs out at 28 km/h, hold
Shift, tap D, let the revs fall towards the target needle, then release Shift.
Keep right and make small corrections on ice.

**First delivery** — a full tank alone falls short of 5 km. Find the four cans
near the kilometre marks. Each gives up to 30% fuel and 10 seconds. Three are
in the right lane. The fourth, marked `F!`, takes you towards the shoulder or
across the centre line. The depot adds up to 50% fuel, 500 points and the next
leg's time. Every unused second carries forward.

The [leg report](docs/manual.md#delivery-results-and-logbook) shows your time,
top and average speeds, fuel used, cans, overtakes and closest call. Press Left
for the whole run or Right for the picture. **S** saves a clean 1024 × 768 PNG.
Only a fresh **Enter** returns you to the road. During **3, 2, 1** you can already
hold the throttle and steering. The speed, gear, trailer and traffic resume together.

## Controls

| Key | Action |
|-----|--------|
| Arrow Up | Throttle |
| Arrow Down | Brake |
| Arrow Left / Right | Steer |
| **Shift** | Hold the clutch during a gear change, release to engage |
| D / A | Shift up / down (only while the clutch is held) |
| Enter | Confirm on the title screen · crank the engine · restart after a stall |
| S | On a result or its illustration, save the current page as a PNG |
| Enter at a result | After a delivery, begin the countdown. After a loss, return to the menu |
| P | Pause / unpause |
| ESC | End the run and go back to the title screen. While driving it asks first: ESC again ends, any other key carries on. The score is kept like any other run's |
| W | Debug: cycle gross weight 10 → 20 → 30 t |

### Title screen

Use Up/Down to move, Enter to confirm and Escape to go back.

| Item | What it does |
|------|--------------|
| START | Begin a fresh run on today's route or the requested seed |
| LOGBOOK | Left/Right turn between driver totals, stamps, album, route records and the two score tables |
| CONTROLS | Left/Right switch between keys and the road guide with fuel, brake and traffic signals |
| OPTIONS | Adjust GLOW, CONTOUR and VOLUME (0–10). These settings persist locally |

In the album, select a postcard with Up/Down and open it with Enter. Left/Right
browse the pictures you've earned. The route list scrolls with Up/Down.
Records from before Northern Lights remain in the historical table. The new
score table and per-route bests start fresh.

### URL switches

Combine switches with `&`, as in [the reference route without the tape](http://localhost:5174/?seed=42&tape=0).
URL settings for glow and outline take precedence over local preferences.

| Switch | Effect |
|--------|--------|
| `?tape=0` | Open the menu immediately |
| `?tape=data` | On the first key start at the actual SCREEN$ data block |
| `?postcard=5` | Preview a card by kilometre or by ending (`recovery`, `empty`, `closed`). Arrows browse all 14 without unlocking them |
| `?truckMatrix=1` | All 81 cab and trailer combinations |
| `?debug=collision` | Inspect the live masks. O cycles through the debug views |
| `?seed=1443866` | drive a specific route. No parameter means today's daily route |
| `?glow=0` | turn the lamp bloom off. `?glow=0.5` sets its strength, `?glow=0.5,1.5` its radius too |
| `?outline=0` | traffic without its dark outline and contact shadow |
| `?matrix=1` | the traffic contact sheet instead of the game (a developer view) |
| `?sceneryMatrix=1` | the roadside LOD contact sheet; add `placement=<seed>` for real generated placement |

### Out on the road

- **Brake signs** turn yellow to prepare, then red when braking must start.
  `ICE 90m > 40` asks you to reach 40 km/h in 90 metres. Load, bend, grip,
  high-speed brake fade and surface changes all affect the warning.
- **Following** pays 20 points for 200 continuous metres at a matching pace,
  two to four seconds behind a vehicle. Watch `FOL` count up.
- **Passing** pays 25 points for a clean pass on the left. Leave room both ways,
  return to the right lane and let the trailer settle. Each vehicle pays once.
- **Downshifting** takes more revs. Blip the throttle with the clutch down and
  match the needles. Revving too high or crawling in too tall a gear can stall
  the engine. Hold Enter to restart if there is fuel.
- **After a crash** the run ends. You keep completed deliveries and unlocked
  pictures. The report tells you how far you were from the next depot. Arrows
  show stamps, details and the illustration, then Enter returns to the menu.

## Crossing the ice

![Ice Haul at 4.1 km with a yellow brake warning, a vehicle ahead and oncoming headlights](docs/assets/ice-haul-1443866.png)

On [route 1443866](http://localhost:5174/?seed=1443866&tape=0) at 4,107 m, the
truck is doing 49 km/h in third. The yellow signs give the driver 30 m to bring
it down to 45 km/h for the bend.

---

## Documentation

| Document | What is in it |
|----------|---------------|
| [docs/manual.md](docs/manual.md) | Survival guide and driver's manual — surfaces, fuel, skid, curves, scoring, HUD |
| [docs/simulation.md](docs/simulation.md) | How the truck and the world behave: drivetrain, lateral dynamics, collision |
| [docs/graphics.md](docs/graphics.md) | Validated JSON sprite pipeline, renderer contact sheets, and the native postcard workflow |
| [docs/seeds.md](docs/seeds.md) | Routes worth keeping, and why a daily seed can never be lost |
| [docs/known-issues.md](docs/known-issues.md) | Standing problems, and what has already been tried |
| [ROADMAP.md](ROADMAP.md) | What is next |
| [AGENTS.md](AGENTS.md) | Instructions for AI agents — the working source of truth |

## Tech

- **256 × 192** game pixels (ZX Spectrum native), integer-scaled ×4
- **15-colour ZX palette**. Static pictures obey 8×8 attributes, the road uses software sprites
- **33 validated software sprites** — 18 traffic and 15 roadside `far / mid / near` JSON grids;
  source art resolution is independent of projected size and collision
- **TypeScript + Vite** — no runtime dependencies besides zx-kit
- **AY-3-8912** chip emulation for 3-channel engine sound
- Tunable constants live in `src/settings/`, thirteen files grouped by what gets tuned in
  one sitting, and are re-exported from `src/config.ts` so every existing import still resolves
- CRT scanlines (alpha 0.7) + barrel distortion (intensity 0.6)
- **Lamp bloom** composited over the finished frame — the one place off-palette colour appears, and
  it happens on the glass, in front of the scanlines, never in the framebuffer. `?glow=0` restores
  a byte-identical picture
- **Native ZX pictures** — the title comes from the original TAP, and 14 collectible
  6912-byte screens cover deliveries through 50 km, the 100 km special and three
  endings. The route continues beyond 100 km. [Browse the plates](docs/postcards/).

## Check a build

```bash
npm test
npm run build
node scripts/art/postcards.mjs --check
python3 scripts/art/check.py --check
```

The Python art check uses the official ZX screen validator. See
[Graphics](docs/graphics.md) for its location. For the six full traffic drives
alone run `npx vitest run src/game/__tests__/liveTraffic.test.ts --disable-console-intercept`.
These runs use keyboard events, the normal collision tests and the depot scene stack.

With `npm run dev` running, the [practice depot](http://localhost:5174/scripts/qa/depot.html)
drives the first 5 km and hands you the controls without writing records.
Try the [second depot](http://localhost:5174/scripts/qa/depot.html?stop=10)
to compare both totals or [a collision](http://localhost:5174/scripts/qa/depot.html?stop=crash)
to inspect the final result. Press Enter when the driver is ready. The browser
checks use Puppeteer and accept `ICEROADS_URL` to select another server.
The [105 km drive](docs/seeds.md#the-100-km-picture) runs separately.

```bash
node scripts/tape-check.mjs       # full playback, or --quick for pilot, data and skip
node scripts/clash-check.mjs      # menu, road guide and all five logbook pages
node scripts/postcard-check.mjs   # every pixel of every postcard
node scripts/journey-check.mjs --records  # drive, crash, reload, album and storage failures
node scripts/depot-check.mjs      # dev server only, delivery and countdown
node scripts/report-check.mjs     # dev server only, second depot, collision and PNGs
```

## Project structure

```
src/
  main.ts              entry: canvas, scene loop, CRT, audio, URL switches
  config.ts            re-exports every constant from settings/ — nothing imports settings directly
  settings/            thirteen files of tunable constants, grouped by what is tuned together:
                       screen, view, vehicleView, sceneryView, drivetrain, surfaces, offroad,
                       traffic, route, mission, scoring, glow, audio
  assets/
    icehaul-a.tap      original side A with BASIC and SCREEN$ blocks
    icehaul-loading.*  reference screen for byte and pixel checks
    postcards/         14 native .scr illustrations
  scenes/
    loading.ts         cold boot and synchronised tape playback
    intro.ts           title, options and controls
    logbook.ts         driver, stamps, gallery, routes and scores
    delivery.ts        receipt and countdown above the frozen road
    report.ts          shared controls and PNG downloads
    drivingReport.ts   leg and run figures against a strip of the earned picture
    drive.ts           main driving scene
    gameover.ts        results screen, including the route the run was driven on
  game/
    vehicle.ts         throttle/brake/steer/clutch + per-surface physics
    trailer.ts         angular velocity, articulation and lateral reaction
    braking.ts         speed restrictions and mixed-surface stopping distance
    progress.ts        one settlement for fuel, score, deadline and delivery
    maneuvers.ts       one traffic reward per identity
    overtakes.ts       vehicles passed, oncoming time and merge gaps
    logbook.ts         local statistics, route records and unlocks
    postcards.ts       milestone cycle and ending catalogue
    stamps.ts          stamp goals and awards
    road.ts            surface + curvature generator
    roadgeometry.ts    where the road edge is, for off-road and for tests
    offroad.ts         off-road detection + pixel-perfect traffic collision
    collisionSweep.ts  near-field swept sampling, so contact is geometry and not luck
    traffic.ts         traffic spawner, car-following, brake state
    trafficDriver.ts   how a traffic vehicle decides to brake
    canisters.ts       fuel canister spawner + pickup
    roadside.ts        pure seeded decoration bands/clusters, paired lamps and signs
    mission.ts         delivery targets, the clock and its carry-over
    routeplan.ts       the legs a route is made of
    score.ts           continuous scoring, paid by the block
    runStats.ts        what a finished run was worth
    seed.ts            one route per day, overridable with ?seed=
    prefs.ts           the three remembered player settings
  render/
    road3d.ts          pseudo-3D road + kerbs + canisters + roadside + traffic
    projection.ts      the shared curve-offset maths
    vehicleRaster.ts   one raster per drawn vehicle: draw, collide, glow
    vehicleLod.ts      projected-height far/mid/near selection with hysteresis
    roadsideRaster.ts  fractional scenery growth, LOD and cache
    vehicleContour.ts  the dark outline and contact shadow
    vehicleGlow.ts     lamp bloom through zx-kit's glow layer
    tapeBorder.ts      pulse edges sampled on the 48K video raster
    postcards.ts       direct .scr decoding and drawing
    hud.ts             3-panel instrument cluster
    topbar.ts          score/dist/time/warnings
    sprites/
      playerTruck.ts   40×64 articulated road train, nine poses per part and 81 shared masks
      catalog.ts       strict manifest + validated JSON asset loader
      assets/          33 row grids, runtime JSON and native/4× PNG previews
    debug/             traffic and scenery contact sheets (?matrix=1 / ?sceneryMatrix=1)
  audio/
    engine.ts          AY chip engine drone (3 channels)
    tape.ts            TAP decoding, timing, PCM and screen addresses
scripts/
  art/                 native postcard drawing and validation
  qa/                  headless live driver and dev-only practice depot
  screenshot.mjs       headless Puppeteer capture
  drive-shot.mjs       automated drive + capture
  frame-profile.mjs    where a frame actually goes
  traffic-matrix.mjs   contact sheets — the renderer comparison harness
  scenery-matrix.mjs   roadside LOD sheets + real seeded placement captures
  author-lod-sprites.py deterministic 33-asset authoring + official ZX validation
  sprite-import.mjs    AI contact sheet → zx-kit row-string sprites
  screen-import.mjs    .scr screen dump → an inlined TypeScript module
  clash-check.mjs      reads the rendered frame back and proves it is hardware-valid
```

## License

MIT
