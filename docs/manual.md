# Ice Haul — Driver's Manual

The road runs north for as long as you can keep driving. A depot waits every
5 km. The route follows the local calendar day. Start again on the same day and
you'll meet the same bends, surfaces and supplies. The vehicles start from the
same stream, then react to the queue and to where you actually drive. To return
another day, use the number recorded in LOGBOOK with `?seed=`.

## From the cassette to first gear

1. At `LOAD ""` press any key. The cassette takes about 53 seconds. A second key
   finishes loading and leaves you in the menu. Returning here after a run skips
   the cassette.
2. Select START with Enter. Release it and **hold Enter for 1.8 seconds** to
   crank the engine. Letting go early starts the crank over. The delivery clock
   starts when the engine catches.
3. Hold Up and move into the right lane. The first kilometre is asphalt. The
   first few seconds feel slow because the engine makes little torque at low revs.
4. Around 25 km/h, hold Shift, tap D and ease off Up. Watch the two needles
   converge, release Shift and go back on the throttle.
5. Look for an `F` between the score and distance. Your first can is near 1 km.
   In the menu, CONTROLS has a second page with the road signals.

| Key | In the cab |
|---|---|
| Up / Down | Throttle / brake |
| Left / Right | Steer |
| Shift | Hold the clutch down, release it to engage |
| D / A | With the clutch down, shift up / down |
| Enter | Hold to start or restart a stalled engine |
| P | Pause or resume |
| Escape | While driving or paused, press twice to finish. Any other key dismisses the question |

Before ignition, Escape goes straight back to the menu. Ending a run keeps the
score and completed deliveries. Press O to cycle performance and collision
overlays. W is a test control for 10, 20 and 30 tonnes. The normal load is 20 t.

## Read the cab

The **top strip** shows score, distance and total driving time. Fuel guidance
temporarily takes the space used for following distance. The second row gives
priority to brake warnings, including an urgent fuel message if necessary.

| Signal | What to do |
|---|---|
| `F<90m` or `F>90m` | Move left or right towards a can 90 m ahead |
| `F=40m` | Your current line will reach the can. Hold it |
| `F!` | A detour. Check the bend, shoulder and oncoming lane |
| `FOL120m` | You've held a steady gap for 120 m. Another 80 m earns the bonus |
| Yellow `ICE 90m > 40` | Prepare to reach 40 km/h at the ice 90 m ahead |
| Red brake sign | Start braking now. The game leaves the pedals to you |

At the bottom left are the fuel bar and percentage, RPM, gear and grip. In the
centre the large needle shows the engine. While the clutch is down, a second
needle shows what the wheels will demand when you release it. At bottom right
are the distance to the depot, time left and gross weight. The top clock counts
up across deliveries. The depot clock counts down.

## Shifting and stopping

| Gear | Top of the gear | Maximum speed for a downshift into it |
|---|---:|---:|
| 1 | 28 km/h | 35 km/h |
| 2 | 52 km/h | 60 km/h |
| 3 | 76 km/h | 85 km/h |
| 4 | 100 km/h | No separate limit |
| 5 | 130 km/h | The truck is limited to 120 km/h |

Going down a gear raises the target revs. Give the throttle a short blip with
the clutch down. A bad match jolts the truck and can stall it. A grind and a
red gear indicator mean the shift was refused. Check the clutch and speed.

At the normal weight, running below a quarter of the rev range for 3.5 seconds
in second or higher can stall the engine. First gear will idle. Staying at the
redline under power for six seconds in gears one through four also kills the
engine. Use the warning to change gear. If the engine dies, hold Enter to
restart. The truck can still roll and the clock keeps running.

Roadside signs use your speed, weight, brake fade, the surfaces between you
and the bend and the safe entry speed. The yellow sign gives roughly three
seconds to prepare. The sign turns red at the braking point. A braking bus
may force you to slow sooner.

**Distance to reduce speed from 90 to 40 km/h** on one continuous surface,
with the in-game brakes held down.

| Weight | Asphalt | Ice |
|---|---:|---:|
| 10 t | 32 m | 81 m |
| 20 t | 64 m | 158 m |
| 30 t | 95 m | 232 m |

### Listen for the shift

