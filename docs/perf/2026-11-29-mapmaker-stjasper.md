# MapMaker on St. Jasper's Remix: out of memory (owner, 2026-11-29)

Analysis only (a helper of lane A); no code changed. The owner added breakable walls around the campus of
`st_jasper_s_military_academy_remix` (their remix of `maps/st_johns.json`, 400 x 300 m) in MapMaker, ran a Test, and
Chrome showed "Aw, Snap! Out of memory" while a DevTools performance profile was recording (not the first time).
M1 Pro, 32 GB, Chrome 158, build 0.10.0 (c3c8d4d), High, render scale auto.

Files (the owner's Drive; copies in the lead's scratchpad `perf1129/`):

| File | What it covers |
| --- | --- |
| `tiletrigger-perf-...-20-09-28.json` | perf recorder, 20:07:05-20:09:28 UTC, 143 s, **inside one Test** (TDM, 25 players, 23 bots, local), 4,321 frames |
| `tiletrigger-...-20-07-06.trace.json` | the game's 10 s trace, 20:07:06, the first 10 s of that Test (297 frames) |
| `Trace-20261129T151634.json.gz` | DevTools trace, 566 MB unpacked. Renderer data from 20:17:51 for 65 s, **ten minutes after** the recording above, in a fresh tab |

The two game files and the DevTools trace are two different moments: a worn-down tab during a Test (heap 3 GB), then
a fresh tab that crashed four times in 50 s.

## In plain English

- **The crash is the navigation check, not the Test.** In the DevTools trace the game's tab died four times (renderer
  processes gone at 89.5 s, 103.6 s, 109.6 s and 137.8 s; the owner pressed Reload on the sad tab each time, and a
  reload reopens MapMaker on the map). Every time, the tab died **0.6 to 0.75 s after MapMaker's navigation-check
  worker (`mapchecks`, editor/mapChecks.ts `checkNavigation`) started its job**. The page's own script memory was
  only 100 to 500 MB each time, and its main thread was idle. In the three fresh tabs that worker's profile is the same
  each time: about 400 ms of loading Rapier and Recast (`toByteArray`, wasm compile) and parsing the map, and then
  the tab is gone, at the start of the navmesh build. So something in that build asks for far more memory than the
  tab has, outside the JS heap (WebAssembly memory or array buffers), and does it every time. The map can't be opened
  in MapMaker at all now: each reload crashes again 1 to 4.5 s after it loads.
- **The tab was already near its limit before that.** In the Test recording the page held **3.0 GB of script memory
  after every full collection** (3,005 / 3,038 / 3,040 MB), out of a 4,192 MB limit. That is a fresh MapMaker's
  100 to 130 MB plus about 2.9 GB kept over the session's edits and Tests. Inside the Test the heap did not grow
  (a sawtooth, about 11 MB/s of garbage, back to 3.04 GB each time), so this Test leaked nothing; what was held
  came before it.
- **That 3 GB cost about a third of every frame.** The frame was 33 ms (30 fps): 20 ms our own work, **12 ms on
  average outside our script** (14 ms in the first 105 s; the game told the owner the tab was slowing). The three
  full collections were the three worst hitches (290, 430 and 560 ms). In the last 6 s, with the outside time
  at 0.7 ms, the same Test ran 42 fps.
- **The breakable walls cost little in the Test.** At most 64 sections play, drawn as two merged mesh sets, with
  debris and ragdoll physics at 0.06 ms a frame. The walls showed up in two other places: the navigation check above,
  and one edit in MapMaker that rebuilt the whole map (2.2 s, and the heap went 117 → 495 MB).

## 1. Where the frame time goes

### In the Test (perf recorder, 143 s; ms per frame, averaged by frames)

