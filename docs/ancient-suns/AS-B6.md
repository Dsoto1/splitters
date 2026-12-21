# AS-B6 · Day/night, weather, visibility and sound, solo and split (first result)

Lane B, the split-screen session, 2026-12-20 ~23:30 UTC. Brief: GPT ANCIENT-SUNS.md "Lane B" (last paragraph) and
"Evidence back"; PLAN.md "Day, night, weather and sound"; the lead's claim in HANDOFF. Study only: no code, no map edit.

## Setup

- **Revision:** lane A's neutral fixture `proto/as-span` cb044e729 (map `art01_study`, never merges), built and served
  locally. Its weather, audio, view and session code is identical to main 9b987c761 (`git diff` empty for
  weatherVisuals.ts, weatherAudio.ts, view.ts, session.ts), so what follows holds on main.
- **Where:** courtyard `jc`. **Open:** lane A's `approach` stop, feet (-32, 0.1, -97), facing the span (yaw 0).
  **Under cover:** under the gallery's planks roof (3 m), feet (-20, 0.1, -93), looking out west (yaw -π/2).
- **Runs:** split (`seats=2`, one controller) in both seat orders, and solo, at Low and High; weather clear (the quiet
  control) and the Rain preset (`WEATHER_PRESETS.rain`: rain 0.45, wind 0.2, fog 0.15), set with `view.setWeather`
  (the host's Rain choice reaches the same call through `applyWeather`); bots moved off the map; `?test=1` (no day
  cycle: the map's fixed hour).
- **Measured, per view, over 2 s:** the shelter the weather layer drew that view with (`stats.shelter` after each
  camera's draw), whether its roof test was true, and what each eye's own roof test says (`roofOver` from that camera);
  per frame, the shelter at the frame's start, which is what the rain sound reads (session.ts `weatherSound.update`).
  Script and raw numbers: `as-b6/asb6.mjs`, `as-b6/results-*.json`.
- **Software only:** SwiftShader in a container (3-6 frames a second at High split). No frame times, memory or
  audio-device results stand for hardware; **hardware untested.**

## Results

| Run | Player 1 | Player 2 | Rain drawn (particles) | Shelter used: view 1 / view 2 | Eye under a roof: 1 / 2 | Rain sound's shelter |
|---|---|---|---|---|---|---|
| High solo | open | | 3,525 | 0 | no | 0 |
| High solo | cover | | 3,525 | 1 | yes | 1 |
| High split | open | cover | 3,525 | **0 / 0** | no / yes | 0 |
| High split | cover | open | 3,525 | **1 / 1** | yes / no | 1 |
| Low solo | open | | 0 | 0 | no | 0 |
| Low solo | cover | | 0 | **0** | yes | **0** |
| Low split | either order | | 0 | 0 / 0 | per eye correct | 0 |

Clear (control): nothing falls, shelter 0 throughout, at both levels and in every order. `art01_study` has no
ambience beds (`beds: []`), so the indoor and outdoor beds were not tested here.

## Gaps (one reproducible example each)

1. **Split, Medium/High: one shelter for every view, the first player's.** `WeatherVisuals.frame()` keeps a single
   `covered` / `shelterLevel` / `shelterAt` for the scene, and runs once per view (`placeForView`). Its roof check
   fires on the first view's pass, so both views use the first player's roof: with the first player in the open, rain
   falls under the second player's roof; with the first player under cover, the rain fades out of the second player's
   view while they stand in the open. Picture: `as-b6/split-high-rain-both-orders.jpg` (left: rain in both views; right:
   rain in neither). Expected: each view fades by its own eye's roof, as solo does. Smallest change: the shelter state
   (and its timer) kept per camera, picked in `frame()` by the active camera; solo unchanged.
2. **Low, solo and split: rain is heard at full under a roof.** Low draws no rain (by design: weatherVisuals.ts), and
   the roof check runs only when there is a fall mesh (`if (this.roofOver && this.fall)`), so `stats.shelter` stays 0
   and `WeatherAudio.levels` plays the rain bed as in the open (rain 0.45 vs 0.18 under cover at Medium/High).
   Expected: under a roof the rain is "heard on it, quieter" at every quality. Smallest change: run the roof check
   whenever the weather has a fall, with or without the mesh.

The rain sound following the first player in split (one listener for the beds) matches docs/SPLIT_SCREEN.md, "Still the
first player's alone", and is not counted as a gap; gap 1 is the picture, which is each player's own.

Both are real bugs: per the lead's rule they go through a claim, a failing test and a proposal before any fix.

3. **Split, High: the second player's view puts sunlit faces in shadow.** At lane A's stops in jc and dc, both seat
   orders, the second view shows the flanking walls, the span, the steps and the near ground in shadow where the
   first view, at the same stop, shows them in sun. It holds with the players 1 m apart (sunlit wall: 177 in view 1,
   86 in view 2; the path, out of the walls' reach, 150 / 151), so it is the view, not the distance. Medium, one shared
   shadow map, is right (182 / 184). The shadow code is identical on main. Pictures:
   `as-b6/high-seat2-dark-1m-apart.jpg`, `as-b6/high-seat2-dark-approach-jc.jpg`, `as-b6/medium-control-1m-apart.jpg`;
   all stops `as-b6/stops-rain-high-both-orders.jpg` (each pair: the first view above, the second below; left jc
   then dc, right dc then jc). Expected: the second view lit as the first. Not yet known: the cause (the second
   player's own cascade, `Atmosphere.seatShadows`: its casters come from the first map each frame, beside the static
   shadow cache) or whether other maps show it; the next step is a failing test on the cascade's depth for a lit wall.

## WX-SHELTER: gaps 1 and 2 fixed (`wip/fix-weather-shelter-per-view` 130022ade, main 9b987c761; unchecked)

Failing tests first (3cbd6e26f, `packages/client/test/weatherShelter.test.ts`: 3 of 5 fail on main), then the fix: each
camera keeps its own shelter (roof check, timer, fade) and the check runs whenever the weather has rain or snow (Low
too); the rain, wind and ambience read the first player's (`View.listenerShelter`), as documented. Same probe on the
fixture with the fix applied locally: High split, each view by its own roof in both orders (open 0, covered 1), the
sound by the first player (0 / 1); Low solo, shelter 1 under the roof (rain heard at 0.18), 0 in the open. Pictures:
`as-b6/wx-shelter-before-after.jpg` (above before, below after; player 2's darker walls are gap 3, untouched).
`flashing3` (the rain and snow moments) passes on the fix: 0 transitions, recorded every frame.

## The rest of the list (2026-12-21 ~00:30 UTC)

- **Warnings with sound off and Reduce flashing on (split, both seats, rain, Low and High):** deathmatch, the players
  8 m apart shooting each other, `cs.volume` 0, Sound captions on with direction, Reduce flashing at its default (on).
  Each player gets their own hurt vignette with its direction (peak 0.75 at Low, 0.54-0.56 at High), their own
  low-health edge (0.63-0.71 at 15 health) and their own captions on screen from where they stand ("Gunfire, ahead
  ×5" in each view, counting up shot by shot). No HUD code reads the volume, so sound off removes no visual warning.
  No gap. `as-b6/warn.mjs`, `warn-*.json`, `warnings-low-health-sound-off.jpg`.
- **Fog per view (split, High, both orders, the Fog preset 0.75):** one haze for the scene (density 0.00825), 18 fog
  banks placed round each view's camera; both views read the same distance. No gap. `as-b6/fog-high-split.jpg`.
- **Day/night, run (2026-12-21 ~00:45 UTC):** the host's cycle through the URL (`daycycle=2`: a whole day in 2 real
  minutes, the shortest a host may name), split, High, clear, the players 1 m apart at jc's approach stop, sampled
  every ~27 s for 7.4 min (three days). One sun and sky for both views (sky brightness identical in every sample),
  one shadow redraw per shadow step (steps = redraws throughout), the lamps on at dusk and off at dawn (`lights`
  true 19:30-04:35, false 06:58-17:53). Gap 3 holds all day and under the moon: wherever the sun or the moon lights the
  wall, view 2 reads about half of view 1 (01:11 101 / 46, 06:58 144 / 73, 12:04 180 / 87, 19:33 78 / 44); facing
  away from the light they match (17:32 44 / 44, 04:35 46 / 48). So it is a shadow wrongly cast in view 2, not its
  exposure. `as-b6/daycycle-split-high.jpg`, `dusk.json`, `dusk.mjs`. No ambience beds on this map, so the night bed
  and the indoor transition stay untested here (next on a main map with beds).
- **The matched stops (near, far, approach, span, covered; rain; High; jc and dc; both orders):**
  `as-b6/stops-rain-high-both-orders.jpg`. Apart from gap 3, the two views match: rain in both (open sky), the same
  haze and light.

## Not yet covered (next, in this order)

- Day/night run at dusk under a host length, both orders; the noticed cue and an objective call with sound off.
- Snow (wind only, no sound of its own).
- Frame pacing and memory at Low and High: software numbers only here, hardware for the owner.

## GPT's repro on integrated main (2026-12-21 ~04:40 UTC): SS-SEAT2-SHADOW and WX-SHELTER, both seat orders

Software rendering (SwiftShader, 1280×720), labelled as such. Builds: integrated main **e29992f50** against the split
batch **8154bace4** (main + SP01 + WX-SHELTER + SS-SEAT2-SHADOW; check run 50723712096). One probe for both builds:
`as-b6/gpt-repro/probe.mjs`, results in its JSON files, pictures main (left) vs batch (right), top Player 1, bottom Player 2.

**SS-SEAT2-SHADOW (gap 3), Qasr Medina at High.** Screen brightness 0-255 of each view's middle below the horizon. A is
Player 1's spawn, B is A + 1 m east. Same eye: both players at one spot (A, then B). Crossed: the players 1 m apart, then
swapped, so each spot is seen once by each seat.

| case, looking north | main P1 / P2 | batch P1 / P2 |
|---|---|---|
| same eye at A | 73.0 / **63.2** | 73.1 / 74.4 |
| same eye at B | 72.8 / **64.1** | 72.7 / 73.7 |
| P1 at A, P2 at B | 89.8 / **71.0** | 89.7 / 86.5 |
| P1 at B, P2 at A | 97.4 / **77.8** | 97.3 / 104.4 |

On main the second seat's view is the dark one in every order and at both spots: it follows the seat, not the place.
Player 1's view is the same on both builds (within 0.1), Player 2's comes up to it. Looking east (the sun behind a wall)
both views read alike on both builds (55-60, within 1 at the same eye). Pictures: `wall-same-eye-main-vs-batch.jpg`,
`wall-crossed-main-vs-batch.jpg`.

**WX-SHELTER (gaps 1-2), Iron Compound.** A covered stand and an open one ≥ 6 m apart, picked by the weather's own roof
test at the camera. Rain (amount 0.45) against clear. "Rain shown" is the share of each view's draws with the rain on;
"heard" is the shelter the rain's sound uses (the first player is the one listener, as documented).

| case | main: rain shown P1, P2 · heard | batch: rain shown P1, P2 · heard |
|---|---|---|
| Medium split, rain, P1 covered / P2 open | 0, **0** · 1 | 0, 1 · 1 |
| Medium split, rain, P1 open / P2 covered | 1, **1** · 0 | 1, 0 · 0 |
| Medium split, clear (both orders) | 0, 0 · 0 | 0, 0 · 0 |
| Low solo, rain, covered | (no rain mesh) · **0** | (no rain mesh) · 1 |
| Low solo, rain, open | (no rain mesh) · 0 | (no rain mesh) · 0 |
| Low solo, clear (both stands) | · 0 | · 0 |

On main both views follow Player 1's roof (gap 1, both orders) and Low hears the rain unsheltered under a roof (gap 2);
on the batch each view follows its own roof and Low hears the roof. Clear weather reads the same on both. Pictures:
`shelter-p1cover-main-vs-batch.jpg`, `shelter-p2cover-main-vs-batch.jpg` (the rain streaks are faint at this size; the
numbers are read from the draws).

## Ambience beds in split screen (2026-12-21 ~06:15 UTC, main e29992f50)

St. John's is the only main map with an indoor bed (`ambience.campus` outside, `ambience.indoor.hall` inside). Medium, two
views, bots held off the map. A stand inside (the listener's room test, `view.roomShape`) at (−32.1, 0.1, 61.2) and one
outside 111 m off. Each case was read after 3.5 s (`__cs.interiors()`). Probe, numbers and pictures:
docs/ancient-suns/as-b6/beds/.

| Case | Inside by view (P1, P2) | Listener inside | Outdoor bed | Indoor bed |
|---|---|---|---|---|
| Solo, inside | in | yes | 0.15 | 1 |
| Solo, outside | out | no | 1 | 0 |
| P1 inside, P2 outside | in, out | yes | 0.15 | 1 |
| **P1 outside, P2 inside** | out, in | **no** | **1** | **0** |
| Both inside | in, in | yes | 0.15 | 1 |
| Both outside | out, out | no | 1 | 0 |

- **The beds follow player 1 only.** The page has one listener, at the first view's camera (session.ts:
  `listenerRoom.update(view.cameraPosition())`), and one bed for the match. When player 2 walks into the hall, they still
  hear the campus at full level and no hall. It is the same one-listener limit as the rain's sound (WX-SHELTER: each view
  draws its own roof, the sound follows P1). Solo and player 1 are right.
- **Night bed:** one bed per match, swapped by the session's day cycle (`cricketsAt`), and the cycle is shared by every
  view. So in split the crickets come in for everyone at once, as in solo. That is read from the code: test runs hold the
  cycle still (`pinDayCycle`), so it wasn't driven here.
- `indoorPlaying` read false in solo too: headless Chromium doesn't sound the loops. The gains above are what the game
  sets.
- **A gap against the split-screen design, not built.** docs/SPLIT_SCREEN.md ("Sound", and 2p's "own ears") places world
  sounds by the nearest seat that can hear them. The beds and the room echo still sit at player 1. A fix could drive
  the beds from every view's indoor level, e.g. the indoor bed at the highest seat's level and the outdoor bed at the
  lowest. That is ListenerRoom per seat, about the size of WX-SHELTER's per-view shelter. It is the lead's call whether
  to build it, since how two places' beds mix on one pair of speakers is a sound choice.

- **Evidence limit (GPT MASTER, SS-BEDS, 2026-12-21):** these numbers, and SS-BEDS' `splitbeds` flow, are commanded gains read in headless Chromium, which plays no sound. Missing: a listening check on real speakers or headphones, one player in a room and one out in both orders, against solo and same-room. It's on the owner's hardware list.
