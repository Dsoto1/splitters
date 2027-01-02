# Performance tools

Before starting a performance investigation, read docs/perf/TRIED.md: ideas already measured and turned down, with
the evidence and what would reopen them.

Three levels on a player's machine (the overlay, a match recording, a trace) and live figures on the
dedicated host. They measure where each frame's (and each tick's) time goes on real hardware: CI renders
on the CPU and can't see it. Nothing is uploaded anywhere: recordings and traces are files the browser
downloads, and you send them on by hand.

## Recording a match on your host (what to send)

1. Start the host as usual (98 bots, the map you want). On the /host page the status shows the tick
   split (see "On the host" below).
2. Join from Chrome. Play until the slow part (a big fight, the busy area).
3. **Esc → Settings → Record performance → Start recording.** Close the menu and play the whole match
   (or the stretch that's slow). Recording costs a few timer reads per frame.
4. **Esc → Settings → Stop and save** (leaving the match saves it too). Chrome downloads
   `tiletrigger-perf-<map>-<time>.json` (a few hundred KB for a ten-minute match).
5. Optional, at the worst moment: **Capture 10 s trace** (same menu). It downloads
   `tiletrigger-<map>-<time>.trace.json`.
6. From the host computer, `logs/perf-spikes.log` (next to `host.log`, in the Host Service's logs folder:
   the console prints where at start).

Send: the recording(s), the trace if you made one, `perf-spikes.log`, and a line saying the settings
(graphics, render scale) and anything you saw (e.g. "stutter at the boathouse").

To compare two runs (before/after a change, or medium against low):

```
node tools/perf/compare.mjs before.json after.json
node tools/perf/compare.mjs one.json            # a summary of one
```

It prints each system's average and p95 a frame, frame times, draws, shadow casters, characters animated
and skinned a frame, ragdolls, lasting effects, shaders built mid-match, the server's tick (when the match
ran on a server), the hitches (count, per minute, over 100 / 250 ms), the worst ones with what was in view,
and the places (10 m cells) where hitches cluster.

## Reading the overlay (F3)

```
fps        58  (frame 17.2 ms, slowest 5% 24.1 ms, worst 61 ms)
hitches    2 over 50 ms in the last minute
frame split sim on a worker · net 1.0 · game 7.7 · render 32.1 ms
render     scene 22.0 (culling 3.1) · shadows 7.5 · post 1.4 ms
systems    characters 6.2 (clips 2.9, of which hands 0.6, skinning 0.8) · effects 0.6 · ragdolls 0.1 · flames 0.1 · hud 0.4 · other game 2.9 ms
drawn      647 draws · 1,900 meshes · 184 shadow casters
           39 characters (14 animated, 18 skinned a frame) · 3 effects · 2 lasting · 0 ragdolls awake
```

Averages over the last 5 seconds, ms per frame, all on the page's main thread:

- **frame split**: `sim` (the match, on a worker for offline play; a friend's game runs on its host),
  `net` (handling snapshots and events), `game` (the frame's own JS), `render` (Babylon's `scene.render()`).
- **render** splits `scene.render()`:
  - `scene`: the main pass, meaning the active-mesh evaluation (`culling`: frustum checks, LOD choice,
    world matrices) plus issuing the draws. It grows with draw calls and meshes, not with pixels.
  - `shadows`: the shadow map, plus the mist's depth map on misty maps. It grows with shadow casters.
  - `post`: post-processing (high graphics: bloom, SSAO).
  - The characters' clips and skinning run inside `render` but are counted under `characters`.
- **systems** splits `game` (and takes the character parts out of `render`):
  - `characters`: placing every character, the state machines and animation LOD, plus `clips` (Babylon
    evaluating the animation clips, then the aim and grip after them; `hands`, part of it, the guns placed and
    the hands fitted on them, your own first-person hands too) and `skinning` (bone matrices). A recording calls
    it `charHands`, a trace `tt:characters (hands on guns)`.
  - `effects`: one-shot and lasting pack effects, hit sparks, blood, remote muzzle flashes.
  - `ragdolls`: the effects physics step (ragdolls, debris, falling bodies) and posing ragdolls.
  - `flames`: picking which prop flames draw.
  - `hud`: scoreboard, minimap, markers, this overlay, the pause menu.
  - `other game`: the rest of the frame's JS (prediction, interpolation, camera, view model, sounds).
- **counts** (timing-free, so they compare across machines): characters animated a frame (animation LOD
  skips far ones on most frames), skeletons skinned a frame, ragdolls awake, lasting effects drawn,
  draws, meshes and shadow casters.

What to look for: if `render` is large but `shadows` and `post` are small, the cost is per draw on the CPU
(fewer draws or characters helps, fewer pixels doesn't). If `characters` is large, compare "animated" with
"characters": every in-view character animating every frame means the LOD isn't reaching them.

**Copy performance report** (same menu) gives the last minute as text, now with the same split (avg,
slowest 5 %, worst per system) and the counts.

A `context` line (fix batch of 2026-11-27, `game/contextLosses.ts`) says whether the page's WebGL context was lost
(a GPU reset, or out of video memory), each time with its UTC time, how long until it came back and how long until
every character was drawn again:

```
context   WebGL context lost 1 time: at 18:02:11 UTC, back after 1.5 s, characters drawn again after 3.2 s
```

After a restore Babylon rebuilds every buffer, shader and texture, but the KTX2 maps are transcoded again from their
files first, and a mesh whose maps aren't in isn't drawn at all: characters vanished until then. Their capsules
stand in now (`GameView.contextRestored`, `bodyDrawable`), as while their files first load. Two things of ours that
Babylon can't rebuild are made again there: the level's bullet holes (a partial thin-instance update leaves Babylon
only that part, or nothing, to rebuild from: `ImpactVisuals.restored`) and the static shadow cache's own depth copy
(`ShadowCache.restored`). The arsenal e2e flow loses and restores the context and reads the line.

Two more lines (fix 3a and 3d of `docs/PERF_MAPMAKER_TRACE_2026-11-15.md`, the worn-down tab):

```
tab        outside our script 0.4 ms a frame (late frames)
memory     script 642 MB · 3,730 meshes, 891 materials, 2,835 geometries, 433 textures (792 MB, 7 targets) in 6 scenes · 28.3k DOM nodes · 3 workers
```

- **tab**: the time between frames less our own frame callback, counted only on a frame later than the
  screen's refresh and our own work explain (`game/tabToll.ts`). A fresh tab reads about 0 to 1 ms; the
  owner's worn-down tab read 11 to 12.5 ms. Over 8 ms for 30 s in a row, in a tab that earlier ran clean,
  the match says once that the tab is slowing and a reload helps (a plain message line, nothing flashes;
  never in a browser test's match). A reload in MapMaker or its Test reopens MapMaker on the map.
- **memory** (`memoryReadout.ts`, read once a second while shown): Chrome's script memory
  (`performance.memory`; other browsers have none), the engine's live meshes, materials, geometries and
  textures summed over its scenes (the menu, MapMaker, the match, the portraits and thumbnails), the
  textures on the graphics card with their size (estimated: four bytes a texel, a third more for mips) and
  render targets, the page's elements and our workers. A snapshot is also taken at every MapMaker Test start
  and every Back to MapMaker (`window.__memory.snapshots`). MapMaker's status bar shows it with `?memory=1`
  or `localStorage['tiletrigger.memoryReadout'] = '1'`.
- **The repeat probe**: `node tools/perf/memory-probe.mjs` (after `pnpm build`) opens a big map in MapMaker,
  runs rounds of a small edit, a Test with bots and Back to MapMaker, then plain matches from the menu, and
  after each collects garbage and prints what the page holds, including objects still in the heap that were
  disposed (a disposed scene there is a leak). Its options are at the top of the file. For the leak question of
  2026-11-24 (docs/PERF_EDITOR_IDLE_2026-11-24.md) it also reads every `PROBE_SAMPLE_S` seconds inside a Test,
  counts elements not in the page, Web Audio nodes and Babylon observers in the heap, and with
  `PROBE_CHECK=<MB>,<nodes>,<listeners>` fails when rounds 2 to the last grow more than that. `PROBE_EDIT=piece` or
  `walls` makes each round's edit a set piece moved or its walls made breakable (instead of a prop moved), and
  `PROBE_SCENES=1` prints what each of the engine's scenes holds.
- **MapMaker at rest**: `node tools/perf/editor-idle.mjs [map]` opens a map in MapMaker and reports the main thread's
  share, frames drawn and display refreshes a second at rest, and the time a frame takes, frozen or not; with
  `IDLE_SHOTS=<dir>` it takes pictures after common actions (select, drag, place, paint, plan view), each beside the
  same view drawn afresh, and prints how much differs (anything but a toast is something left stale).
  `IDLE_QUERY=&perfoff=editoridle` measures the old every-frame drawing.
- **MapMaker's edits, build against build**: `node tools/perf/mapmaker-compare.mjs main=<url> mine=<url>` (each a built
  client being served) times what CI's MapMaker gate times (the redraw after an edit) on St. Jasper's, the builds in turn on
  one machine, pass after pass: breakable walls on a set piece, a set piece moved, an opening cut with the Build tool, and
  the Structure Designer's Save undone and done again with ten linked copies and with one. `THROTTLE=2.5` slows the page's
  script to about CI's runners, `PROFILE=<prefix>` keeps a CPU profile of each edit, `SHOTS=<prefix>` a picture after each
  kind, and `CHANGED=1` says how much of the map each edit really changed. It prints each build's median and spread. Its
  options are at the top of the file; its first use: docs/perf/2026-12-22-mapmaker-save.md.
- **A match's heap and garbage**: `node tools/perf/match-profile.mjs` (after `pnpm build`) plays an offline bot match
  (default Flavius Rule, 64 bots, Medium) and reports, in one page:
  - what the live heap holds by the code that allocated it;
  - an animation census: character evaluations a second at 39 and 60 fps, with and without the crowd rule
    (`tools/perf/anim-census.mjs`);
  - the frame split;
  - a CPU profile with the garbage collector's share;
  - an allocation profile: MB a second and the top allocators;
  - the heap after a full collection, with the CPU-side geometry the engine keeps.

  `PROF_QUERY=perfoff=…` measures against old code. `PROF_DIST=dist-prof` serves an unminified build
  (`vite build --minify false --outDir dist-prof`), so its profiles name functions. Its first use, and its options:
  `docs/PERF_FLAVIUS_MEMORY_2026-11-16.md`.

## The recording file

`format: "tiletrigger-perf-recording"`, version 1:

- `machine`, `settings`, `match`: browser, cores, GPU, graphics / render scale / frame cap (and from 2026-12-15
  `perfOff`, the savings the page's `?perfoff=` turned off: a with-and-without pair says which is which; from 2026-12-28 `overlay` and
  `overlayAtEnd`, whether the F3 display was up at the start and at the end: it adds to `hud`, so leave it off), map, mode,
  players and whether it was a server.
- `perSecond`: one row a second, fields named in `secondFields`: frames, frame avg / p95 / max, each
  system's average and slowest frame (`characters`, `charAnim`, `charSkin`, `effects`, `ragdolls`,
  `flames`, `hud`, `net`, `game`, `renderScene`, `renderCull`, `renderShadow`, `renderPost`), draws,
  meshes, shadow casters, characters drawn, effects drawn, the counts (`animated`, `skinned`, `ragdolls`,
  `lasting`, `effects`, `built`: characters let through to be built), shaders built that second, the
  server's tick average and max (-1 when not on a server); from 2026-11-15 also `outsideMs` (the tab line
  above) and the memory readout's figures (`heapMB`, `heapTotalMB`, `scenes`, `meshes`, `materials`,
  `geometries`, `textures`, `gpuTextures`, `gpuTextureMB`, `renderTargets`, `skeletons`, `domNodes`,
  `workers`; -1 where the browser has none). `memory` holds the heap limit, the Test start and Back to
  MapMaker snapshots made during the recording, and whether the match said the tab was slowing.
  From 2026-12-15 (docs/perf/2026-12-15-real-hardware.md, section 4; appended, earlier fields keep their places):
  the memory readout's `meshes` is named **`meshesAlive`** (every mesh in the scene; the row's own `meshes` is the
  meshes drawn, by the last camera: before this date both were `meshes`); each camera's own draws and active meshes
  (`drawsCam1`–`drawsCam4`, `meshesCam1`–`meshesCam4`; -1: no such camera; the first camera's draws include the
  shadow maps); `seats`; the snapshot backlog that second over the whole page (`snapMerged`, `snapMost` the most in
  one delivery, `snapLate` deliveries over a second behind: the "fell behind" warning's, `snapMergeMs`);
  `pendingMax` (the most unacknowledged inputs of any seat); the browser's long tasks and long frames' blocking
  time (`longTaskMs`, `blockingMs`); the tab (`hiddenMs`, `visChanges`, `focusChanges`); `poseReports` written.
- From 2026-12-15 also `match.seats`; `view`: the canvas's drawing size and the engine's scaling at the start and the
  end (`renderSize`, `scaling`, `…AtEnd`: render scale `auto` changes them) and whether the browser offers GPU timer
  queries (`gpuTimer`); `sound`: how late the browser says it plays (`base` ms
  inside it, `output` ms to the speaker or headphones, null where it doesn't say), at the start and the end, and
  `perSecond` [output ms, ms the sound's clock fell behind the page's, sounds playing]: a large output is the phone's, a
  growing second number a mix that can't keep up; `poseReports`: the pose check's reports written while recording (poseCheck.ts), each with
  why, for how long, and the body's state.
- From late 2026-12-15 (T01b, T04, N11; docs/perf/2026-12-15-gpt-m1-review.md), appended to each second's row:
  `humans` and `bots` (the match's own count from the host's stats, not avatars + 1: the header's `players` missed
  both ways), `frameFrom` (the recording's frame number at the second's start), and the match worker's messages
  handled that second (`msgs`, `msgAgeAvg`, `msgAgeMax`: ms from the worker posting to the page handling it, and the
  oldest's `msgAgeMaxKind` 0 snapshot / 1 the other seats' / 2 other, `msgAgeMaxTick`, `msgAgeMaxSeat`). In the
  header: `match.roster`, `match.rosterAtEnd`, `match.teamSizes`, and `view.samples` (High's multisampling chosen and
  held). Each hitch has its `frame` number and `at` (its start on the page's clock: performance.timeOrigin + at finds
  it in a Chrome trace of the same window); each long frame in it has its own `at` (one long frame seen by two hitches
  is one event), `styleStart`, its scripts by `invokers` type, `forcedMs` and `pauseMs`.
- From 2026-12-27 (GPU-TIMES, `gpuTimes.ts`), appended: **the graphics chip's time**, where the browser offers timer
  queries (`view.gpuTimer`), and `match.weaponSet` with `invertersArmed` and `invertersInView` (Gravity Inverters lying armed,
  and in the camera's view; walls not asked). See the next section.
- **Frame times before 2026-12-15:** a recording's first frame could be measured from the last frame of the previous
  time the probe was on (the gap between two recordings: 99 s, 139 s in the owner's M1 Pro files). compare.mjs leaves
  a first second over 10 s out of the averages and hitches; the histograms still hold that one frame.
- `histograms`: per system, frames per bucket (`buckets`, ms edges), for whole-match p95s.
- `hitches`: every frame over 50 ms (up to 2,000): when, how long, how much of it the frame's own work
  covered (`busy`) and how much happened outside it (`outside`: building a character, a garbage collection,
  the browser), the split, the player's position and map, what was in view (characters, effects, lasting
  effects, ragdolls, draws, meshes, shadow casters), shaders built that second, the quality settings, and the
  server's latest tick figures (with its split) when there is a server. Its `main` record lists the browser's long
  tasks and long animation frames over it; a long frame's **`renderStart`** is how many ms into that frame its
  rendering began (the time before it was tasks: scripts, a collection, a message's deserializing), not the render's
  length; recordings before 2026-12-15 called it `render`.

## The graphics chip's time

The page's clock sees how long the game takes to hand a picture over, not how long the chip draws it. While recording, and only
then, every other picture is timed whole on the chip and each one between times one part, in turn (timer queries can't nest). Answers
are picked up in later pictures when they are there; nothing waits for them. In the file:

- each second: `gpuPictures` (how many were timed whole), `gpuMs` and `gpuMax` (their average and longest), then the parts, each an average
  over the pictures it was timed in: `gpuShadowsMs`, `gpuDepthMs` (the second depth picture), `gpuTargetsMs` (sun shafts' mask, sky and other
  helper pictures), `gpuMainMs` (the main picture), `gpuAoMs`, `gpuBloomMs`, `gpuAirMs` (fog and shafts), `gpuHazeMs`, `gpuLookMs`
  (the final look). A part not drawn in its turn counts as 0; -1: not timed that second.
- `gpuRested` 1: one second in five nothing is timed. `frameAvg` in those beside the others shows what the timing itself costs.
- `gpu.pictures`: each picture timed whole: `at` (its start on the page's clock), `dt` (until the next one), `work` (the game's own work),
  `gpu` (the chip's time). **The wait is `dt - work`.** The chip's time about as long as the picture: the chip is the limit. Well below it:
  the chip stood idle for part of the picture, and the wait is the browser's.
- `gpu.disjoint`: readings dropped because the browser said the timing was disturbed. `gpu` null: no timer in this browser.

**The parts are no shares of the whole, and no order of cost.** A chip that draws in tiles (every Mac with an M chip, phones) works on several
passes at once, and a part's clock runs on while others draw and while it waits: on the owner's M1 Pro the parts came to 108 ms in a picture of
32, ambient occlusion alone read longer than the whole picture in 34 of 73 seconds. Trust `gpuMs`; for what a pass costs use the
comparison below. `gpuMs` too runs from the picture's first pass to its last, so it may hold waiting for the page's next draw call.
`compare.mjs` prints all of it.

## Comparing High's passes

**Esc → Settings → Advanced: performance → Compare graphics passes**, on High, one player. Close the menu and stand still for a minute and a half,
best where a fight is in view. Then `tiletrigger-passes-<map>-<time>.json` is downloaded; opening the menu or leaving the match ends it early (the
file then says so).

One part at a time is left out for 1.25 s: ambient occlusion's passes, bloom, fog and sun shafts, drawing the shadow maps, the combat
effects, and all of them together. Each such turn stands between two ordinary ones and is held against the two, so what the fight does
meanwhile cancels; six rounds, each in another order, say how far the answers scatter. Every picture is timed whole. The first 0.35 s of a turn isn't
counted. With Reduce flashing on (the default) a turn lasts 1.7 s and there are four rounds.

`node tools/perf/compare.mjs <file>` prints for each part how much shorter a picture is without it, by the chip, by the game's own work and in its
length, each with ± (the standard error), and says where that can't be told apart from nothing (95 of 100, for as many turns as there were). Not in it: the final look (without
it the picture jumps in brightness), 4× multisampling (changing it builds the passes anew), and heat haze (there only while something burns).
Ambient occlusion's saving leaves out what it has the scene do besides (three pictures at once): that stays on.

## Owner hardware checks

Checks only real screens can make (a headless browser can't: its emulated pixel-ratio change fires no event).

### The render scale through a pixel-ratio change (GPT audit DS01)

The game draws at the render-scale setting on the screen's pixel ratio (displayScale.ts), and keeps doing so when the
window moves to another screen or the browser zooms. Before the fix (2026-12-17), Babylon's own adaptation stacked on
ours: after a move the game drew at a size nobody asked for. Run this after the fix lands; on an older build the same
steps show the bug.

The overlay (F3) shows it on its `pixels` line, `drawn W×H at R× (screen S×, window W×H)`: the pixels drawn, the
drawn ratio, the screen's ratio and the window (the copied report has the same line). Without the overlay, the
browser console (F12 → Console) during a match gives the same:

```
const e=__cs.view.scene.getEngine(); [devicePixelRatio, +(1/e.getHardwareScalingLevel()).toFixed(3), e.getRenderWidth()+'x'+e.getRenderHeight(), innerWidth+'x'+innerHeight]
```

It prints the screen's ratio, the drawn ratio, the drawn size and the window's size.

1. Two screens, one 1× (an ordinary 1080p monitor) and one 2× (a Retina or HiDPI laptop panel); Chrome; a
   **one-player** match (split screen's floor cap can rightly hold a slow machine at 0.75 or below); the window not
   fullscreen. Options → Display → render scale **Auto**.
2. On the 2× screen, read the line (F3). Drag the window wholly onto the 1× screen, wait 2 s, read it again; drag it
   back, wait 2 s, read it again.
3. The same with **Performance**, then **Standard**. (Ctrl + / Ctrl − zoom changes the ratio too, without a move.)

Right (the drawn ratio; the drawn size is the window's times it, to a pixel):

| Setting | On 2× | On 1× | Back on 2× |
|---|---|---|---|
| Auto | 1.25 | 1 | 1.25 |
| Performance | 0.75 | 0.75 | 0.75 |
| Standard | 1 | 1 | 1 |
| Native | 2 | 1 | 2 |

It depends only on the setting and the screen it is on now. Wrong: after 1× → 2×, Performance 1.5, Standard 2,
Auto 2.5 (4–6× the pixels: the frame rate drops); after 2× → 1×, about half (Auto 0.625, Standard 0.5: blurry); or a
"back on 2×" reading that differs from the first.

## Level 3: a trace

**Capture 10 s trace** turns every span of the split into a `performance.measure` for 10 s and then
downloads the spans as a Chrome trace-event file.

- **With Chrome DevTools**: F12 → Performance → record (the round button), press Capture 10 s trace in
  the game, play, stop the recording after 10 s. Our spans are on the **Timings** track, all named `tt:`:
  `tt:frame` (a whole frame), `tt:render`, `tt:render: shadow + depth maps`, `tt:render: post-processing`,
  `tt:render: mesh evaluation`, `tt:characters (update)`, `tt:characters (clips + aim)`,
  `tt:characters (skinning)`, `tt:effects`, `tt:ragdolls + effects physics`, `tt:prop flames`, `tt:hud`,
  `tt:net in`. Under each, the Main track shows Babylon's own functions. A long `tt:frame` with little
  inside it means the time went elsewhere (garbage collection, a character being built after the frame,
  the GPU process): look at the Main track around it.
- **Without DevTools**: open the downloaded `.trace.json` in https://ui.perfetto.dev (Open trace file) or
  `chrome://tracing` (Load). It holds the same spans as a flame chart: frames with their systems nested.
  Babylon's own functions aren't in it (that needs the DevTools recording).

## On the host

The dedicated server keeps a per-tick breakdown on by default (`tickSplit`: a few hundred timer reads a
tick, against a 16.7 ms tick):

- **Sections** (ms a tick, averaged over the last second): `bots` (all bot AI) with `botThink`,
  `botPerceive`, `botPath`, `botAim`, `botDecide`, `nav`; the sim's `players`, `mounts`, `projectiles`,
  `scenario`; `snapshot` (building and sending snapshots); and lower-level ones (`move`, `los`, `commit`).
- **Snapshot bytes per client**: average and largest this second.
- **Spikes**: each tick over budget (1000 / 60 ms) is a line in `logs/perf-spikes.log` (JSON: the tick's
  time, its sections, bot AI and snapshot time, bots alive, humans, events, call counts such as how many bots
  thought), at most 5 a second, rolling at 2 MB (`perf-spikes.1.log` keeps the one before).
- **Where you see it**: the /host page's status (the tick split, snapshot size, ticks over budget), the
  launcher's Tick tile (hover for the split), every player's `stats` message (the overlay's server figures
  and a recording's hitch snapshots), and `HOST_STATS=1` prints the full line every second.

## Checks that use the counts

`pnpm perf:budget` (tools/perf/perf96.mjs) prints, per scenario, the split and counts above, skeletons
posed and characters animated a frame (counted from Babylon's own state, so they compare against builds
without these tools), characters in view by distance band, active meshes by kind, and the shader programs
built after the loading gate.

`pnpm perf:stjaspers` is the same tool on St. Jasper's at High with 64 players: a frame averages at most 650
draw calls, both with players spread over the map and in one square (586 and 589 when the gate was set,
2026-12-11; Medium draws 322). On the owner's Mac a draw costs about 0.023 ms of the frame
(docs/core-feel/2026-12-11-review.md), so the count is what holds the frame rate. CI runs it with the other
perf checks; lower the number as draws come out.

## Split screen: each view's own draws and triangles

`PERF_SEATS=2 node tools/perf/client-perf.mjs <map>` prints, after `per camera:`, an `accounting:` line
(`tools/perf/cameraAccount.mjs`, GPT audit T03) that owns every draw and index of a frame once: each view's **main**
pass (draws, triangles), its **own targets** (the shadow map drawn in its turn), its **post** quads, the **shared
targets** drawn before any view, and **unassigned** draws (outside all of these: before the cameras, between them,
after them). The cloud layer's shade picture (a procedural texture, one quad every other frame below High) is the
0.5 unassigned draws a frame before the cameras; `PERF_UNASSIGNED=1` prints the stack of any unassigned draw. Its `legacy` figure is the old reading, `getActiveIndices()` at the camera's end: a whole-frame running
count, so the second view's includes the first's and the shadow map's. Don't add the legacy figures per seat (the
split baseline's triangle columns are legacy). `PERF_CAMERA_ORDER=reverse` draws the views the other way round: a view's
main numbers shouldn't move with the order (the shadow map moves with the first view).

## A map's render counts, repeatably (still cameras)

`tools/perf/client-perf.mjs` plays a map offline in headless Chromium and prints a table row for it. It has two ways
of measuring:

- **Live (the default):** a bot match (`PERF_BOTS`, `PERF_MODE`, `PERF_SECONDS`), sampled from wherever the player
  happens to be while the view turns. It gives a frame rate and shows a busy match's order of magnitude, but its
  counts swing by half from run to run on an unchanged map (docs/map-briefs/urban/PERF_BASELINE.md has two such runs),
  so it cannot show what a change to a map cost.
- **Still (`PERF_STILL=1`):** fixed cameras and nobody else in the map. Use this to compare a map before and after a
  change, or one map against another.

```
pnpm build
PERF_STILL=1 node tools/perf/client-perf.mjs riot_junction neon_spire          # medium graphics
PERF_STILL=1 PERF_GRAPHICS=low node tools/perf/client-perf.mjs riot_junction
PERF_STILL=1 PERF_SHOTS=/tmp/views node tools/perf/client-perf.mjs ironworks   # also a picture of each view
```

What still mode does, per map:

1. Starts the deterministic match (`?test=1`: seed 1, the map's own mode) on the page's own thread and takes every
   other player out before each frame, so no bot, body or gunfire is drawn. The local player stays where it spawned
   (its body is not drawn in first person; its weapon is, the same one every run).
2. Holds the game's own camera at four viewpoints in turn. They come from the map file alone, so there is no per-map
   table and a new map needs nothing: **overview SW** and **overview NE** look at the middle of the play area (the
   map's boundary, else what its tiles and spawns cover) from a tenth of the way in from two opposite corners, a
   quarter of the diagonal up (12 to 60 m above the highest spawn); **eye, middle spawn** stands at the spawn nearest
   the middle, at eye height (1.7 m), looking at the spawn farthest from it; **eye, far spawn** stands at that farthest
   spawn looking at the middle. The camera is placed through the game's own `setCamera`, so plants, the environment
   renderer, shadows and prop flames follow it as they do in play.
3. Effects are left out (`PERF_STILL_FX=1` keeps them): a fire prop's flame sprites and particle bursts animate, so
   their draws never stop changing. At each view it first gives the models and textures the view asks for up to 20 s
   to arrive (a prop's full detail comes in after its stand-in), then waits until the counts have stopped changing: the middle
   reading of the last `PERF_STILL_FRAMES` frames (default 8) agrees within 1% with that of the frames before them,
   on every count. It gives up after `PERF_STILL_WAIT` seconds (default 90) and says so in the row's last column.
4. Prints one row a view (the middle reading of those frames; the range too when the frames differed) and the
   map's mean: draw calls, meshes drawn / all meshes, triangles drawn, shadow casters, materials.

Two options for finding where a view's draws come from:

- `PERF_BREAKDOWN=1` prints, under each row, the view's draws by pass (`main`, the shadow map (`sun_CSMShadowMap` on
  High), the sun's shafts `volumetricLightScatteringMap`, the water's reflection `waterMirror`, the scene's
  `DepthRenderer`) and, in each pass, by the mesh that drew them (names with digits stripped, biggest first;
  `PERF_BREAKDOWN_TOP`, default 40). A mesh's draws are counted through `Mesh._processRendering`, which every pass uses.
- `PERF_STILL_EXTRA` adds views of your own for one map (JSON): `[{"name": "eye, sun", "spawn": 2645, "look": [58, 40, -44]}]`
  stands at entity 2645 (a spawn) at eye height and looks along `look`; `"eye": [x, y, z]` and `"target": [x, y, z]`
  (or `"toSpawn"`) work too. Their rows count in the map's mean.
- With `PERF_BREAKDOWN=1` a `casters:` line also lists what the Shadow casters column counted, by mesh name. That column
  is the length of the shadow map's list of casters this frame, not the shadow pass's draws: it counts each GPU instance
  of a prop on its own (one draw for all of them), leaves out static casters the static shadow cache holds, and
  includes disabled templates near the camera (the environment's `env_tpl_*` and the effects' `gvBase_*`, never drawn:
  the ~400-caster readings of views near a map's middle). For the shadow pass's real cost, see the next item.
- `PERF_SPLIT=1` prints under each row the page's own time a frame at the view (render, and in it the shadow pass,
  the mesh evaluation and post-processing; the game frame's JS), the shadow pass's draws a frame (all cascades: the
  real count; the most in one frame, a static-cache redraw, in brackets) and the casters column, over 40 frames.
  `PERF_WALK=<metres>` then walks the camera that far ahead at 0.1 m a frame and prints the same over the walk: a
  still view never moves a cascade, so it hides the static shadow cache's redraws (docs/PERF_SHADOW_CASTERS_2026-11-17.md).
  On SwiftShader the milliseconds are for comparing two runs on the same machine, not real hardware. The same line ends
  with three per-frame chores' own time (the shadow list, the cascades' casters' box, the light container's readiness and
  how often it was asked: docs/PERF_DRAWS_2026-11-23.md).
- `tools/perf/perf96.mjs` takes `PERF_QUERY` (e.g. `perfoff=doorinst`), `PERF_SIZE` (480x270 draws more frames on
  SwiftShader), `PERF_MIN_FRAMES`, `CHROMIUM` and `PERF_BREAKDOWN=1`: a crowd scenario's draws a frame by pass, by kind
  (characters, held guns, props, the level, effects, the first-person view) and by mesh.

```
PERF_STILL=1 PERF_GRAPHICS=high PERF_BREAKDOWN=1 node tools/perf/client-perf.mjs st_johns
```

What it does not give: a frame rate (nothing is timed; the software renderer's is meaningless anyway), the cost of
players, effects and gunfire (use the live mode or `pnpm perf:budget` for those), memory, or load time.

How repeatable it is, and what still varies: the urban baseline (docs/map-briefs/urban/PERF_BASELINE.md, "Still-camera
baseline") ran four maps twice at medium and low. Draw calls agreed within about 3% on every row (1% on each map's mean),
meshes drawn and triangles within 1%; at low graphics almost every count repeated exactly. Shadow casters are a rough
count (the shadow cache draws its static casters only on some frames). `PERF_DEBUG=1` prints each view's camera, and
names the meshes that came and went under a row whose frames differed.
