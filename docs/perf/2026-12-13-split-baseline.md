# Two players on one screen: the baseline (2026-12-13)

The owner's ask (2026-12-13): easy, low-risk performance wins first; the whole game, with particular attention to
two-player split screen; 60+ fps with adaptive graphics on a broad range of hardware; quality, accuracy and features
kept; existing systems reused. "Start by establishing baseline benchmarks and validating the audit findings."

Branch `wip/perf-split-1` (lane B's perf session). This page is step 1: the benchmark, the numbers, and an outside
audit's findings checked against today's code. Quick wins come after, one commit each, with their own before and after.

## The benchmark: `client-perf.mjs PERF_SEATS`

`?views=N` (game/viewsProbe.ts, step 0 of docs/SPLIT_SCREEN.md) draws one camera N times. It says what the map costs per
view, but nothing about two real players. `tools/perf/client-perf.mjs` now has a seat mode:

```bash
pnpm build
PERF_SEATS=2 PERF_PLACE=near PERF_BOTS=32 PERF_GRAPHICS=medium PERF_SIZE=480x270 \
  CHROMIUM=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome node tools/perf/client-perf.mjs st_johns
```

- A bot match with `?seats=N`: each seat is its own player with its own camera, HUD, first-person gun, prediction and
  minimap. Both players are kept alive (invulnerable, never idle) and turn a quarter turn a second, each its own way.
- `PERF_PLACE`: `near` (seat 2 four metres from seat 1), `far` (seat 2 at the spawn farthest from seat 1), `fight`
  (seat 1 put beside a living bot every 4 s, seat 2 beside seat 1). `PERF_GOVERN=0|1|auto` holds or frees the frame
  governor. `PERF_SEATS=1` is the control: the same match and placement with one player.
- It waits until every seat's unacknowledged inputs settle (see "What went wrong first"), then `PERF_WARM` seconds,
  then measures `PERF_SECONDS`.
- It reports: frame time (median, p95, p99, the 1 % low, frames over 50 ms), the game's JS and render (perfProbe),
  the game's own per-system split, and **per camera**: draw calls, the draws of render targets started from it (the
  shadow maps), active meshes, the seat's own first-person meshes in view, triangles, post-processes, its time; the
  layouts and style recalculations a frame (CDP metrics); the page's DOM nodes; garbage collection (a CDP trace);
  `PERF_ALLOC=1` the allocations by our own functions; `PERF_COUNT=` calls a frame of named GameView methods;
  `PERF_JSON=<file>` every number as a JSON line.
- Off by default and costs nothing when off: everything is added by the tool for the measured seconds and taken off
  after. In the game only `perfProbe.frameStats` is new (called once when a run is read, never per frame).
- `tools/perf/cdpSteps.mjs` holds the CPU, allocation and GC steps that `match-profile.mjs` had, moved unchanged so both
  tools use the same ones.

**This machine has no graphics card.** It draws in software (SwiftShader) on 4 shared cores, so a frame here is
0.3–1.2 s and frame rates, percentiles and lows say nothing about a player's machine. They are in the table only to
compare runs with each other. Draw calls, meshes, triangles, layouts, allocations and GC are what carry over.

## The numbers

Medium unless said, 480 × 270, governor held at 0 (a driven page's default), 20 s measured after 20 s warm. "Draws"
is the whole frame; per camera it is the camera's own draws, of which "shadow" were its render targets (the one shadow
map is drawn from the first camera's turn: the second's targets are 1 draw).

> **Caveat (2026-12-15, GPT audit T03, docs/audits/gpt/PERFORMANCE-CALIBRATION.md at 189b3adc9):** the per-camera
> **triangle** columns below must not be summed per seat. They were read from `scene.getActiveIndices()` at each
> camera's end, a count Babylon keeps for the whole frame: the second camera's figure includes the first camera's
> triangles and the shadow map's (Maple's 0.9 + 1.5 M and Jasper's 1.3 + 2.4 M are not 2.4 M and 3.7 M drawn; the
> second camera's own main view is far less than its figure). The **frame** draw counts stay valid (each draw is counted
> once); the per-camera draw split is the camera's turn, the shared shadow map in the first camera's. Since then
> `tools/perf/client-perf.mjs` prints an `accounting:` line (`tools/perf/cameraAccount.mjs`) that owns each draw and
> index once: each view's main pass, its own targets, post quads, shared targets and anything unassigned. The old
> cumulative reading is still printed there as `legacy`. Re-measured numbers: docs/perf/2026-12-15-t03-accounting.md.

**Maple Court (small map)**

| Run | Players | Draws (cam 1 + cam 2) | Shadow draws | Active meshes | Triangles (M) | Mesh evaluation ms | Layouts / style recalcs a frame | DOM nodes | GC ms/s, MB/s freed |
|---|---|---|---|---|---|---|---|---|---|
| 1 seat | 16 | 291 | 88 | 237 | 0.9 | 2.4 | 1.0 / 2.1 | 4,588 | 4.0, 15.7 |
| 2 seats near | 15 | 499 (294 + 205) | 86 | 251 + 242 | 0.9 + 1.5 | 4.5 | 1.3 / 3.3 | 5,235 | 3.8, 19.1 |
| 2 seats far (137 m) | 12 | 494 (304 + 190) | 121 | 210 + 224 | 0.9 + 1.5 | 3.5 | 1.2 / 3.1 | 6,672 | 2.6, 9.9 |
| 2 seats, fight | 15 | 509 (312 + 197) | 119 | 226 + 232 | 0.9 + 1.5 | 3.4 | 1.1 / 3.2 | 6,053 | 2.7, 12.1 |
| 2 seats, fight | 31 | 586 (350 + 236) | 124 | 266 + 282 | 1.0 + 1.6 | 4.9 | 1.4 / 3.2 | 6,899 | 3.3, 16.7 |

**St. Jasper's (large map)**