On the AY chip, channels A and B follow the revs and run 4–10 Hz apart. The note
drops on an upshift. With the clutch in, listen for it to change before biting.
Channel C adds a high whine on ice, noise on snow, sand and mud, and braking
sounds on hard surfaces. If you stall, you can still hear the tyres. At a depot
the whole engine falls silent and the beeper plays C–E–G–C.

## Bends and the trailer

Turn gradually. If you snap back to the right after a pass, the trailer can
still be moving left. Its angle and rate of swing feed a sideways force back
into the cab. The effect grows with speed and load. Lifting the throttle helps
it settle. The changing angle is continuous, with nine drawn positions for
the cab and nine for the trailer.

A steady line can hold the sharpest ice bend at 40 km/h. Enter it straight
and leave room to correct. Above 30 km/h on ice, hard braking takes away
more steering authority as speed rises. Get most of the slowing done before
you turn. Reversing the steering repeatedly can keep the trailer swinging.

### Road surfaces

| Surface | Colour | Engine pull | Grip | Base braking (km/h per s) | Fuel speed factor |
|---|---|---:|---:|---:|---:|
| Asphalt | Dark blue | 100% | 1.00 | 18 | 1.0 |
| Snow | White | 55% | 0.45 | 12 | 1.2 |
| Ice | Cyan stripes | 180% | 0.25 | 8 | 0.9 |
| Sand | Yellow | 35% | 0.35 | 10 | 1.2 |
| Mud | Red and yellow dither | 35% | 0.45 | 11 | 1.3 |

These are game settings at 20 t. Brakes lose effectiveness with speed.
Grip changes across 20 m at a surface boundary. On snow, sand and mud,
resistance can limit the truck to the forties even on a straight.
On ice, engine pull is strong enough to build up speed very quickly.
Short corrections help because large sideways movement reduces the grip
available to damp the slide.

After the first kilometre, the route chooses asphalt, snow, ice, sand and mud
with weights 30, 22, 22, 10 and 16. Ice stretches are 100–300 m, asphalt
200–800 m and the others 100–800 m. After a difficult surface there's an
85% chance of 150–400 m of recovery asphalt. A bend can cross any boundary.

### Off-road penalties

Watch the wheels. The game counts tyre pixels outside the kerbs. Within
eight pixels of the edge you'll get a warning. Running off slows you down
and pushes you towards the road. Losing at least 40% of the contact mask
at once, or spending more than three uninterrupted seconds off the road,
ends the run.

## Fuel and time

Every leg has **exactly four cans**, within 120 m of its 1, 2, 3 and 4 km
marks. Three are reachable in the right lane. The fourth can sit towards the
edge or across the centre line. You can pass it up. A pickup registers as
you cross the can or within the next 15 m, provided you're lined up. It adds
up to **30% of a tank** and **10 seconds**, even when some fuel won't fit.

The truck spends 22% of a tank per kilometre plus 0.08 percentage points per
km/h, multiplied on the speed term by the surface factor above. For example,
at 50 km/h on asphalt the cost is 22 + 4 = 26% per kilometre.

| Constant asphalt speed | Fuel per 5 km | Driving time |
|---|---:|---:|
| 30 km/h | 122% | 10 min |
| 40 km/h | 126% | 7 min 30 s |
| 60 km/h | 134% | 5 min |
| 90 km/h | 146% | 3 min 20 s |
| 120 km/h | 158% | 2 min 30 s |

The distance charge applies with the clutch down or the engine stalled.
Below 20% the truck warns you. Below 10% it beeps twice as often. An empty
tank adds 8 km/h of deceleration per second. You can still roll onto a can.
Below 1 km/h with no fuel the run ends. Starting full and missing every can
will always leave you short of the first depot.

Time depends on the route. The planner samples every 10 m, accounts for
turns, surfaces, acceleration and braking, and reserves 60 seconds per
kilometre for traffic. It already expects 24 seconds from the four cans.
The first leg has an extra 45 seconds. The margin on ideal driving time
drops from 1.60 by 0.02 per delivery to a floor of 1.45 on leg nine.

## Traffic and scoring

Red tail lights mean a vehicle is moving your way. Watch for bright red
brake lights when a queue slows. Yellow headlights mean oncoming traffic on
the left. Traffic gets denser over the first 5 km. The nominal spacing falls
from 220 m to 75 m. Queues and speed differences change the actual gaps.

