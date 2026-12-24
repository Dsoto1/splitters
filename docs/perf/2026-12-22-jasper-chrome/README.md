# St. Jasper's in Chrome: the owner's two recordings, and the same route on three builds

Perf session, 22 Dec 2026, 22:59 UTC; the third build added 23:32 UTC. For R03/R04 (GPT, "Jasper in Chrome").

**The map was not the same in the owner's two recordings.** `maps/st_johns.json` is `380aa6d3161b` at 6a977924c
(v0.11.0) and `bff8777e5963` at d9a44c17c (v0.12.0). So those two recordings compare two builds *and* two maps.
Everything below puts the older map file, `380aa6d3161b`, under every build. The third is main 1b88e1e70: lane A's landing
8ed2699c5 with a documents-only correction on top.

## The answer

- **Programs built after the warm-up: fewer, and this is the one clear gain.** 12 and 13 on v0.11.0, 6 and 6 on v0.12.0,
  8 and 7 on main (the same six, and what the fights of those runs happened to bring).
- **Shadows draw much less on v0.12.0** at six fixed places, with the main view the same within 3 %. Main draws about as
  much into the shadows as v0.12.0.
- **Hitches, worst frame and average fps: no difference shown.** The two runs of one build differ more than the builds do.
- **The characters' own work is the same**, long frames included. v0.12.0 did not make it slower or faster.
- **What the 25 ms of character work at 8.08 s in the owner's trace was is not known.** Measuring a hand again for a new
  body (HAND-MARKS) takes about that long here and is on both builds, but that is **a guess** until `buildMarks` or
  `guardOf` is found in the recording at that moment.

Everything here is **software drawing** on a Linux machine. None of it is a forecast for the owner's Mac.

## How it was run

Every build unminified, St. Jasper's on the older file, High, Team Deathmatch with 63 bots, seed 1, 480x270, no frame
cap, the governor off. One fixed route of 198 s starts 15 s after the warm-up ends: the map's own hills, flags and every
sixth spawn, 6 m/s between them, one full turn at each. The bots are free, so the fights differ from run to run (18.8 to
20.8 characters on screen on average).

During the route the draw calls are counted but not sent, so frame times are script time plus the browser's own waits,
not drawing time. The match runs in its worker, as it does for players. Tool: `route.mjs` beside this page.

## The four numbers, apart

| Software, match in its worker | v0.11.0, run 1 | v0.11.0, run 2 | v0.12.0, run 1 | v0.12.0, run 2 | main, run 1 | main, run 2 |
|---|---:|---:|---:|---:|---:|---:|
| **Hitches a minute** (frames of 50 ms and more) | 83.0 | 67.7 | 50.6 | 80.4 | 53.3 | 64.5 |
| **Worst frame**, ms | 1,758 | 1,438 | 2,613 | 1,272 | 1,041 | 1,078 |
| **Programs** built after the warm-up | 12 | 13 | 6 | 6 | 8 | 7 |
| **Average fps** | 37.8 | 39.0 | 39.3 | 39.6 | 38.3 | 40.6 |

- On v0.11.0 and v0.12.0 the worst frames are not the game's: its script and drawing step together take 12 to 28 ms of
  them, and the rest is outside. On main they sit inside the drawing step, about a second each; that was not traced.
  Traced on v0.12.0: one `texImage2D` took 701 ms and one buffer update 556 ms, both waiting on the software graphics
  process.
- I ran unit tests on the same machine during part of the first runs of v0.11.0 and v0.12.0, so their timing is the weaker of the two. The
  program counts don't depend on that.

## What the long frames have that their neighbours don't (from the same logs)

Frames of 100 ms and more that are mostly drawing step, against frames under 50 ms. Software, two runs a build.

| | v0.12.0 | main |
|---|---:|---:|
| How many in 198 s | 44 and 48 | 33 and 35 |
| Middle one's drawing step, ms (short frames) | 492 and 375 (13.8 and 14.6) | 492 and 542 (15.9 and 14.2) |
| Of it, shadow maps, ms (short frames) | 4.9 and 7.3 (3.0 and 3.2) | 7.2 and 6.8 (3.6 and 3.3) |
| Of it, choosing what is in view, ms (short frames) | 3.5 and 3.9 (2.3) | 3.1 and 3.2 (2.6 and 2.3) |

- **The time is in none of the parts the game measures.** Shadow maps, post-processing, choosing meshes and characters stay
  near their usual few milliseconds; the rest of the drawing step holds the hundreds.
- **They come at a steady beat.** From about 150 s on there is one roughly every two seconds, on every build and on
  `wip/fix-warm-rest`; before that only a few, mostly near 14, 80 and 115 s. The one at 14 s is the pool's mirror
  (programs). A beat like that looks like this machine's graphics process being waited on, not like something on the
  route. That is a guess.
- **The log can't say** how many buffers or pictures such a frame uploaded or how much it drew: it did not record them.
  So these frames are no evidence about the owner's five.

## Programs still built after the warm-up

