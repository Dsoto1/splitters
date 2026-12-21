# Safari levers (2026-12-20, lane B perf)

For the owner's question (20 Dec, ~02:40 UTC): why can't the game be tuned for Safari specifically? It can: the game
can choose different defaults and limits when it runs in Safari, and every lever below can be switched on for Safari
alone. What we don't know yet is **which** lever pays, because the one capture we have (19 Dec, St. Jasper's, 63
bots, High, docs/perf/2026-12-19-safari-capture.md) says where our own JavaScript spends its time but not what Safari
does with each draw. The next capture is built to answer that, and `tools/perf/safari-capture.mjs` turns it into a
ranking the same day.

## What the 19 Dec capture says (re-read with the new tool)

`node tools/perf/safari-capture.mjs --recording perf-recording.json --trace trace.json` (files on
`proto/safari-capture-20261219`):

- 16.4 FPS, a frame of 61.1 ms: **44.2 ms in our code**, 11.2 ms outside it (a per-second mean; the hitch list gave
  ~15).
- Our 44.2 ms: the main pass 23.0 (culling 6.9 of it), shadows and depth 6.6, characters 6.2, effects 2.8, the
  game 2.4, network 1.6, the rest under 1 ms each.
- 526 draws a frame, 459 meshes, 75 shadow casters. Governor at its maximum all the time. Textures ~1.2 GB by the
  recorder's estimate. 1870×1073 at scale 0.8, 4× MSAA.
- The main pass is the largest item, and it is **submitting draws**, not shading pixels: the GPU's own time isn't in
  these numbers (Safari has no GPU timer). 23 ms for ~413 main-pass draws is about 55 µs of main thread a draw,
  which points at the cost of each WebGL call in Safari (it runs WebGL over Metal) rather than at the pixels. That is a
  hypothesis until the control below; no matched Chromium number on the same Mac exists yet.
- **The 55 µs a draw is a hypothesis until the Chrome-on-the-same-Mac run** (the control below): every gain in the
  table that depends on a per-draw cost waits on it.

## The control that decides most of this

**The same scene in Chrome on the same Mac**, same settings, same recording steps. Same GPU, same map, same bots:
the difference is the browser.

- If Chrome's main pass is much lower (say under 10 ms), Safari's cost is per draw. The levers that pay are fewer
  draws and WebGPU.
- If Chrome is as slow, the cost is the Mac's GPU or our scene. Then scale, MSAA and Medium pay.

This is one more recording for the owner (about 5 minutes) and it settles which half of the list below to do first.

## The Chrome-on-the-same-Mac comparison: what the owner runs, and what each result means

**What it settles.** Whether Safari's main pass is slow because each WebGL draw costs Safari more (per-draw overhead:
fewer draws and WebGPU pay) or because of the Mac's GPU or our own work (Medium, render scale and MSAA pay, or our CPU
code). On 19 Dec the main pass took 23.0 ms of which culling 6.9 ms, so **draw submission about 16.1 ms for ~413
main-pass draws, about 39 µs a draw** (the 55 µs above counts culling in). That figure is what the two browsers compare.

