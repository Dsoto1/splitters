# R03 / R04: Safari frame pacing on St. Jasper's, triage (2026-12-18)

GPT MASTER.md, "Safari on Mac". The owner's recordings on 17 Dec, St. Jasper's Team Deathmatch, one player, one
view, High, WebGL2, Auto scale, 4× MSAA:

| Browser | Build | Bots | Render size · cap | Mean FPS | Frames over 50 ms | Worst |
|---|---|---:|---|---:|---:|---:|
| Safari 26.6.2 | 27758a5 | 23 | 1870 × 1073 · 60 | 20.3 | 215 / 836 (25.7%) | 308 ms |
| Chrome 159 | 080e228 | 63 | 2250 × 1260 · uncapped | 41.1 | 7 / 1,683 (0.42%) | 110 ms |

Investigation only: no budget or setting changed. Kept apart from SAF01 (`2026-12-18-saf01-smoke.md`).

## What this environment can and can't say

There is no Safari and no GPU here: Chromium on SwiftShader takes about 1.7 s a frame on this scene, so frame times,
pacing and stalls can't be measured. Counts can be: draws, passes, materials, GC. Every frame time below is the
owner's; every count is from main eb463fce9 in Chromium. Safari's counts are the same scene's.

## What one view draws (main eb463fce9, High)

**In a fight** (`client-perf`, `PERF_SEATS=1 PERF_BOTS=24 PERF_PLACE=fight`, 45 s): 522 draws a frame. Of these,
302 are the main pass, 208 the view's own targets (the sun's cascades and the depth pass), 9 the shared targets and 12
post-processing. 1.3 M triangles in the main pass and 1.3 M more in its targets. 23 bodies drawn. GC: minor
collections 4 ms a second (longest 29 ms here), one full collection (39 ms), about 6.7 MB a second freed.

**From four still viewpoints** (`PERF_STILL=1 PERF_BREAKDOWN=1`): 433–537 draws (mean 486), **about 720 materials**,
2.2 M triangles.

| Pass | Draws |
|---|---|
| Main view | 318–408 |
| Sun's cascades (CSM) | 28–92 (92 at eye height in the middle) |
| Depth renderer | 32–46 |
| Water mirror | 43 when the pond is in view |
| Sun shafts | 35 when the sun is in view |

The main pass's largest groups: glass panes about 22, OSM paths 14–18, meadow flower patches 26–36, trees 7–17 a
kind.

## Suspects, most likely first

1. **Shaders compiled mid-match (the 100–300 ms stalls).** About 720 materials, and effects, weapons and characters
   whose shader variants are first needed in a fight. Chrome compiles off the main thread
   (`KHR_parallel_shader_compile`) and hides most of it; where Safari can't, each new variant blocks a frame for tens
   to hundreds of ms. The recorder already counts this: `shadersNew` per second. A stall in the same second as
   `shadersNew > 0` points here.
   Measured in Chromium (docs/perf/2026-12-18-r03-shaders-after-gate.md): once the warm-up has finished, about 10–15
   programs are still first built in a match's first fights (bullet holes, flashes, splats, smoke, pickups, streaks),
   and 5 at once when the sun shafts first draw; the warm-up builds a different variant of most of them.
2. **Draw-call cost through Safari's WebGL (the steady 20 FPS).** About 520 draws, with High's extra passes (depth
   renderer, sun shafts, water mirror, cascades), cost more per draw through Safari's WebGL-on-Metal than in Chrome.
   This is the most likely cause of the low mean, not of the worst stalls. The test: Medium (fewer passes) raises
   Safari's mean FPS much more than Chrome's.
3. **Pixel cost: 4× MSAA on float targets at 1870 × 1073.** Render scale Performance (0.75) is the test. If FPS rises
   a lot, the cost is per pixel. If it barely moves, it is per draw or the CPU.
4. **Garbage collection.** About 6.7 MB a second goes. JavaScriptCore's pauses differ from V8's. A stall with a GC in
   the trace and no shader build in that second points here.

The two recordings can't be compared directly: the builds, the bots (23 against 63), the caps and the pixel sizes all
differ. MASTER.md says so too.

## What the owner needs to capture on the Mac (all on one build)

1. **The same match in both browsers.** Fresh tabs, the same build, St. Jasper's TDM with 23 bots, High, Auto, the
   same window size (or render scale), the cap at 60 in both. The overlay (F3) → copy report in each after 60 s.
   That gives p50/p95/p99 and hitches over 50 ms, and per second: `shadersNew`, GC, scene, shadow and depth time, and
   the gap between frames.
2. **A trace that spans a hitch.** Safari → Develop → Show Web Inspector → Timelines. Turn on JavaScript & Events,
   Rendering Frames and CPU, record about 20 s of fighting, and keep it only if the overlay shows a frame over
   200 ms inside it. Export it (the timeline's export button). In the same 20 s, the game's own "Capture 10 s trace"
   adds our `tt:` spans.
3. **The two switches,** 60 s each, a report after each: graphics **Medium**, then High with render scale
   **Performance**.

How to read the three results:
- Stalls that fall in seconds with new shaders → suspect 1. The fix then is to build more shaders at the loading gate
  (`charWarmup.ts` and the effects' warm-up), not a budget.
- Medium much better in Safari than in Chrome → suspect 2.
- Performance much better → suspect 3.
- None of these → the trace decides.

## Next check

- Needs the owner's Safari reports and trace; nothing here can stand in for them.
- If the 17 Dec Safari report file still exists, its per-second `shadersNew` and GC around the 308 ms frame would
  settle suspect 1 now.