| Program | Builds | What is missing |
|---|---|---|
| Six for the pool's mirror (level and backdrop, mirrored and clipped at the water) | all three | The mirror is only drawn on High, for still water, while that water is in view. A match that starts with no water in sight builds all six in the frame the pool first shows: 296 to 380 ms here, the same place at 13.6 s in every run. |
| A bullet hole on a wooden prop | v0.11.0 and v0.12.0 | A new hole is drawn for one frame without receiving shadows, before the shadow sweep marks it. The warm-up's sample hole only sometimes gets that first frame. |
| A scorch mark's glow | all three | The warm-up compiles the glow on a bare mesh, which is another variant, and never draws a `_glow` copy. |
| The ring of a vehicle-sized blast (`boomRing`) | main, one run of two | It is stretched as it grows, which is a program of its own. Met once; not looked into. |

The hole and the glow showed in an earlier run with the match on the page's own thread (13 programs on v0.11.0, 2 on v0.12.0); the
pool's six did not show there on either build; why was not checked.

Gone on v0.12.0: the rocket's flame, the sun-shaft pass, the pickup ring, the blood and scorch splats, the grenade, the
glass cracks.

The owner's v0.12.0 recording has no program built during play, so none of these was built inside it.

## Characters, ms a frame

| Software | v0.11.0, run 1 | v0.11.0, run 2 | v0.12.0, run 1 | v0.12.0, run 2 | main, run 1 | main, run 2 |
|---|---:|---:|---:|---:|---:|---:|
| Middle frame | 2.6 | 2.5 | 2.6 | 2.7 | 2.9 | 2.6 |
| 99 of 100 frames under | 10.4 | 8.9 | 9.9 | 10.7 | 10.5 | 10.8 |
| Frames over four times the middle | 77 | 44 | 71 | 75 | 61 | 93 |

About half of the long ones have the browser's garbage collector running in them. The rest are mixed: bodies falling,
clips starting, hands closing on a gun, waits for an upload. The largest repeated piece of our own is a hand measured
again for a newly built body: 6 to 21 ms for `buildMarks` and 10 to 23 ms for `guardOf`, on both builds, in frames of 15 to 61 ms.
`wip/fix-hand-marks` makes `buildMarks` once a kind of character instead of once a body, and goes through
a gun's triangles once for `guardOf` instead of once for every centimetre of the guard (65 long guns, middle one 8.9 to
0.46 ms, longest 23.1 to 1.5 ms).

## The view and the shadows, at six places

The characters put away, eight looks round at each place, a frame's average. Software; these are counts, not times.

| Place (x, z) | Main draws, v0.11 → v0.12 → main | Shadow triangles, v0.11 → v0.12 → main | v0.11 → v0.12 |
|---|---:|---:|---:|
| 134, -8 | 349 → 346 → 363 | 518,686 → 224,373 → 247,815 | -57 % |
| 47, -13 | 327 → 325 → 381 | 624,689 → 183,615 → 189,730 | -71 % |
| -3, -49 | 305 → 302 → 303 | 587,232 → 133,400 → 136,280 | -77 % |
| -175, 21 | 252 → 248 → 240 | 146,625 → 121,854 → 102,518 | -17 % |
| -124, -2 | 282 → 286 → 289 | 455,246 → 118,949 → 119,657 | -74 % |
| -128, 10 | 281 → 275 → 295 | 463,507 → 129,155 → 103,354 | -72 % |

**The 381 at 47, -13 did not come back.** Counted again at 02:03 UTC 23 Dec, twice a build, the same way for both (a fresh
page each, High, one view, the older map file 380aa6d3161b, characters put away, `draws47.mjs`):

| Main draws at 47, -13 | First | Second |
|---|---:|---:|
| v0.12.0 (d9a44c17c) | 323 | 330 |
| Main 0405fcfc8 | 323 | 329 |

The two builds are equal; between two loads of one build it moves by 6 or 7, most of it puffs of smoke. Shadow draws 33 and
36 against 35 and 31. The table's main is 1b88e1e70, which was not counted again; what made its one count high is not known.

The last two rows were counted in a run of their own on v0.11.0 and v0.12.0, because the first run got no frame there on v0.12.0.
v0.11.0's shadows at those two places read about 307,000 in the first run and about 460,000 in the second, so take the size
of the drop as rough. LANE-B-NEXT-2 (pickups cast only near a player) is among what changed between the builds; how much
of the drop is its share was not measured.

## A matched pair on the owner's Mac, if wanted

Nobody is asked to do this. The shortest version that would settle fps and hitches:

1. Both builds with the same map file, served from the same address, High, automatic scaling off, the same window size.
2. St. Jasper's, Team Deathmatch, 63 bots. Wait 15 s after the match appears.
3. Walk one fixed route for two minutes, recording; then the other build; then both again in the opposite order.

Two recordings of each build show how much one build differs from itself. Without that, 47.0 against 45.9 fps says nothing.

## Next

`wip/fix-warm-rest` warms the mirror, the hole and the glow; the same route on it is the proof.