| Event | Points |
|---|---:|
| Each 100 m, using the surface halfway through the block | Asphalt 10, mud 11, snow 12, sand 13, ice 14 |
| Steady following | 20 |
| Clean overtake | 25 |
| Delivery | 500 |

**Follow** the nearest vehicle for 200 continuous metres in the right lane
with the trailer settled. Stay within 5 km/h of its speed and keep a two to
four second gap. At 36 km/h that's 20–40 m. Falling outside the band resets
the counter.

**Pass** from the right, moving into the left lane with at least 10 m still
ahead of you. Leave at least two seconds and at least 10 m of space both ways
when you merge. Keep the rig steady for half a second on the right. Cutting
someone off, a close call with oncoming traffic or using the shoulder costs
the bonus. A second pass or following the same vehicle cannot pay again.

## Delivery, results and logbook

Every 5 km the road, clock and engine sound pause. After a short look at the
full illustration, the screen shows the leg you just drove. **Left** compares
it with RUN TOTAL, **Right** brings back the full picture. Take as long as
you want. Only a fresh **Enter** starts the three-second countdown. Prepare
your steering and throttle while it counts down. The road, speed, gear and
trailer movement carry over.

A crash, loss of control, empty tank or missed deadline ends the run. The
first page shows your entire drive, including completed loads, your best
move, route record, stamp count and the distance you still needed. Use the
arrows for the full illustration, stamps and route details. **Enter** returns
to the menu. A key held from the road cannot dismiss a result.

### Keep a picture

Press **S** on any report page or its full illustration to download a PNG.
The image keeps every Spectrum pixel as a 4 × 4 square, with no monitor
stripes or button hints. Saving leaves the page open. The file name includes
your seed, distance in metres and the page you chose.

![Second load on route 534501, saved in the game](assets/ice-haul-534501-10000m-receipt.png)

### Read the figures

| On screen | What it counts |
|---|---|
| TIME, TOP, AVG | Time at the controls, peak speed and average speed including stops on the road. Pauses, depot visits and the crash animation take no time. |
| CANS, FUEL USED | Cans collected and the fuel the truck actually burned. 128.8% means one full tank plus 28.8% of another. A refill that overflows the tank adds nothing to consumption. |
| PASSED | Different vehicles you got past in your direction, including passes that earned no bonus. Each vehicle counts once per run. |
| CLEAN, FOLLOW | Passes and steady follows that earned the +25 and +20 bonuses. A vehicle you followed for points still counts under PASSED if you later overtake it. |
| FUEL, TANK | Fuel the depot actually added, up to 50% of a tank, then the amount you take away. |
| BANK, NEXT, NEXT TIME | All the seconds you saved, the new budget and their sum. There is no cap on the bank. |

**RISKIEST PASS** identifies the vehicle and the kilometre where you drew
level. ONCOMING gives the least time left at the combined closing speed.
FRONT GAP and REAR GAP show the room available when you moved back over.
The game compares each margin with the two-second target, using a minimum
gap of 10 m for a merge. Falling below the target or using the shoulder
earns TIGHT. Less than half the margin or forcing emergency braking earns
DANGER. CLEAR means the measured margins held. The rating never changes
your score. If a pass spans a depot, the saved leg reflects the crossing and
the run can still record a risky return after the countdown.

### The logbook

Open LOGBOOK and turn the pages with Left/Right. The album and route list
scroll with Up/Down. Press Enter to open an unlocked picture. Use Left/Right
to look through the collection and Escape to close it. The first ten depot
pictures repeat after 50 km, with a special picture at 100 km. Keep driving
as far as you can. The three ending pictures count towards the album too.

| Stamp | Goal |
|---|---|
| FIRST DELIVERY | Deliver a load |
| ICE MASTER | Accumulate 1 km on ice while on the road in one run |
| CLEAN PASS | Earn the passing bonus |
| STEADY HAND | Earn the following bonus |
| ECO DRIVER | Complete a leg with at most two cans |
| 50 KM CLUB | Complete ten deliveries in one run |

At each depot and at the end, the logbook remembers total distance,
longest run, deliveries, stamps, pictures and each route's best score.
A reload preserves these entries and starts a fresh game. The two tables
on the SCORES page keep Northern Lights and historical results separate.
If storage is unavailable, the logbook tells you when entries are temporary.
