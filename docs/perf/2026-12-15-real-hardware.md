# Real hardware, first look: four M1 Pro recordings and two console warnings (2026-12-15)

**These four recordings and both console warnings are the pre-body-culling hardware baseline** (owner, 2026-12-15):
build 0.10.0 (cbbb441) has no per-camera body culling, so it cannot be the cause of the T-pose or the snapshot
backlog; both are investigated in the existing character visibility (the crowd rule), animation scheduling, pose
initialization and main-thread load. Once body culling lands, the same runs are repeated with it on and off
(`?perfoff=bodycull`) to measure its own share, and both warnings are counted in those runs to see whether it helps
or worsens them.

Investigation only: no game code changed. The owner's four recordings (Drive, 2026-12-15 00:32–00:44 UTC) and an
outside audit's reading of them (GPT) were checked against the raw files and the source. What follows separates what
the files show, what the source explains, and what still needs a measurement.

Machine: Apple M1 Pro (10 cores), Chrome, WebGL2 through ANGLE on Metal, screen 1920×1080 at 2× (window 1920×958),
Medium, render scale `auto`, no frame cap. Build 0.10.0 (cbbb441): **before** body culling (not in that build).
Local Team Deathmatch; the seat count isn't in the files (the recordings don't record it), so solo and split are taken
from the order, which every figure agrees with.

## 1. The recordings, checked

Recomputed from `perSecond` without the first row (see 4), each row weighted by its frames:

| | Maple solo | Maple split | Jasper solo | Jasper split |
|---|---|---|---|---|
| Seconds, frames | 76, 3,883 | 72, 1,639 | 133, 6,848 | 73, 1,893 |
| FPS | 51.1 | 22.8 | 51.5 | 25.9 |
| Frame ms (avg / median p95) | 19.7 / 25.1 | 44.9 / 52.6 | 19.5 / 23.9 | 39.8 / 45.5 |
| Players: the header (avatars + 1) | 59 | 59 | 63 | 63 |
| Players: the host's count (bots in the hitch samples, plus the seats) | 64 (63 bots + 1) | 64 (62 + 2; 63 bots from 72.7 s) | 64 (63 + 1) | 64 (62 + 2) |
| Draws a frame | 389 | 959 | 386 | 1,059 |
| Scene render ms (of it mesh evaluation) | 7.91 (2.23) | 20.73 (5.19) | 8.47 (2.39) | 20.80 (5.59) |
| Characters ms (clips + aim / skinning / hands) | 4.13 (2.38 / 0.34 / 1.09) | 12.26 (7.82 / 1.93 / 5.01) | 3.12 (1.62 / 0.28 / 0.49) | 5.95 (3.01 / 1.25 / 1.12) |
| Characters drawn / animated / skinned a frame | 32 / 5.1 / 8.2 | 54 / 17.7 / 44.0 | 32 / 4.1 / 5.9 | 49 / 10.8 / 26.8 |
| Shadow ms, casters | 1.96, 65 | 2.63, 83 | 1.78, 25 | 2.50, 32 |
| Net in ms | 0.37 | 1.12 | 0.37 | 1.12 |
| Server tick ms | 1.92 | 2.07 | 2.28 | 2.51 |
| Frame governor | 1.0 throughout | 1.0 | 1.0 | 1.0 |
| Hitches (> 50 ms; with the stale first interval, see 4) | 2 | 300 | 5 | 62 |
| Hitches without it (GPT's M1-BASELINE count) | 2 | 299 | 4 | 61 |

**Correction (2026-12-15, GPT's M1-BASELINE.md, checked against the four files):** the recordings' player count is
the view's avatars plus one (`session.ts` `recorderContext`), not the match's roster. The host's own count, which the
hitch samples carry as `server.bots`, says all four were **64-participant matches**: 63 bots and one player solo, 62
bots and two players split. They are not the 63 this report and M01 called them. The 63-combatant workload of the
Phase 3 checks (two players and 61 bots) is a different, smaller match; compare it with these recordings only as a
separate 64-participant control.

**The audit's table holds**, to rounding (its FPS are the files' own totals, which include the first row). Two
things it didn't say:

- **The frame is the page's own script.** Summed, our timers cover the frame (Maple split: characters 12.3 + scene
  20.7 + shadow 2.6 + effects 1.8 + game 1.9 + net 1.1 + ragdolls 1.0 + HUD 0.3 ≈ 42 of 44.9 ms), time outside our
  script on late frames is 0.6–1.2 ms, and on Maple split's 299 hitches 84 % of the time is our own work. **So the
  split frame is main-thread CPU-bound**, not waiting on the graphics card. (Render scale won't move it much; a
  resolution pair would prove it: section 6.)