| Run | Players | Draws (cam 1 + cam 2) | Shadow draws | Active meshes | Triangles (M) | Mesh evaluation ms | Layouts / style recalcs a frame | DOM nodes | GC ms/s, MB/s freed |
|---|---|---|---|---|---|---|---|---|---|
| 1 seat | 32 | 256 | 53 | 209 | 1.0 | 3.9 | 1.0 / 2.1 | 4,940 | 5.4, 37.1 |
| 2 seats near | 31 | 612 (333 + 278) | 67 | 273 + 283 | 1.3 + 2.4 | 8.3 | 1.3 / 3.3 | 12,516 | 3.0, 12.3 |
| 2 seats far (319 m) | 31 | 631 (376 + 255) | 72 | 315 + 260 | 1.7 + 2.7 | 6.4 | 1.1 / 3.2 | 5,705 | 1.3, 4.6 |
| 2 seats, fight | 32 | 774 (434 + 340) | 99 | 342 + 345 | 2.0 + 3.4 | 10.9 | 1.3 / 3.1 | 16,367 | 5.0, 9.1 |
| 2 seats, fight, Low | 32 | 636 (323 + 313) | 1 | 334 + 323 | 1.3 + 2.6 | 7.9 | 1.5 / 3.5 | 10,706 | 3.2, 14.8 |
| 1 seat, fight, High | 32 | 456 | 181 | 286 | 2.5 | 6.8 | 1.1 / 2.2 | 5,662 | 4.3, 16.3 |
| 2 seats, fight, High | 32 | 774 (474 + 300) | 163 | 325 + 299 | 2.5 + 3.8 | 9.2 | 1.3 / 3.4 | 5,399 | 2.6, 8.0 |
| 2 seats, fight, governor held at its most | 32 | 650 (386 + 264) | 111 | 284 + 268 | 1.7 + 2.7 | 4.6 | 1.2 / 3.3 | 5,613 | 2.4, 12.7 |

Frame time here (software; for comparing runs only), St. Jasper's: one seat median 336 ms, p99 1,315 ms; two seats
near 764 / 1,535 ms; two seats in a fight 995 / 1,142 ms. Maple Court: one seat 482 / 682 ms; two seats near
637 / 900 ms.

**Allocations** (V8's sampling heap profiler, garbage included, St. Jasper's fight, Medium, after settling): one seat
**9.1 MB/s**, two seats **11.2 MB/s**. Our biggest allocator in both is a `render` in the view chunk (1.7 → 2.6 MB/s;
minified, not pinned to one function yet), then Babylon's own (`J4` in the engine chunk, 0.4–1.2) and the effects'
`gather` (0.6–1.0); nothing else of ours is over 0.4 MB/s. The audit's suspects (P1-A) don't appear.

Frame time here (software; for comparing runs only), High: one seat median 1,094 ms, two seats 1,167 ms.

## What the numbers say

1. **A second view costs more than a view.** St. Jasper's draws 256 a frame with one player and 612–774 with two
   (2.4–3.0×). The step 0 measure (`?views=2`, one camera twice) had predicted 2.0×. Two things add to it: each split
   view sees more than one full view (its side-to-side field of view is held to a 21:9 screen's: main-view draws
   266/277 per view against 203 alone), and Medium's one shadow map grows to hold both players (53 → 67–99 shadow
   draws). Maple Court: 291 → 494–586 (1.7–2.0×).
2. **Finding what is in view is the biggest per-view script cost.** Mesh evaluation 3.9 → 6.4–10.9 ms here (2–2.8×):
   Babylon walks the scene's meshes once per camera. That is SPLIT_SCREEN.md section 8's `viewcull` (one shared walk),
   not a quick win.