**What the owner runs** (about 15 minutes, one sitting, the same build in both: the menu's version and
`/build.json`'s sha the same):
1. The Mac plugged in, other programs closed, the same browser window size in both (on 19 Dec 1496 × 859).
2. In each browser: Options → Graphics **High**, Render scale **Standard (1 pixel per point)**, Frame cap **none**
   (Auto can resolve differently per browser; Standard renders the same pixels in both).
3. Custom match: **St. Jasper's, Team Deathmatch, 63 bots** (as on 19 Dec).
4. In play, at the spawn: Esc → Settings → Advanced: performance → **Start recording**; stand still facing the same
   way (the first view after spawning) for **60 s**; **Stop and save**. Take no fight, open no overlay.
5. Order: **Safari, then Chrome, then Safari again** (the second Safari run shows if the Mac warmed up between runs).
6. Send the three recordings and one line: anything that froze.

**What we read** (`tools/perf/safari-capture.mjs --recording <file>` on each; the recordings carry the render size, so
equal pixels are checked):

| Result | What it means | Levers that pay |
|---|---|---|
| Chrome's draw submission (main pass less culling) per draw **at most half** Safari's, and Chrome's frame **at least 1.4× faster** with culling and characters about equal | Safari's per-call WebGL cost: the 39 µs is Safari's, not the Mac's | 1 (fewer draws) and 6 (WebGPU). Medium/scale/MSAA help little |
| Per-draw time and frame time **within 20%** of each other | Not Safari-specific: our CPU work on this Mac, or the GPU. Next: Chrome's GPU timer (the recording's `gpuTimer`, if Chrome offers it on this Mac) and the outside-our-code time | If GPU-bound: 3 and 4 (scale, MSAA, Medium). If CPU: our renderer's own cost (culling 6.9 ms, characters 6.2 ms) before per-draw work |
| Chrome much faster overall but per-draw time **similar** | The difference is elsewhere: JavaScript speed (culling, characters) or time outside our code (Safari's compositor) | Read the phase split side by side; the Timelines export decides |
| The two Safari runs differ by more than 15% | Heat or background work moved the numbers | Repeat the set before reading it |

**Limits.** One Mac. Chrome's WebGL also runs on Metal (through ANGLE), so it is a control for Safari's own layer, not
for Metal itself. Without a GPU timer in either browser the GPU share is inferred from what moves, not measured.

## The levers

| Lever | Expected gain on Safari | Evidence so far | Cost | Who decides |
|---|---|---|---|---|
| **1. Fewer draws** (merge or instance the kinds that dominate) | Up to most of the main pass's 23 ms if the cost is per draw; ~0 if it's the GPU. Each 100 draws ≈ 4–5 ms of the 23 ms at today's per-draw cost (23 ms / ~500 draws) | Headless (settled run, St. Jasper's): main pass 413 draws: other 78, trees 73 (thin instances), level 72, grass 51 (thin), bodies 44, glass 27, pickups 22, props 14, vehicles 8. Hiding any kind changed headless FPS within noise, so headless can't rank them; Safari's draws by program can (Graphics recording, below) | Per kind, S–M: level and props merge (static, MapMaker data unchanged); bodies already culled per camera; trees and grass already thin-instanced (fewer batches is the lever there) | Lane B (perf), once ranked. No owner decision unless a look changes |
| **2. Shaders warmed before play** | Removes the hitches when a program is built mid-match (a stall each; its size on Safari is unmeasured) | R03: 0 programs built in the fight on Chromium (warmvariants, warmvariants2). `wip/perf-shader-names` (Ready to land) makes the recorder name every program built in play, so the next Safari capture lists any Safari-only one | Done for what Chromium shows; each Safari-only program found is a small fix | Lane B. Nothing to decide |
| **3. The governor steps render scale and MSAA on Safari** | GPU-bound only: 4× MSAA off and scale 0.8 → 0.67 roughly halve the pixels and samples. **Nothing** if the 23 ms is draw submission (CPU) | The governor's knobs today are small and invisible (far animation, far shadow casters, minor effects); it sat at its maximum all capture, so they're exhausted. No GPU timing on Safari | S: the governor already has the levels; adding scale and MSAA steps is a small change. The visible cost: a softer picture when it steps | **Owner** (open decision: a visible quality change). Numbers needed: the Medium capture at fixed scale, then scale alone (checklist below). If FPS rises with scale or MSAA off, it's GPU time and this lever pays |
| **4. Medium as Safari's default** | Medium predicted ~19–20 FPS from High's 16.4 (fewer shadow cascades and passes, docs/perf/2026-12-19-safari-capture.md, follow-up 2); 22+ would mean GPU work matters, under 18 a higher per-draw cost | Headless pass and draw counts, High against Medium | XS: a default by browser; players can still choose High | **Owner** (a product default). The Medium capture decides |
| **5. Compressed textures** (KTX-P1) | Memory (~1.2 GB estimated today), first-use uploads, bandwidth. **Not** the 23 ms main pass | Lane A's pilot (docs/perf/2026-12-20-ktx2-pilot.md on notes-lead); the weapons session's feasibility (docs/perf/2026-12-20-ktx2-feasibility.md): three small lane B loader changes first | M across lanes; already planned | Lane A (pipeline), lane B (loader); GPT sequencing |
| **6. WebGPU** | Potentially the largest if the cost is per draw: WebGPU's draws are much cheaper to submit than WebGL's, and Safari 26 ships it | The engine already has a WebGPU path, opt-in with `?renderer=webgpu` (packages/client/src/engine.ts). It's off by default because some materials draw flat white and some effects land in the wrong place (seen on macOS Chrome); e2e `webgpu` covers the white-silhouette case | Making it the default is major architecture (**owner's decision**). A spike is small: see below | **Owner** |