| | all | 0-105 s | 105-137 s | last 6 s |
| --- | --- | --- | --- | --- |
| fps / frame | 30.6 / 33.1 | 29.3 / 34.8 | 32.5 / 31.3 | 42.1 / 22.7 |
| **outside our script** (`outsideMs`) | **11.8** | 14.4 | 7.4 | 0.7 |
| render: scene (of which culling) | 9.6 (3.1) | 9.6 (3.1) | 9.4 (3.0) | 9.5 (3.3) |
| render: shadows | 4.7 | 4.7 | 4.8 | 4.6 |
| render: post | 0.16 | 0.16 | 0.17 | 0.15 |
| characters (clips, hands, skinning) | 3.0 (2.1, 0.9, 0.3) | 2.7 | 3.7 | 3.4 |
| other game | 1.6 | 1.3 | 2.3 | 1.9 |
| net / effects / hud | 0.5 / 0.5 / 0.1 | | | |
| draws / shadow casters | 575 / 125 | 573 / 143 | 567 / 94 | 616 / 52 |
| sim worker tick | 2.1 ms | | | |

The game's own trace (the first 10 s) agrees: `tt:frame` 18.0 ms busy in a 33.8 ms frame interval; render 15.7 ms
(shadow + depth maps 3.9, mesh evaluation 3.3, the rest issuing about 575 draws); characters 2.9 (clips + aim 1.7,
update 0.5, hands 0.4, skinning 0.3); net in 0.5; effects 0.5; ragdolls + effects physics 0.06; hud 0.13; prop flames
0.01. So **about 15 ms of every 34 ms frame was outside the game's spans**.

Hitches: 55 over 50 ms (median 56 ms, the frame's own work 24 ms of it, outside 33 ms). Worst: 556 ms at 125.2 s
(520 ms outside, the full collection 3,566 → 3,040 MB); 431 ms at 77.4 s (189 ms busy: shadows 50 ms with **480
shadow casters** against 125 usually, characters 45, effects 32; 242 ms outside; collection 3,263 → 3,038 MB); 289 +
252 ms at 21.8 s (a 279 ms frame with every system several times its usual, a collection stopping inside the frame;
3,301 → 3,005 MB). No shaders were built during the Test.

### MapMaker at rest and editing (DevTools trace, main thread, CPU profile)

| Moment | Main thread busy | GC share of busy | Notes |
| --- | --- | --- | --- |
| MapMaker at rest, 77.2-83.4 s (tab 1) | **17.5 %** | 2 % | 58 rAF callbacks/s; painting and compositing 5.4 %, input 4 %. The 11-24 render gate holds (was 100 % at 40 fps on 11-24) |
| One edit, 83.4-89.2 s (a click) | **99 %** for 2.4 s, then 88 % | 3 % | `replaceDocument → refresh → setMap`: the whole map rebuilt, 2.2 s |
| MapMaker loading after a reload (tabs 2, 3) | 95 % / 82 % | 1-2 % | glTF loading, thin instances, shadow setup |
| A match in tab 4, 119-134 s | 68 % | 1.5 % | 75 rAF/s; render 26 %, shader compile 5 % (`createEffect`) |

The edit at 83.4 s, by function, inclusive: `setMap` 2,160 ms; `setEntities` 797 ms; Babylon
`instantiateModelsToScene` 949 ms (`clone` / `DeepCopy` 840 ms self); the weather's lights (`weatherVisuals` `light`)
515 ms, mostly `_markAllSubMeshesAsTexturesDirty` (348 ms self: each new light marks every material dirty);
`texImage2D` 374 ms; the map's boxes (`mapMeshes`) about 900 ms. Script memory 117 → 200 → 299 → 344 → 422 → 495 MB
over the next 5 s, and listeners 8,013 → 9,926.

Physics and navmesh builds don't run on the page: they are in the workers. The sim worker's navmesh build for a match
(tab 4) was about 1 s of wasm in 16 s; the check worker never got as far as building (it died).

## 2. Memory

| | Test, worn tab (perf recorder) | fresh MapMaker (DevTools) |
| --- | --- | --- |
| Script heap (used) | **3,005-3,566 MB**, floor 3.0 GB, limit 4,192 MB | 100-130 MB at rest; 495 MB 5 s after one edit; 418 MB in MapMaker after a match |
| Heap reserved | 3,310-3,664 MB | |
| Pattern | sawtooth, ~11 MB/s, full collections at 22, 78, 125 s back to 3.0 GB: **no growth inside the Test** | rising 80 MB/s after the edit, until the crash |
| DOM nodes | 23,641-23,703 (flat) | 31.5k at rest (37k with dialogs), 40.4k back in MapMaker after a match |
| Listeners | (not recorded) | 8,013 at rest; 9,926 after one edit; **20,653** 1 s after going back to MapMaker from a match (10.9k during the match) |
| Engine objects (6 scenes) | 9,336-9,761 meshes, 1,140-1,279 materials, 6,973-7,199 geometries, 896-993 textures | |
| GPU textures (estimate) | 589-622 textures, **1,159-1,276 MB**, 30 render targets | |
| Skeletons | 42-75 | |

What was growing when Chrome ran out: in the DevTools trace, not the JS heap. Each crash came with the page at
100-500 MB, the main thread idle, and the navigation-check worker 0.4 s into its job (its own JS heap 24-27 MB).
The trace has no memory dumps, so the native side (each worker's WebAssembly memory: Rapier and Recast in the
check worker and in the sim worker, and array buffers) can't be read from it. The one pattern that fits all four crashes
is a big allocation at the start of the navmesh build: the renderer's combined memory over its limit. In the worn tab, the
3 GB heap left about 1.1 GB of headroom on top of that.

The sessions before (the 3 GB floor): the 11-24 fix (the ended Test held under MapMaker) is in this build. Something
else keeps memory over a long session. Two leads from these files: (a) each edit that rebuilds the whole map
allocated about 380 MB within 5 s (glTF clones, materials, textures), and listeners rose by 1.9k; (b) after a match the
listeners went back to MapMaker at 20.7k, against 8k in a fresh MapMaker (possibly not yet collected).

## 3. The breakable walls' cost

- **Drawing**: at most `MAX_BREAK_WALLS` = 64 sections play; `game/breakWallVisuals.ts` draws the standing ones as one
  mesh set and the remains as another ("a few draws whatever their number"). The Test's 575 draws are in line with St.
  Jasper's before (`PERF_STJOHNS_*`). Each break redraws both sets in full (every section's faces), which is a mesh
  rebuild on the main thread for each break.