3. **What is shared stays shared.** Animation, skinning, hands on guns, effects and the sim don't grow with the second
   seat beyond run-to-run noise (characters' clips 3.4–7.2 ms across all St. Jasper's runs, one seat or two); the shadow
   map is drawn once (camera 2's render targets: 1 draw). Allocations and GC do not grow with the second seat once the
   match has settled (St. Jasper's 4.6–14.8 MB/s freed with two seats against 12.2–37.1 with one).
4. **The HUDs' page work grows a little.** Layouts 1.0 → 1.1–1.5 a frame, style recalculations 2.1 → 3.1–3.5 (about
   +0.4 ms here). The DOM grows in some two-seat runs (12,500–16,400 nodes against ~5,000): not yet explained, see
   the audit's P1-C.
5. **High's split views are cheaper per view than Medium's.** One player at High draws 456 (181 of them shadows, 12
   post passes); two draw 774 (1.7×): each split view drops to 6 post passes and High's cascades stay on the first view
   (163 shadow draws). **The governor at its most** cut the two-seat fight from 774 to 650 draws (−16 %; the runs'
   views differ a little), with mesh evaluation 10.9 → 4.6 ms.
6. **Low barely cuts draws.** Two players in a fight on Low draw 636 against Medium's 774: Low drops the shadow map
   (99 → 1) and little else.

## What went wrong first (and what it found)

- The first St. Jasper's two-seat runs read ~95 ms a frame of message handling and ~55 MB/s of allocations
  (`moveCharacterNow` 16 MB/s, `headroom` 6, `move` 3, `reconcile` 1.4). Each seat held **120 unacknowledged inputs**
  (prediction.ts `MAX_PENDING`), and every reconcile replays them all through the character controller. Two causes:
  - **A slow machine's start**: the match worker runs seconds behind for the first minutes of a big map in software,
    both seats pile up inputs, then it settles to ~15. An artefact of this machine; the benchmark now waits for it
    (`PERF_SETTLE`), up to 10 minutes.
  - **Seat 2 "stuck" at 120: the same backlog, draining later.** In runs whose start took 10+ minutes, seat 2 read 120
    pending while seat 1 read 0. A first guess (the match handing an idle seat to a bot) was wrong: offline, only
    remote players are watched for idleness (matchHost `watchAway`), as the split-screen session pointed out. A probe
    over 15 minutes (a reading every 30 s: each seat's alive flag and pending inputs, its roster entry, the match's
    away/kind/alive/lastSeq) showed both seats at 120 for the first ~3 minutes, seat 1 draining first (one reading
    of 0 against 120), then both at 15 with message handling at ~9 ms. Never away, never a bot, never dead. The one
    difference: in the intermission seat 1 sends no inputs (0 pending) while seat 2 keeps sending (15), at ~2 ms a
    frame: noted for the split-screen session. The runs this touched are left out of the tables.
- The first start checks used Playwright's in-page polling, which St. Jasper's slow frames starved: the tool now asks
  from outside every 2 s.

## The audit, checked

An outside source review (read-only, unverified) listed these as hypotheses. Each against today's code:

| Finding | Verdict | Evidence |
|---|---|---|
| **P0-A** The `?views=2` probe renders one camera twice; build a real two-player benchmark | **Confirmed** (built) | `game/viewsProbe.ts` repeats `cameras[0]` (`view.ts` laySeats, `measuredViews()`). The seat mode above measures `?seats=2`. |
| **P0-B** `worldCameras()` / `worldPlanes()` rebuild arrays and frustum planes each call | **Confirmed, not hot** | `view.ts:1729-1737`: `worldPlanes` maps the cameras through `Frustum.GetPlanes` (Babylon `math.frustum.js:11`: 6 new `Plane`s and an array, after a matrix multiply). Called 1–2 times a frame (counted: 1.1 at 16 players, 2.0 with the crowd rule from 17), plus once per ragdoll start without planes: about 30 small objects a frame with two seats. Not among the top 15 allocators. A per-frame cache would save microseconds; not worth the risk to shake, FOV, zoom and respawn. |
| **P0-C** No per-camera timing and draw attribution; post per camera; keep one shared world update | **Partly confirmed** | Nothing split a frame by camera (perfProbe sums the frame): the benchmark now does, by Babylon's per-camera observables. The world update is already shared (one `updateAvatars`, one effects step), and so is the shadow map (camera 2's targets: 1 draw). Post: Medium none; High 12 passes alone, 6 per camera split (no SSAO, FXAA, half bloom: atmosphere.ts `setCameras`). The split-screen session notes its `wip/split-screen-shadows` uploads the light buffer per camera: to measure when it lands. |
| **P1-A** Per-frame allocations: `corpses.filter`, `debrisBodies.filter`, `new Quaternion` for debris, `new Set` in updateAvatars, `others.map` in seat setup, `poses.filter`/`find` | **Present, not hot** | All are in the code (`view.ts:3139`, `3161`, `3173`, `4368`; `session.ts:3756`, `5405`, `5408`, `5415`), each a handful of small objects a frame (the debris one per moving chunk). None is among the top allocators of either profile. Leave unless a later profile shows them. |
| **P1-B** Batching exceptions, shader variants, upload spikes; do deviceBudget and texture caps count both cameras | **Not applicable / not measured** | Textures are the scene's, shared by both cameras: two views don't add texture memory, so `deviceBudget.ts` needs no second count. Render targets per camera (post) are the only per-view memory. Batching and shader variants: not looked at yet. |
| **P1-C** Two HUDs and minimaps: layout, style, paint, needless DOM writes | **Confirmed, small** | Each seat's HUD writes unchanged values every frame: `hud.ts setHealth` (two texts, two bar widths), `setWeapons` (name, reserve, ammo texts), `setAds` (opacity), `setStatus` (timer text), `setStamina` (bar width). Other setters already skip unchanged values (`setPrompt`, `setTeamScore`, `setFireMode`, `setScope`, `setLowHealth`). Measured: layouts 1.0 → 1.3, style recalculations 2.1 → 3.3 a frame with two seats. The DOM's growth in some two-seat runs is open. |
| **P2** Sim, AI, nav, networking, MapMaker, loading, memory | Later | Only from measured evidence (owner's order). The idle seat's replay above is the one networking-side finding. |

## Existing systems (what to tune before building)

On main: `perfSwitches.ts` (about 50 `?perfoff=` switches), `frameGovernor.ts` (one level for the frame; `?govern=`),
`deviceBudget.ts` (texture cap and GPU memory for small devices), `perfProbe.ts` / `perfOverlay.ts` (F3) /
`perfRecorder.ts` (recordings, traces), `frameSpread.ts`, `animLod.ts` (with the crowd rule), `propLod.ts`/
`propFade.ts`, `ragdollBudget.ts`, the splat budget (`splatPlace.ts`), and tools/perf (perf96's gates, match-profile,
crowd-cost, client-perf). Branches: `wip/perf-battles-4` is stale (its work landed as `-4b` on 2026-12-08; it carries
build output: never merge); `wip/far-blasts`, `wip/core-feel-speed-1` and `-2` have landed. Nothing built and unlanded
is worth landing. Performance round 5's open items (fewer meshes per body, far skeletons) are mesh evaluation work.

SPLIT_SCREEN.md section 8's view budget is partly built: no ambient occlusion, half bloom, FXAA, heat haze held, one
shadow map (atmosphere.ts `setCameras`, view.ts `laySeats`). Not built: the governor starting a split match at a
quarter, props' fade and far chunks at 75 %, splat and small-effect caps per view, `viewcull`, `viewshadow`,
`viewbudget`.

## Proposed quick wins (for the lead, before any is built)

Each one commit on `wip/perf-split-1`, its own tests, before and after with this benchmark, a `?perfoff=` switch where
it changes behaviour.

1. **HUD: no write when nothing changed** (P1-C). `hud.ts` `setHealth`, `setWeapons`, `setAds`, `setStatus`,
   `setStamina` compare with what they last wrote, as `setPrompt` and the others already do. Nothing a player sees
   changes, and feedback is never delayed (a changed value is written the same frame). Measure: layouts and style
   recalculations a frame, one and two seats. Expected small (about +0.4 ms a frame of page work here comes from the
   second HUD; part of it is these writes).
2. **The governor starts a split match at a quarter** (SPLIT_SCREEN.md section 8, "Using what exists": the owner took
   it with the design, 2026-12-10). One rule in `frameGovernor.ts` (a start level by view count), set where the seats
   are laid out. On a machine with room it eases back to 0 after its calm spell (4 s); on one without, the first
   seconds of a split match don't run late while it climbs. Measured at its most here: 774 → 650 draws, mesh
   evaluation 10.9 → 4.6 ms; at a quarter, less. What a quarter cuts is only what the governor already cuts (far
   characters a rung slower, fewer far shadows and minor effects), never near combat feedback.
3. **Props' levels and the plants' range at 75 % with two views** (also section 8). A visual change: built on
   `wip/perf-split-2` behind a switch that stays off, with pictures from both views for the lead and the owner
   (lead, 2026-12-14).

Not proposed: caching `worldPlanes` (P0-B, microseconds), the per-frame allocation suspects (P1-A, not hot), a shared
walk for the views (`viewcull`, the biggest per-view cost but an architectural change), Medium's shadow box for two
far seats (the split-screen session's `atmosphere.ts`, in flight).

## Quick wins built (2026-12-14)

Same benchmark, Medium, 480 × 270, the build before (`PERF_DIST`, main plus the benchmark) and after on the same
machine, runs alternated. Pictures: none needed (nothing a player sees changes).

### 1. The HUD writes only what changed

`game/domWrites.ts` (`setText`, `setStyle`, `setHidden`, `setTitle`, `opacityText`): `hud.ts` `setHealth`,
`setWeapons`, `setAds`, `setStatus`, `setStamina`, `setVehicle`, `setMessageMenu`, `setMarker`, `setThrowable`, the
stats overlay; `awardsHud.ts` `phase` (on every snapshot); `combatReadouts.ts` the spray panel. Each compares with
what the page shows and writes only a change, at once, so health, hits, ammo and objectives are never late. Two
commits: the texts and widths first, then the `hidden` flags and tooltips a count of the page's DOM mutations found
(a MutationObserver over the HUD for 20 s, two seats, Maple Court, per frame):

| Writes a frame (two HUDs) | Before | After the first commit | After both |
|---|---|---|---|
| health, weapon name, ammo, reserve texts | 2 each | 0 | 0 |
| awards panel hidden (each snapshot) | 18.7 | 18.5 | 0 |
| countdown, countdown info, marker, vehicle panel hidden; grenade tooltip | 2 each | 2 each | 0 |
| quick-message menu, spray panel, stats overlay hidden | 1 each | 1 each | 0 |
| timer text (changes once a second) | 2 | 1.2 | 1.1 |

What is left is only what changed: the timer once a second (a frame here is about 0.7 s), the kill feed, the score
boxes (0.1–0.3 a frame).

The page's work a frame (CDP: layouts, style recalculations, their ms here):

| Maple Court, 16 players | Before | After the first commit | After both |
|---|---|---|---|
| two seats, run 1 | 1.1 layouts, 3.1 recalcs (1.3 ms) | 0.9, 3.1 (1.0 ms) | 0.8, 0.8 (0.5 ms) |
| two seats, run 2 | 1.3, 3.2 (1.4 ms) | 1.1, 3.1 (1.1 ms) | 1.0, 1.0 (0.9 ms) |
| two seats, runs 3 and 4 (before) | 1.1, 3.1 (1.1 ms); 1.2, 3.1 (1.5 ms) | | |
| one seat | 1.0, 2.1 (0.9 ms) | 0.6, 2.0 (0.9 ms) | 0.5, 0.5 (0.2 ms) |

**Benefit:** style recalculations a frame −70 % with two seats (3.1 → 0.8–1.0) and −75 % with one (2.1 → 0.5);
the page's restyle and layout time here roughly halved (1.1–1.5 → 0.5–0.9 ms with two seats). On a fast machine
this is a fraction of a millisecond a frame, but it is work every frame, twice with two players, and it was the
part of a second seat's cost that grew with the HUD.

Tradeoff: none seen; a value is compared before it is written (a string or a flag). Rollback: revert the two
commits; nothing stored changes.

### 2. A split match starts the frame governor at a quarter

`frameGovernor.ts` `startAt` / `splitStartLevel`, asked by `view.ts` `laySeats` with the seat count: two views start
the governor's stepped level at 0.25 (three or four at 0.5), which the knobs ease to; a machine with room steps back
down after its calm spell (4 s), as from any level. One seat, a held level (tests, driven pages: `?test=1`, the e2e
flows, the perf gates) or a level already higher: unchanged (tests in `frameGovernor.test.ts`). `?perfoff=splitgovern`
starts at 0 as before.

What the quarter level cuts (`PERF_GOVERN=0.25` against 0, the same build, two seats):

| | Governor 0 | Governor 0.25 |
|---|---|---|
| Maple Court, fight, 30 players: draws | 645 (385 + 259) | 626 (377 + 249) |
| triangles (M) | 1.2 + 2.0 | 1.0 + 1.6 |
| mesh evaluation, effects, ragdolls (ms here) | 8.1, 9.6, 4.5 | 4.6, 7.8, 5.7 |
| St. Jasper's, near, 30 players: draws | 548 | 649 |

The draw counts of two turning players move by about 100 between runs of the same build (where each view happens to
look), so St. Jasper's pair says nothing either way and Maple Court's −3 % draws is within it; the triangles and mesh
evaluation fall in step with what the governor cuts (far characters' detail, far shadows, minor effects). This
machine's frames are always late, so the level's real job, not running late in a split match's first seconds on a
player's machine, can't be shown here; it needs the owner's machine (F3). Tradeoff: in the first seconds of a split
match, far characters animate a rung slower and fewer far ones cast shadows, until the machine shows it has room.
Rollback: `?perfoff=splitgovern`, or revert the commit.

### 3. Props' levels and the plants' range at 75 % with two views (`wip/perf-split-2`; `?perfoff=splitreach` turns it off)

Built behind a switch that stayed off until the owner had seen the pictures; the owner then said to turn it on (lead,
2026-12-14): on whenever two or more seats play, one seat unchanged. `propLod.ts`
`reachDistance` reads a copy as farther by 1 / 0.75 in both level choices (the prop batches and GPU-instance sources);
`FoliageVisuals.setReach` draws each plant kind to 75 % of its range and writes its plants' fade values again, so they
fade out sooner rather than pop. Measured with `tools/perf/split-shots.mjs`: the same frame with and without the
switch, two players at fixed places and headings, nobody else in the match, Medium, 960 × 540.

**Not measured: Norman Shores, two views (unproven, this machine; to check on real hardware).** With two seats the
page and the match worker stopped answering for 10+ minutes after the start (a trivial page call queued 138–450 s, a
match command timed out at 60 s), then the page closed. Likely this machine (software rendering and the match on 4
cores, perhaps the bots' navmesh build), but not proven: a look on a real machine with `?seats=2` on Norman Shores
should say. Jungle Steps stands in as the open map.

**Jungle Steps** (`docs/pictures/perf-splitreach-jungle_steps-1.jpg` to `-3.jpg`: before | after | pixels changed by
more than 24 of 255; both cameras checked to stand where they were put):

| Places | Draws, both views | Triangles (M) | Pixels changed | What changed |
|---|---|---|---|---|
| middle and far spawns, toward the middle | 684 → 617 (−10 %) | 3.97 → 3.53 | 0.10 % | a pickup's spinning ring and weapon (they move anyway) |
| between spawn toward the middle, middle spawn away | 474 → 430 (−9 %) | 3.23 → 2.85 | 0.07 % | specks along far tree edges on the hillside |
| longest sightline, the spawns 85 m apart looking at each other | 682 → 630 (−8 %) | 3.98 → 3.54 | 0.18 % | thin outlines on the far tree canopy (far trees on their lighter level), the pickups |

Nothing pops; side by side nobody here could tell them apart (the lead agrees). Even Jungle Steps' longest line meets a
wall at about 30 m, so a truly open distance isn't shown.

**St. Jasper's: to take on a real machine.** With two views the page stopped answering once the players were placed,
at 960 × 540, 640 × 360 and 480 × 270 (as on Norman Shores; this machine, unproven). On a machine with a graphics
card: `pnpm build`, then `SHOTS_TEST=0 node tools/perf/split-shots.mjs st_johns` (pictures and counts in
`split-shots/`).

Tradeoff: with two views, props change to their lighter levels from 75 % of their usual distance and plants draw to
75 % of their range (fading out sooner, never popping). Benefit: about 8–10 % fewer draws and 10–14 % fewer triangles
across both views on an open map. Rollback: `?perfoff=splitreach` (the switch for measuring), or revert the commit.

## Next: two plans, not built (lead, 2026-12-14: "scope both as a short written plan, no code yet")

### A. One visibility walk for both views (`viewcull`)

**Measured cost per view.** Mesh evaluation (Babylon's active-mesh walk, perfProbe `cull`) on St. Jasper's, Medium,
32 players: one view 3.9 ms; two views 6.4 ms (far apart), 8.3 ms (near), 10.9 ms (fight): 2.5–7 ms more for the
second view here (software timing, but this is CPU work, so the ratio carries: about +65–180 %). It is the largest
part of a second view's script cost; animation, effects and the sim are shared already.

**What is already shared.** The candidate list (`meshSelection.ts selectLiveCandidates`: the meshes switched on, less
frozen shadow-only proxies and parked sources) is built once a frame and reused by both cameras. World matrices are
computed once a frame. What each camera repeats is Babylon's own walk over every candidate: its frustum test, the
level-of-detail choice, submeshes, render lists.

**The change.** Shrink what each camera walks instead of walking twice: Babylon calls `getActiveMeshCandidates()`
while `scene.activeCamera` is the camera being drawn, so the provider can answer per camera. Split the candidates once
a frame into the **still** ones (frozen world matrix: the level, props, batches, backdrop; most of the scene) and
the **moving** ones (characters, effects, vehicles, pickups). Put the still ones in a coarse grid (cells of about
32 m, rebuilt only when the still set changes: a map load, a wall breaking). Per camera: the moving candidates as
today, plus the still ones from the grid cells that camera's frustum touches. Each camera then walks roughly what it
can see instead of the whole map; one view gains as well (St. Jasper's draws about 250 of ~1,500–2,500 candidates).
Step 1, before building: count candidates, still versus moving, and cells per frustum (an extension of client-perf's
seat mode), to size the saving.

**Files.** `game/meshSelection.ts` (the grid and the per-camera answer), `game/view.ts` (the line that installs
`selectLiveCandidates`, line ~1417), `game/perfSwitches.ts` (`viewcull`), tests beside `meshSelection.test.ts`. None of
the split-screen session's in-flight lines.

**Risk.** A mesh missing from a camera's list is not drawn: a still mesh whose matrix is frozen while it moves
(doors? breakable walls' sections? the frozen-material census found such cases), meshes Babylon forces in
(`alwaysSelectAsActiveMesh`, GPU-instance sources activated by their instances), and the photo camera and MapMaker's
cameras. Mitigation: anything not certainly still goes in the moving list; a test compares each camera's active list
with and without the switch on the coverage map and St. Jasper's (they must be equal); the flicker and split-screen e2e
flows. Medium risk, medium size (one branch, its own check).

**Switch off.** `?perfoff=viewcull` (the provider answers as today).

### B. Medium's one shadow map for two seats

**Measured cost.** Shadow draws a frame on St. Jasper's, Medium: one seat 53; two seats 67 (4 m apart), 72 (319 m
apart), 99 (fight); Maple Court 88 → 86–124. Medium's one map covers both seats by growing its box
(`atmosphere.ts`, `setCameras` and the box that follows the seats), so it takes in more casters and spends its texels
over a larger area.

**What a change would buy.** SPLIT_SCREEN.md section 8's design is "each view gets half of the 2048 map round its
player": two tight boxes, one region of the map each. That draws each seat's casters separately, about 2 × 40–53 =
80–106 shadow draws by today's one-seat counts: the same as the grown box or more. **So it is not a draw saving.** What
it would buy is sharper shadows when the seats are far apart (the grown box's texels are spread over both places): a
quality question, not a performance one.

**Recommendation.** No performance work here. The quality question belongs to the split-screen session, whose
`wip/split-screen-shadows` (shadows and the clustered lights' per-view lamp mask) is changing this code now; it also
uploads the light buffer once per camera, which the seat benchmark will measure once it lands. If it is built later,
files: `game/atmosphere.ts` (the box per seat, the shadow matrix per camera), `game/shadowCasters.ts` (casters per
region); risk: shadow seams and swimming at a region's edge, every flicker flow; switch: `?perfoff=viewshadow`.

## Characters with two views: measured (2026-12-14, `wip/perf-bodies`, measurement only)

`client-perf.mjs PERF_BODIES=1`, two seats, Medium; per camera, averaged over 10 frames.

**What a body costs.** Each body's skinned parts are already merged into one draw per material
(`content/mergeParts.ts mergeSkinnedParts`): 1.1–1.9 draws a body in the main pass, at every distance. Its
low-detail copy works: Babylon picks `<look>_lod` past 18 m (12.6 m in a crowd; asked directly with `getLOD` for
bodies 46–104 m off). (The census's "low-detail share" read 0 %: Babylon lists the full mesh as active while it draws
its low-detail copy, so that column is dropped.) Held guns in others' hands: 0.2–2.1 draws a frame.

**What is wasted: bodies drawn in a view that can't see them.** A body's meshes skip Babylon's own frustum test
(`alwaysSelectAsActiveMesh`, `characters.ts`; skinned bounds go stale as a body animates). Out of view, the game
hides a body only in a crowd (more than 16 players) and only when it is outside *every* seat's view
(`view.ts`, `inAnyView`). So with two seats, each camera draws the bodies the other seat sees; with 16 or fewer
players, every body in every camera:

| Run | Bodies drawn a camera | Drawn though outside that camera's view (draws) |
|---|---|---|
| Maple Court, fight, 16 players | ~16 / ~15 | 9.5 / 11.2 |
| Maple Court, 137 m apart, 16 players | ~13 / ~13 | 10.6 / 8.9 |
| Maple Court, fight, 32 players (crowd rule on) | ~18 / ~18 | 6.3 / 11.1 |
| St. Jasper's, fight, 32 players (crowd rule on) | ~18 / ~18 | 6.0 / 14.9 |

So **a third to four fifths of the body draws in a split view are of bodies that view can't see**, each a full
skinned draw (vertex skinning on the graphics card, two passes where they cast). One view gains too with 16 or fewer
players (bodies behind the player).

**Options checked:** the low-detail switch already works; merging a body's parts is done; instancing skinned bodies
needs baked animation (QUEUE Features, "Far characters cheaper", L). **Recommendation: let each camera cull bodies
itself.** Give each body's meshes a fixed, generous box (its size scaled to the look, its reach, a weapon's length)
instead of `alwaysSelectAsActiveMesh`, so Babylon's own frustum test, run per camera, leaves out the bodies that
camera can't see; ragdolls, your own and seated bodies keep always-selected (their pose leaves any box). Files:
`content/characters.ts` (the box in place of the flag), `game/view.ts` (the ragdoll and own-body cases, one place
each), a switch `?perfoff=bodycull`. Risk: a body clipped at the edge of the screen if its box is too small (a long
reach, a dive, a mount): pictures at the screen's edges and the characters and split-screen e2e flows; the crowd
rule stays as it is. Expected: 6–15 fewer body draws a camera with two seats, the same for one seat in small
matches; measured with this tool before and after.

## Per-camera body culling (2026-12-14, `wip/perf-bodycull`; `?perfoff=bodycull` turns it off)

**What it does.** Each camera now leaves out the bodies outside its own view. A body's skinned meshes still skip
Babylon's bounds test (`alwaysSelectAsActiveMesh`: their bind-pose bounds don't follow the pose); instead
`game/meshSelection.ts` `BodyCull` gives each body a fixed, generous box round where it stands, sized once from its own
bind pose (`measureBody`: the look's scale and a creature's size included) and grown for any pose (`bodyBox`: 1.35 × its
height up for arms up a ladder, its height or span × 1.25 out for prone, a slide or a long gun, 0.4 m all round). The
active-mesh candidate provider (`selectLiveCandidates`, already shared by both cameras) answers each camera's own pick
with the frame's candidates less the skinned meshes of bodies whose box is wholly outside that camera's frustum. Not
left out, ever: ragdolls and bodies falling dead, a seat's own body, riders (seated or in a seat), bodies under a canopy
or on a zipline, your own hidden body; bodies the crowd rule already hid are off anyway. Shadow maps keep their own
caster lists (they still draw a body out of view whose shadow is), held guns and the rest under a body keep Babylon's
own bounds test. One view gains too, with 16 or fewer players (bodies behind you). Not in `content/characters.ts`:
the box lives with the candidates, so the exemptions are one place in `view.ts` (`updateAvatars`) and nothing about a
body's meshes changes. Unit tests: `test/bodyCull.test.ts` (the box holds a ladder, a long sniper's hands, prone and
slide poses at look scales 0.6–2; a body half off each edge of a real frustum is kept, one behind or clear of an edge is
left out; a scene's active meshes with two bodies, a camera turned round, and an exempt body).

**Measured** (`client-perf.mjs PERF_SEATS=2 PERF_BODIES=1`, Medium, same build with and without `?perfoff=bodycull`,
nothing else running). Bodies drawn though outside a camera's view, camera 1 / camera 2:

| Run | Off | On |
|---|---|---|
| Maple Court, fight, 16 players | 8.8 / 8.4 | 0.7 / 0.8 |
| Maple Court, 150 m apart, 16 players | 10.5 / 9.6 | 0.7 / 1.6 |
| Maple Court, fight, 32 players (crowd rule on) | 7.1 / 12.0 | 1.2 / 1.1 |
| Jungle Steps, fight, 16 players (two pairs) | 7.6 / 7.7, 9.2 / 8.9 | 1.0 / 2.1, 0.9 / 1.0 |
| Jungle Steps, fight, 32 players | 8.7 / 11.4 | 2.1 / 3.0 |

What is left (about 1–3 a camera) is bodies whose generous box touches the view though their chest's 1.2 m sphere (the
tool's test) doesn't. So **about 6–10 skinned draws fewer a camera**, a full skinned draw each. The scene's total draws
move more from run to run (a fight's placement differs each time) than this saving, so the totals and frame times
(software rendering here, 4 cores) show no reliable difference; the counts are what carry to a real machine.

**St. Jasper's: not measured; one lean to check.** On this machine a two-seat St. Jasper's match often doesn't settle:
the page falls minutes behind at the start, holds 120 unacknowledged inputs a seat and closes after about 20 minutes.
Alternated on the same build: with culling on it stalled 4 times out of 4; off, it settled twice (384 s, 209 s, the
first two runs) and then stalled twice too (one clean, one beside a low-priority prepush). A plain probe of the same
build with culling on, without the benchmark's turning and placing, settled in about 150 s with no page errors and the
culling working. So both stall here and no cause in the change was found, but 4/4 against 2/4 is a lean: **to check on
a real machine with a St. Jasper's two-player recording, with and without `?perfoff=bodycull`**, once it lands.

**Pictures** (`tools/perf/bodycull-shots.mjs`: one bot held in a pose at spots worked out from seat 1's camera, each
shot on the same held frame with the culling and with every body placed as before; the picture's third panel marks
pixels that differ). Maple Court, seat 1 on the open lawn at (56, 48), two seats split top and bottom, 960 × 540:
`docs/pictures/perf-bodycull-edges-close.jpg` (every case, a close-up round the body: with culling | without),
`perf-bodycull-edge-1.jpg` (half off the left edge), `-3.jpg` (half off the top), `-8.jpg` (sliding across the left
edge): each shot with | without | pixels changed.

| Case | Where it landed on seat 1's view | Camera 1 | Camera 2 (looking away) | Same picture? |
|---|---|---|---|---|
| 1. standing, half off the left edge, 6 m | x −1 | drawn | left out | yes (body cut by the edge) |
| 2. crouched, half off the right edge, 6 m | x +1 | drawn | left out | yes |
| 3. standing, half off the top edge (looking down) | y +0.95 | drawn | left out | yes (legs in from the top) |
| 4. standing, half off the bottom edge (looking up) | y −1.01 | drawn | left out | yes |
| 5. sniper at 60 m, side on | x 0.27 | drawn | left out | yes (behind a house from here) |
| 6. sniper just off the left edge, gun across the view | x −1.12 | drawn (its box reaches in) | left out | yes |
| 7. prone across the right edge, 5 m | x +1 | drawn | left out | yes |
| 8. sliding across the left edge, 5 m | x −1 | drawn | left out | yes |
| 9. on a ladder, right side of the view | x 0.7 | drawn | drawn (in its view too) | yes |
| 10. well outside the view | behind, to the left | left out | left out | yes |

The only pixels that differ between the two shots are the seats' own hands and guns (their idle sway) and, once, a
puff of smoke in seat 2's view; nothing on or round a body. In 5, 6, 7 and 9 the body is hidden behind a wall or just
off the frame from that spot, so those show only that nothing changed; the edge cases 1–4 and 8 show the body cut by
the edge, the same with and without.

Tradeoff: none seen; the risk is a body clipped at a screen edge if a pose leaves its box, which the box's margins and
the pictures cover. Rollback: `?perfoff=bodycull`, or revert the commit.

## The second pass: an independent review's questions (2026-12-14, `wip/perf-pass-2`, measurement only)

The review accepted these conclusions (2026-12-15). The rejected ideas are listed with their evidence in
docs/perf/TRIED.md; the research topics it added are in docs/QUEUE.md (Features, "Performance research topics"); the
next task waits on the owner's real-machine check (docs/perf/2026-12-15-owner-benchmark.md).

The owner passed on an independent review of this page: validate body culling on a real machine; explain the DOM's
growth; scope the still-mesh grid; find out whether 120 unacknowledged inputs can happen on a real machine; see why
Low cuts so few draws; name the biggest allocator through source maps; skip micro-optimizations profiling shows don't
matter; shadow-map work deferred. Everything below was measured on this machine (software rendering, 4 cores; the
counts carry over, the times only as ratios), with new `client-perf.mjs` options: `PERF_SOURCEMAPS` (a build made with
`vite build --sourcemap`; minified frames named by source file and line), `PERF_CPU`, `PERF_DOM`, `PERF_FREEZES`,
`PERF_FAMILIES`, `PERF_TRACE` / `PERF_THROTTLE`. No game code changed.

### 1. The biggest allocator, named

Maple Court, two seats in a fight, 16 players, Medium: 12.4 MB/s allocated. The minified `render` (1.7 MB/s) is
**`GameView.render`** (`view.ts:7477`): the frame itself, so its share is everything Babylon allocates while drawing.
Under it: PBR materials working out their shader defines again (`isReadyForSubMesh` → `PrepareDefinesForLights`,
`MaterialDefines.toString`: ~0.5 MB/s) and animation curves (`_interpolate`, `_setValue`: ~0.3 MB/s). The defines
work is `meshSelection.ts freezeStaticMaterials` freezing materials (`Material.freeze` marks them dirty once):
counted over 40 s on Maple Court it froze and thawed **nothing** after the start; St. Jasper's froze 15 and thawed 4
in 20 s (its trees' bark and leaf materials thaw when a new plant mesh comes and freeze again a minute later). So it
is the start's one freezing pass, not a churn.

The next allocators are a model's creation, not the frame: `refreshBoundingInfo` from `content/models.ts instantiate`
(1.1 MB/s: a clone copies its vertex data once; bots' respawns and picked-up guns) and `guardUnderside.ts
undersideAt` (0.6 MB/s; 1.9 ms/s of CPU here) measuring a long gun's handguard the first time a hold is posed: cached
per hold, but `attachments.ts holdWith` makes a new hold for each gun with an underbarrel attachment, so each such
gun in a new hand measures again (a few ms a pickup here). The rest are a fraction of a MB/s each (`characterAnimator`
bones' quaternions, `freshWorld`).

GC on this run: minor collections 2.7–4.4 ms a second, no full collection. **Recommendation: nothing to change.**
The one candidate, keying the handguard cache by gun model rather than by hold object, saves a few ms per pickup on a
slow machine; it goes on the list of small fixes only if a recording shows pickup hitches.

### 2. The DOM's growth: garbage waiting for a full collection, not retained

CDP's `Nodes` counts every node the renderer holds, detached ones waiting for the collector included. `PERF_DOM`
reads it against the nodes in the document, then forces a full collection:

| Run | CDP nodes | After a full collection | In the document (elements) |
|---|---|---|---|
| Maple Court, two seats, settled | 5,761–6,662 | 5,007–5,037 | 3,675 (2,157) |
| St. Jasper's, two seats, 150 s into its slow start | **14,905** | **6,309** | 4,026 (2,413) |

So the 12,500–16,400 of the first runs were **thrown-away nodes not yet collected** (8,600 of St. Jasper's 14,905):
a match that stays in its start (the board up, `session.ts` `boardUntil`) redraws the scoreboard every 250 ms, and
`scoreBoard.ts` rows write their changed numbers (pings, scores) as new text nodes; with 32 players' rows that is
thousands a minute, cleared by the next full collection. The ~1,400–2,300 nodes held outside the document after a
full collection are the same on both maps (prepared panels and templates), not growing. **Recommendation: nothing to
change**: a text write is microseconds, and the board is up only on Tab, at the start and at the end.

### 3. 120 unacknowledged inputs: not reachable by a slow machine alone

How the numbers bound it: the page sends one input a tick of real time, at most 15 a frame (a frame's time is capped
at 0.25 s, `session.ts`); the host applies up to 2 a tick per player (`match.ts MAX_INPUTS_PER_TICK`) and holds at most
32 (`MAX_QUEUED_INPUTS`: older ones are dropped and the acknowledgement moves past them); the page keeps at most 120
(`prediction.ts MAX_PENDING`). A host that runs slow still acknowledges, so the count stays near 32 plus a frame's
inputs. Measured with the match on the page's own thread (`?sim=main`), on this machine's 1–2 fps frames, the host
starved to 4–8 ticks a second (60–150 dropped a second) for 90 s: **unacknowledged inputs 26–56, never 120**.

What does reach 120 is **no acknowledgement at all for about 2 seconds**: a host whose one wake takes that long (here,
the match worker starved of CPU by software rendering on St. Jasper's: below), or a link with a round trip near 2 s.
The real-machine numbers: the sim takes 2–9 ms a tick at 96 players (docs/PERF_96.md), and St. Jasper's with 32 bots
4.9 ms on average here headless (p95 7.4 ms, max 18 ms; below), so a host on its own core does not stall that long in
play. What happens if it does: the oldest predicted inputs fall off, and each reconcile replays up to 120 steps of the
character controller until the acknowledgements come back (the 95 ms-a-frame of message handling seen here); it
clears once they do. **Recommendation: no change to prediction or the sim.** If owners' recordings ever show it (the
performance overlay's "unacked input"), the place to look is the link or the host's machine, and a cap on replays per
frame would be the change to weigh then, with evidence.

### 4. St. Jasper's start stall: this machine, not the game

The same match headless (`pnpm bench 32 40 maps/st_johns.json --mode=core.tdm`, this CPU): 4.9 ms a tick (p95 7.4,
max 18; the budget is 16.7), its character moves the heaviest part (4.6 ms of CPU, against Maple Court's 1.6). In the
browser here the stall reproduces (two seats: 120 unacknowledged inputs for 150–700 s; one run's page closed after
the 600 s limit), with the culling on or off. Software rendering spreads every frame over all four cores, and the
match worker, which a real machine gives a core of its own while the graphics card draws, gets what is left. So the
stall is this machine's; the owner's split-screen recording on St. Jasper's (asked for once body culling lands) is
what says how the map runs.

### 5. Why Low cuts so few draws

Maple Court, two seats in a fight, per camera (`PERF_FAMILIES`: drawn meshes by family, about one main-pass draw
each):

| | Main-pass draws a camera | Shadow draws | Foliage (`env`) | Effects (`gv`) | Props | City tiles | Scenario (`sc`) | Static | Pickups | Bodies (`meshy`) |
|---|---|---|---|---|---|---|---|---|---|---|
| Medium | 202 / 211 | 121 | 41–43 | 35 | 20–31 | 16–29 | 23–28 | 15 | 14–15 | 15–16 |
| Low | 180 / 182 | 0 | 31–32 | 11 | 24–28 | 25–26 | 24–25 | 18–20 | 15 | 11–12 |

Low's saving is the shadow map (a third of Medium's draws on the first camera); its main pass is only ~10 % lighter
(fewer plants, the terrain drawn coarser). **What Low draws is the level's own content**, props, city tiles, scenario
pieces, static meshes, pickups, foliage and the backdrop, which no quality level changes: props switch to their
lighter detail and plants fade at the same distances on Low as on High. The existing systems that could do it:

- **The split-screen reach** (`propLod.ts` `SPLIT_REACH`, `foliage.ts setReach`): props' detail levels and plants'
  range at 75 %. With two views it saved 8–10 % of draws on an open map with no visible change (quick win 3). On Low
  it would apply to one view too. Built and measured below: too small on Low.
- **The frame governor's start level** (`frameGovernor.ts startAt`, as `splitgovern`): its knobs cut CPU (far
  characters' animation, far shadows, effects), not draws; not a draw lever.
- Not proposed: a shorter camera range or thicker fog on Low (it changes what a player can see, so gameplay).

### 6. The still-mesh grid: scoped, measured, shelved

Counted on `wip/perf-viewcull` (`PERF_CENSUS`, the counts per camera): a grid of 32 m cells over the still meshes
would trim each view's walk by **10–17 % on Maple Court and Jungle Steps, 17–23 % on St. Jasper's with two seats**
(31 % with one): a split view is wide, so about half the cells are in it. That is perhaps 10–15 % of mesh evaluation
(St. Jasper's: 6.4–10.9 ms here with two seats), for a medium risk (a mesh left out of a camera's list is not drawn).
Freezing the still meshes nobody froze, the cheaper half, was built there and measured no gain. **Recommendation:
shelved** until a real machine's recording shows mesh evaluation as the limit; the counts stand as the scope.

#### `lowreach`: built, pictured, measured: no gain worth a switch (2026-12-14, `wip/perf-lowreach`, parked)

Built as proposed (`propLod.ts viewReach`, `?lowreach=1`; set as the view starts too, since one seat never lays its
seats out). One view on Low, the same places without and with it (`split-shots.mjs SHOTS_SEATS=1 SHOTS_TOP=40`: from
the ground at three spawns and from 40 m over the middle):

| Map | Middle spawn | Between | Longest sightline | Top-down |
|---|---|---|---|---|
| Maple Court, draws | 134 → 133 | 206 → 208 | 207 → 206 | 128 → 128 |
| St. Jasper's, draws | 280 → 271 | 342 → 342 | 375 → 376 | 198 → 188 |
| St. Jasper's, triangles (M) | 1.16 → 1.10 | 1.27 → 1.22 | 1.25 → 1.22 | 0.91 → 0.89 |

Draws 0–5 % fewer, triangles 2–5 %. The pictures (looked at, side by side) show no difference from the ground and a
tree's and the fountain's lighter levels from above. A prop at its lighter level is still a draw, and Low already
thins its plants, so the reach has little left to take on Low. **Not worth a switch: parked, no check.**

### What this pass recommends building

Nothing. The allocations, the DOM growth and the material freezing are not per-frame waste; the unacknowledged
inputs and St. Jasper's stall are this machine's; `lowreach` measured too small. What remains open is the owner's
real-machine recording (body culling, St. Jasper's).