- **A draw costs about 20 µs of CPU here**, flat: scene render ÷ draws = 20.3 / 21.6 µs (Maple solo / split), 21.9 /
  19.6 µs (Jasper). The scene's time is its draws: ~960–1,060 draws are ~20 ms whatever they are.
- The governor is at its most (1.0) in all four, solo too (solo runs at 51 fps, so it is "late" against 60 the whole
  time): its knobs are all spent before split screen starts.
- The simulation has room: 2.1–2.5 ms a tick against 16.7.

## 2. The two console warnings, from the source

**"The page fell 1.0 s behind its match; 31 snapshots were merged to catch up"** (`game/snapshotMerge.ts`,
`SnapshotCoalescer.flush`). The match worker sends 30 snapshots a second; the page delivers the first of a burst
at once and merges any that arrive before its next free task. The warning (once per page) means **a single delivery
merged more than a second's worth: the page's thread didn't get a turn for over a second.** It is a symptom of a long
block, not a network or timer problem (the `setTimeout` frames in the stack are the coalescer's own "next free
moment" marker). What merging does: one snapshot's work instead of 31 (positions, health and the acknowledgement are
full state, so the newest wins); every non-visual event of all 31 is kept in order (hits, deaths, scores);
past a second's worth, purely visual events (tracers, impacts, blasts) are dropped, as a hidden tab does. Prediction
then reconciles once against the newest acknowledgement; inputs weren't being produced during the block either (a
frame's time is capped at 0.25 s), so unacknowledged inputs don't pile up from it (pass 2, section 3, still holds).
**Correct by design; the question is the block.**