- **Physics**: each section's boxes are separate Rapier boxes in the scenario (`sim/scenarioDefs.ts`), and the remains are
  made at the start and disabled. The level's own boxes are merged without them (`sim/physics.ts`). That cost is tiny
  in the sim worker (tick 2.1 ms with 23 bots).
- **Debris**: `ragdolls + effects physics` 0.06 ms a frame (game trace); up to 11 awake in the worst hitch's frame.
- **Shadows**: the 77.4 s hitch had 480 shadow casters against 125 usually (shadows 50 ms that frame). That fits the
  static shadow cache being refreshed, possibly by a wall breaking. Unconfirmed: the recording doesn't log breaks.
- **Navmesh**: no rebuild during the Test (the bots' navmesh is built at load in the sim worker). In MapMaker, the
  check worker's build is where every crash happened (section 2).
- **MapMaker**: the mark overlay (`editor/breakWallMarks.ts`: one tint mesh, one line system) is cheap. The edit at
  83.4 s (most likely the breakable-wall change; the trace shows a click) rebuilt the whole map (2.2 s, +380 MB).

## 4. MapMaker-only work during the Test

- **No CPU cost seen**: the Test's game spans account for all of the frame's own work, with no editor drawing, and the
  navigation check is paused while a Test runs (`MapChecks.pause`).
- **Memory, yes**: MapMaker's scene stays alive under the Test (6 scenes; about 9.4k meshes, 7k geometries, 1.2 GB
  of GPU textures counted), and so do its 23.6k DOM nodes. The 3 GB heap the Test carries, and the 12 ms a
  frame outside our script, are the session's.
- **After the Test**: back in MapMaker the checks start again (`resume`). On this map that start is what crashes.

## 5. Fixes, ranked by gain

