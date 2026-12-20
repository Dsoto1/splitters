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

## Not yet covered (next, in this order)

- The same warnings with sound off and Reduce flashing on (low health, being hit, the noticed cue, an objective call):
  what each player can still see in each view.
- Day/night: a fixed hour against a cycle over a round length (dusk), and a host override; `?test=1` pins the default.
- Fog: visibility distance per view, both orders; snow (wind only, no sound of its own).
- Frame pacing and memory at Low and High: software numbers only here, hardware for the owner.
- The matched views at lane A's stops (approach, near, far, covered, span) with weather, for both seat orders.