### WebGPU: what a feasibility spike would be (no work started)

1. The owner opens the same match in Safari with `?renderer=webgpu` and records it as in the checklist. One recording,
   no code. It says whether Safari's WebGPU runs our scene at all, and its frame time against WebGL's.
2. If it runs and is faster: list what draws wrong (pictures from the same spots), using the known issues as a start
   (flat white materials, misplaced effects).
3. Then the decision: fix those and make WebGPU Safari's default (owner), or keep WebGL2.

The headless runs can't help here: SwiftShader's WebGPU says nothing about Metal's costs.

## What the next capture needs (added to the owner's checklist)

Each item is one recording with the recorder on (Shift+F9 or the Options toggle), same spot, same 60 s. Then
`tools/perf/safari-capture.mjs` reads them:

1. **Safari, High, as on 19 Dec** (baseline, with `wip/perf-shader-names` on main: the programs built in play named).
2. **Safari Timelines export** of the same scene (Web Inspector → Timelines → record ~10 s → Export). It gives
   Safari's own work in a frame (script, garbage collection, style and layout, paint and composite), which is the
   11–15 ms "outside our code" today.
3. **Safari Graphics recording** of one frame (Web Inspector → Graphics → the game's canvas → Record, 1 frame →
   Export). Every WebGL call of the frame: draws by program (material) and pass. **The programs' names:** the
   recording names a program only if its compile calls are in it, and ours compile at the loading screen; so this
   capture is named when the page is opened with `?glnames=1` (below); without it, read by program identity.
4. **Chrome on the same Mac, High** (the control above; exact steps in "The Chrome-on-the-same-Mac comparison").
5. **Safari, Medium** at the same scale; then **Safari, High at scale 0.6** (lever 3's numbers).
6. **Safari, `?renderer=webgpu`** (lever 6's spike).

## Naming programs in a Graphics recording (`?glnames=1`, lead's go 20 Dec 02:54 UTC; `wip/perf-glnames`)

A small client diagnostic: with `?glnames=1`, at the start of each frame, game/glNames.ts calls
`gl.getUniformLocation(program, "__tt:|<shaders>|<define names>")` for every compiled program (a lookup that
returns null; the recording keeps the call with its program and our string). The reader already understands it and
names every draw (the kind from the shader's name and defines). One call in engine.ts, a unit test that shows nothing
is installed without the flag. Without it, the Graphics recording still ranks programs by draws and vertices, unnamed.

Checked live (Sand Gate, headless, a build of `wip/perf-glnames`): 202–227 compiled programs, one marker each a frame
with the flag (1,010–1,135 in 5 frames), none without it. Classified by the reader's rules: level, props and other 73
(`pbr` 38, `default` 35), instanced 39 (`pbr` 28, `default` 11), effects 70 (the `gv_…` packs, `ttFlash`, `patchFire`),
shadows and depth 9, characters (skinned `pbr`) 5, sky 2, lines 2, post 1, glass 1. **Limit:** plants, the level and
props share the plain `pbr` and `default` programs, so a Graphics recording ranks those three together by program; the
draws' vertex and instance counts (in the reader's table) are what tell a thin-instanced tree batch from a wall.

## Limits

- **The F3 overlay's first frame** (the weapons session, docs/perf/2026-12-20-arsenal-long-frame.md on
  `wip/perf-arsenal-long-frame`): the first frame after the overlay opens can record the page's age as its length.
  The 19 Dec capture doesn't contain one: its worst frame is 301 ms (`frameMax` per second at most 301), its first
  hitch 60 ms at 0.12 s, and the recording was started from the recorder, not the overlay. A capture taken with the
  overlay opened during it should drop a first hitch of minutes until `wip/fix-perf-probe-first-frame` lands.

- One Safari capture so far (one map, one machine). The per-draw explanation is a hypothesis until the Chrome control.
- The two Safari export formats are read from WebKit's Web Inspector shapes and tested on synthetic files
  (`--self-test`); the first real export may need a field name fixed (a field read wrongly shows as zeros, not as a
  wrong ranking).
- Gains are estimates from frame shares, not measurements; each lever is measured on Safari before it ships.