1. **Make the navigation check unable to crash the tab, then find what it allocates (M; the crash).**
   `editor/mapChecks.ts` (`checkNavigation`, `resume`; the kept `navWorker`), `editor/mapTestWorkerCore.ts` (the `nav`
   job), shared `nav/index.ts` `NavWorld.build` / `nav/solo.ts` `generateSolo`, `sim/mapNav.ts`.
   - (a) A crash-loop guard (S): mark "navigation check running" in sessionStorage before posting the job and clear it
     when it answers. At MapMaker start, if the mark is still there, skip the automatic check and say so, with a
     button to run it.
   - (b) Measure the build in the worker: its WebAssembly memory size before and after each step, the navmesh input's
     bounds, triangle count and the Recast grid size. Do it on the owner's remix (ask for an export of the map) or
     on st_johns with 64 walls marked around the campus.
   - (c) Fix what it shows. Candidates: an input box far outside the map (a wall section without boxes gets bounds at
     y = -10,000 in `sim/breakWalls.ts`; check that nothing like it reaches the navmesh, the parkour blockers or the
     bot-spot pass); the single-tile build of a 400 x 300 m map at 0.2 m cells with its intermediates kept for
     `prebuilt`; the kept worker's WebAssembly memory never shrinking (end the worker after a big build).
   - Gain: MapMaker opens and edits this map again. Done when every crash in the trace is explained.
2. **Find and free the 2.9 GB a long MapMaker session keeps (L; a third of the Test's frame, and the headroom).**
   `tools/perf/memory-probe.mjs` and `tools/perf/heap-retainers.mjs` on st_johns with breakable walls: rounds of the
   wall edit, a Test, and Back. Count what each round keeps (engine objects per scene, detached nodes, listeners,
   documents in the undo history and what the per-document caches keyed on them hold: `cachedWallSections`,
   `cachedWindowPanes`, the expansion). Gain: outside time 12 → ~1 ms a frame (this Test went 29 → 42 fps when it
   dropped), no 0.3-0.6 s collection hitches, and the tab clear of its limit. Add a budget to the probe's
   `PROBE_CHECK` in an e2e flow (QUEUE's item).
3. **Don't rebuild the whole map for a breakable-wall (or other tile-setting) edit (M).** `editor/editorApp.ts`
   (`replaceDocument` / `refresh`), the editor view's `setMap` / `setEntities`, `mapMeshes.ts`, `game/weatherVisuals.ts`
   (the lights made again; each marks every material dirty). Rebuild only the touched pieces' boxes; keep entity
   models, lights and materials. Gain: 2.2 s → well under 0.1 s for that edit, and about 380 MB less garbage each time.
4. **Draw a break without redrawing every wall (S).** `game/breakWallVisuals.ts` `redraw`: move the broken section's
   faces from one set to the other, or one mesh per section in the same material with instancing. Also check that a
   break refreshes only its own part of the static shadow cache (`game/shadowCache.ts`), against the 480-caster
   frame. Gain: a smaller hitch on each break (up to about 50 ms of shadows in the worst case seen).
5. **Listeners and DOM left after a match (S-M).** 20.7k listeners in MapMaker 1 s after a match, against 8k fresh;
   +1.9k for one edit. Check with `memory-probe.mjs`'s listener count after a collection. If they stay, remove the
   match HUD's and the inspector's listeners on exit/rebuild (`game/session.ts` `exit`, `editor/inspector.ts`). Gain:
   part of 2, and less garbage in MapMaker.

Not urgent: MapMaker at rest is 17.5 % of the main thread (the 11-24 gate works). The Test's own frame on High (scene
9.6, shadows 4.7, characters 3.0 ms) is as before for this map.

## Method

The DevTools trace was read line by line (Python, streaming). Tools used: process and thread names, `UpdateCounters`
(heap, nodes, listeners), the browser's `RenderFrameHostImpl::ResetChildren` (a renderer gone) and
`NavigateToExistingPendingEntry` (Reload), `TracingSessionIdForWorker` (which worker script, when), and the CPU
profile samples (`ProfileChunk`) per thread for self and inclusive time by function. The perf recording was read from
`perSecond`, `hitches` and `memory`.