**Correction (2026-12-15, after the GPT audit's T01):** the recorder pairs each frame's interval (from the previous
frame's start) with the *current* frame's work, so a hitch's "our script took 44 ms" may describe the wrong frame;
and the recorder keeps only a long frame's three longest scripts, so "45 ms of script" was never a total. The
attribution below is withdrawn: what is left is that a 1.45 s frame happened and the browser counted 1.41 s of it as
blocking. Its cause waits for the fixed recorder and a trace (docs/perf/2026-12-15-gpt-audit-review.md).

**The block is in the recordings.** Jasper split, 9 s in: one frame of **1,452.6 ms**, of which our script was 44 ms;
the browser's long-animation-frame entry for it: duration 1,462 ms, blocking 1,412 ms, scripts 45 ms, and rendering
began 1,416 ms in (the recorder's `render` field is `renderStart` minus the frame's start, not the render's length).
So **1.4 s of main-thread task time came before the frame's rendering and wasn't script the browser could attribute**:
the kinds of work that look like that are a garbage collection's pause, deserializing a large message (the match
worker's), compiling WebAssembly, or decoding an image. No new shader that second (`shadersNew` 0), no body built
(`built` 0). The heap is large in this run (1.8–2.06 GB; 1.0–1.3 GB on Maple), and a big collection happened shortly
before (2,060 → 1,803 MB between 6 and 7 s), so a collection's pause is the first suspect, not shown: the heap is
read once a second. A Chrome trace of that moment names it (section 6). (The console lines the owner quoted came
from a later page load, 19:47:54 local, after the recordings ended at 19:44: so they can't be matched to a recorded
frame. The 1.45 s frame is the same kind of event.)

**Correction (M01, docs/perf/2026-12-15-m01-allocation.md):** a full collection is no longer the first suspect.
In all four recordings, every full collection shows as a fall in `heapMB` and costs a 15–70 ms hitch in its own second,
not a freeze. The 1.45 s frame came 2 s after the collection at 7 s, and its own second freed nothing (1,803 →
1,817 MB): unlikely to be a collection, though once-a-second heap readings can't rule one out (GPT's M1-BASELINE.md). What remains: deserializing a large message, compiling WebAssembly, decoding an image, or work the browser
does outside script. The trace (section 6) still names it.

**"[pose-check] a body drawn in its bind pose (T-pose) for 1904 ms"** (`game/poseCheck.ts`, called from
`view.ts checkPoses` four times a second). It fires when a body on screen has had its skin in the bind pose for at
least 600 ms **and** 30 drawn frames (once per body per match). At 25 fps, 30 frames alone are 1.2 s, and a frame
like the 1.45 s one above adds its whole length, so 1,904 ms is a short real T-pose stretched by slow frames, or a
body caught across a stall. Its report holds exactly what the questions ask (spawning or not, `fromPool`, `lives`, the
detail level drawn, `awaitingPose`, the animator's state, and each skeleton's frames since it was last skinned), and is
kept in the browser: **Esc → Settings → Copy performance report** includes it (also `localStorage['tt.poseReports']`).
From the source, the paths that can show a bind pose:

- A body that comes back into view after the crowd rule (more than 16 players: all these matches) hid it: it was made
  dormant (`setDormant`, clips paused); the "never posed: stay hidden" guard (`awaitingPose`) looks only at `posed`,
  which is already true from before, so it shows at once and waits for its animation step, which at the governor's
  most can be every 6th–12th frame.
- A body taken back from the body pool (`fromPool`, `lives` > 1) with its skeleton at rest.
- Not body culling: not in this build; and a culled body still has its skeleton prepared by the shadow pass and the
  other camera.

Which one it was, the report will say. **Ask for it before changing anything** (the owner's machine has it now).

## 3. One cause behind all three?

**Partly confirmed, partly not.**

- **Snapshot warning ← long main-thread block: confirmed** (mechanically: the warning is defined by one).
- **Low split FPS ← main-thread CPU: confirmed**, but it is steady load (draws and characters), not stalls: Maple
  split's 300 hitches are frames of 50–130 ms in a run averaging 45 ms, its p95 52.6 ms.
- **The 1.4 s blocks ← main-thread work that isn't attributed script: open.** Not our JS, not a new shader by our
  count, not a body built; unlikely to be a full collection (M01: the heap didn't fall that second; once-a-second readings can't rule one out). Needs a trace.
- **T-pose ← the same pressure: plausible, not shown.** Slow frames lengthen how long one is held and delay the step
  that would pose it; the report will say whether it was a pooled or un-dormant body.

## 4. The recorder's own errors

- **The first frame's duration is stale (confirmed, root cause found).** `perfProbe.lastFrame` keeps the last frame
  of the previous time the probe was on; a new recording's first frame measures from it. Maple split's 99,396 ms is
  exactly the gap from the end of Maple solo (00:33:38) to the start of Maple split (00:35:17); Jasper solo's 139,083
  ms the gap after Maple split ended. It lands in the histograms, `frameMax`, the first second's average and one
  "hitch". Fix: `perfProbe.use()` resets `lastFrame` when the probe goes from off to on (one line, a test).
  Analysis tools (compare.mjs) should also skip a first frame over 10 s for the recordings already made.
- **Two fields named `meshes` (confirmed).** The first is the meshes drawn that second (`DrawCounts.meshes`, the
  active meshes); the second is the memory readout's scene mesh count (all meshes alive). Rename the second
  `meshesAlive` (version stays 1; `compare.mjs` reads both names).
- **Missing, and cheap to add** (opt-in where not free, in the existing recorder, not a new system): build and commit
  are already in `app`; add the **seat count**, the **render size** (the canvas's drawing-buffer size and the hardware
  scaling level), the **perf switches** (done on `wip/perf-bodycull`: `settings.perfOff`), **draws per camera**, the
  **snapshot coalescer's figures** per second (merged, most at once, late: `SnapshotBacklog` exists already), **pose
  reports** (into the recording, with their time), **visibility changes** (`tab` exists per hitch; add per second),
  the **governor's level** (there) and, opt-in, **draws by mesh family per camera** (the cloud tool's `PERF_FAMILIES`
  logic) and **GPU time** (`EXT_disjoint_timer_query_webgl2` where the browser exposes it: Chrome on Mac usually
  doesn't; report "none").

## 5. The largest actual costs

**1. Draw submission: ~20 ms of a 45 ms split frame.** ~20 µs a draw × ~1,000 draws. A second view more than
doubles the draws (389 → 959: the split view's wider sideways field of view, each view's own effects, plus every body
drawn in both views). Which families the 959 are is not in the recordings; on the cloud machine (Maple Court, two
seats, 16 players, per camera) they were foliage 41–43, effects 35, props 20–31, city tiles 16–29, scenario pieces
23–28, bodies 15–16, static 15, pickups 14–15, backdrop 8, glass 6–7. Body culling (built, checking) removes the
bodies a view can't see: 8–12 draws a camera on the cloud machine; with 59–63 players more.

**2. Characters: 12.3 ms on Maple split (×3 from solo, for ×1.7 bodies drawn).** The per-body cost doubles with two
views (0.13 → 0.23 ms). Two reasons in the source (`view.ts updateAvatars`, `animLod.ts`):

- **Each body animates at its nearest player's rate, with the narrower view's field of view**, so both players'
  surroundings animate at full rate: animated bodies 5 → 17.7 a frame, hands on guns following (1.1 → 5.0 ms).
- **A body's screen share is measured against its view's height, not the screen's** (`ragdollBudget.ts
  screenShare`: body height ÷ the view's height at that distance). A split view is half the screen, so every body
  counts as twice the pixels it covers, and steps a rung faster than its size on screen needs.

`skinned` rises 8 → 44 a frame. Why five times while animated rose 3.5 times is not explained yet (a body skinned
once per camera would do it); to check on the cloud machine with `PERF_SEATS=2` before relying on it.

**3. Mesh evaluation: 5.2–5.6 ms** (inside the scene's time). The still-mesh grid (`wip/perf-viewcull` counts) would
trim 10–23 % of each camera's walk: about 0.5–1.2 ms here. Real, but a fifth of what draws and characters offer.

**4. Not costs:** the simulation (2.1–2.5 ms a tick, in its worker), HUD (0.3 ms), post-processing (0), shadows
(2.6 ms, 32–83 casters), net in (1.1 ms), shader builds in play (0–2 a recording), the collector (outside time on late
frames under 1.3 ms).

## 6. What to measure next (the owner, after body culling is out)

Each run: 60 s or more of play after a 20 s warm-up, the same map, the same player count, similar paths (both players
fighting, half the time apart), uninterrupted (no tab switches; a separate run for switching away and back).

1. St. Jasper's split, Medium, as shipped (body culling on).
2. The same with `?perfoff=bodycull`.
3. St. Jasper's split, Low.
4. St. Jasper's split, Medium, 32 players.
5. St. Jasper's split, Medium, render scale **Performance** (against run 1: if FPS barely moves, the GPU isn't the
   limit; that settles CPU against GPU without timer queries).
6. If a long freeze happens: **F12 → Performance → record** across it (or the game's Capture 10 s trace right after),
   so the 1.4 s in the browser's render step has a name.
7. **Esc → Settings → Copy performance report** once, pasted into a file: it carries the pose-check reports.
8. **Both warnings, every run** (F12 → Console, filter `pose-check` and `fell`): whether each appeared, how often,
   and when. Runs 1 and 2 against this baseline say whether body culling changes how often they happen (a culled
   body's skeleton is still prepared by the other view and the shadow pass, so it shouldn't add T-poses; fewer draws
   should make long frames rarer; the 1.4 s block isn't our script, so it may not change).

## 7. Plan, in order (each its own switch, before and after, rollback by switch or revert)

| # | Change | Expected | Risk | Files | Validation |
|---|---|---|---|---|---|
| 1 | **Recorder fixes**: stale first frame, `meshes` renamed, seat count, render size, per-camera draws, snapshot backlog per second, pose reports in the file, visibility per second; opt-in families | Correct numbers from the next recordings on | Very low (instrumentation only) | `perfProbe.ts`, `perfRecorder.ts`, `perfOverlay.ts`, `tools/perf/compare.mjs`, docs/PERF_TOOLS.md | unit tests (a recording started after a gap has no stale frame; field names unique); a cloud recording read back by compare.mjs |
| 2 | **Land body culling** (checking now) | Fewer body draws in each view (cloud: 8–12 a camera); larger with 60 players | Low (pictured at the edges, e2e flows) | done | the owner's pair (runs 1 and 2) against this baseline, and both warnings' counts with it on and off |
| 3 | **Split-aware animation level**: a body's screen share scaled by its view's share of the screen (`screenShare` × view height ÷ screen height) | Fewer bodies animated at full rate in split; hands follow. Rough: animated 17.7 → ~10 a frame, characters 12.3 → ~8 ms on Maple split | Low-medium: far bodies animate a rung slower in split (smoothed between steps, as today); nothing changes for one player | `animLod.ts` / `ragdollBudget.ts`, `view.ts` (the share's input), `?perfoff=splitanim` | unit tests on the share; cloud `PERF_SEATS=2` counts (animated, hands ms); pictures of bodies in motion near and far; the characters and split-screen e2e flows |
| 4 | **The draws, by family**, after 1 gives real-hardware families: start with whichever is largest; candidates seen on the cloud machine: effects (35 a camera: check how many are visible at all), foliage, props, city tiles (existing batching in `propBatches.ts`, instancing, levels of detail) | Each family is a few % of ~20 ms | Depends on the family; each its own switch and pictures | per family | families before and after; pictures |
| 5 | **T-pose**: once the report says which path, the fix for that path (likely: a body back from dormancy or from the pool waits for its first step hidden, as a new one does) | No T-pose; no cost | Low | `view.ts` near `awaitingPose`, `characterAnimator.ts` | a unit test of that path; the pose check's own count in a recording |
| 6 | **The 1.4 s block**, once a trace names it (unlikely to be a full collection: M01; a trace names it) | Removes the freeze and the snapshot warning with it | Unknown until named | unknown | the trace again after |

Not proposed now: the still-mesh grid (0.5–1.2 ms; reopen if mesh evaluation stays above ~4 ms after 2–4); GPU-aware
render scaling (the frame is CPU-bound; reopen if run 5 says otherwise); shadow-map work (2.6 ms); anything in the
simulation or prediction (healthy; the snapshot merge is correct). Four seats stays on the roadmap.

**Waiting on approval before any of 1–6 is built.** Item 1 is small and makes every later number trustworthy; items 3
and 5 are the ones with a clear source-level cause.
