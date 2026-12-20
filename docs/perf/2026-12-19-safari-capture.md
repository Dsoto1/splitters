# St. Jasper's in Safari: the owner's capture, and what each answer would point to (2026-12-19)

Lane B's perf session, asked by lane B's lead. One page: what the owner does on the Mac, what to send, and then, for
each loading stage the capture could blame, the candidate fixes and how each would be proved first. Nothing below is
built. It replaces the capture steps in 2026-12-19-time-to-body.md (b), which predate the recorder fields.

**When:** once `wip/perf-body-readiness` is on main (the lead says which version). Before that a recording has no
capsule fields.

## The owner's capture of 19 Dec: what it says (analysis, nothing built)

**The capture.** Safari 26.6.2 on an Apple GPU (8 cores, screen 1496 × 859 at 2×), build 0.11.0 (main 7c51627).
St. Jasper's local TDM, 1 human and 63 bots, High, render scale Auto, **no frame cap**, WebGL2. Render size
1870 × 1073, 4× MSAA. 67.4 s, 1,102 frames, plus a 10 s trace of the game's own spans. Files: side branch
`proto/safari-capture-20261219` 8d6bb83d1 (data only, never merges).

This build is main without `wip/perf-body-readiness`, so it has **no capsule fields**: time to visible body can't be
read from it.

Read with `python3` over the recording (per-second rows, 927 hitch frames with their split, histograms) and the
trace. Every number below is the owner's, except where it says headless.

### (1) Where the 60 ms goes

**16.3 FPS** (1,102 frames in 67.4 s). Every frame took over 40 ms:

| Frame time | 40–50 ms | 50–75 | 75–100 | 100–150 | 150–250 | 250–500 |
|---|---:|---:|---:|---:|---:|---:|
| Frames | 175 | 829 | 70 | 17 | 9 | 2 |

927 frames (84 %) are over the 50 ms line. So this is a **sustained** cost, not stalls. Pacing by 10 s: 14.7, 17.2,
16.3, 18.5, 17.3, 13.0, 13.2 FPS.

The per-frame split, means over the 927 recorded frames (median frame 59 ms). In the recorder's split, `renderScene`
excludes animation, skinning, shadows and post, and includes culling; `characters` includes animation and skinning:

| Part | ms | What it is |
|---|---:|---|
| Main pass: submitting draws | ~16.8 | renderScene 23.8 less culling |
| Culling: active-mesh evaluation | 7.0 | world matrices and LOD for ~3,770 live meshes, to draw ~466 |
| Shadow maps and other targets | 6.9 | cascades, the depth pass, mirror |
| Characters | 6.5 | update 2.3, clips 3.8 (of which hands on guns 2.0), skinning 0.4 |
| Effects | 3.0 | |
| Game frame's own JS | 2.5 | prediction, interpolation, camera |
| Net in | 1.6 | |
| Ragdolls, HUD, post | 0.9, 0.5, 0.3 | |
| **Busy (our code), median** | **43** | |
| **Outside our spans, median** | **15** | p10 12, p90 22 |

- **The simulation isn't here.** It runs in a worker (server tick 3.2 ms, AI 1.3 ms).
- **The main thread is busy for 43 of 59 ms, every frame.** The biggest single block is the main pass's draw
  submission, then culling and shadows.
- **Draw counts barely move the frame.** Draws per frame are 345–643 (median 530). Split into thirds by draws, the
  frames run 63, 60 and 68 ms. Correlation with frame time is weak (r 0.12 for draws, 0.37 for effects). Every
  frame pays a large fixed cost per mesh and per draw.

**Against the owner's 18 Dec capture (38bd4bf: 15.9 FPS, 87.4 % over 50 ms, worst 239 ms, cap 60):** essentially
unchanged.
- 16.3 FPS, 84.1 % over 50 ms, worst 301 ms, now uncapped.
- Warm-up stage one and two, warm rows and body culling's follow-ups target stalls and first draws, not this
  sustained cost, so no change in the mean is what they predict.
- The 18 Dec file isn't in the repo (only its summary in GPT's MASTER table), so its split can't be compared part by
  part. **Asked of the lead:** that file, if the owner still has it.

**Against headless (Chromium, software rendering):** the counts agree. Chromium's fight measured 522 draws (main
eb463fce9); here the median is 530. The times don't carry over.

**Owner's Chrome on the same Mac (17 Dec, 63 bots):** 41.1 FPS at 2250 × 1260. The same scene's frame took about
2.5× longer in Safari.
- Our JS, Babylon's per-mesh work and WebGL calls through WebKit's ANGLE-on-Metal are all CPU-side, and they are
  where this capture's time goes.
- **Not yet shown:** the same build, cap and size in both browsers in one sitting (the capture steps above ask for
  it).

**Stalls on top (29 frames ≥ 100 ms):**
- **New shader programs in play:** 16 programs in 7 seconds (2, 1, 2, 1, 2, 7, 1), lining up with 120–175 ms frames.
  At 46.6–47.8 s, 7 programs came with frames whose shadow time was 67 and 87 ms. The recorder counts programs but
  doesn't name them. The warm-up still misses some of what St. Jasper's draws with 63 bots (warmvariants2 uses 6).
- **Main-pass spikes without a new program:** five frames of 84–105 ms with none. A browser that finishes a
  pipeline on first draw rather than at link time would look like this. That is a hypothesis; the Timelines trace
  would show it.
- **Outside spikes:** frames of 120–300 ms with normal busy time (49–52 ms) and 88–252 ms outside our spans. That is
  the browser's own work, a garbage collection or a GPU wait. This capture can't tell which (see (4)).
- **One effects spike:** 139 ms at 51.7 s, 31 effects in view.

### (2) Why the governor stays at level 1

**Level 1 is the governor's maximum, not a stuck low level** (frameGovernor.ts: the target steps up by 0.25 to at most
1).
- At 16 FPS every frame is late against its 16.7 ms budget (no cap means a 60 FPS target), so it went to its deepest
  cut within the first windows and stayed there.
- Its knobs are deliberately small and invisible: far characters animated a rung slower, fewer far shadow casters,
  fewer minor effects, far splats and debris (docs/perf/2026-12-07-big-battles.md).
- It doesn't touch render size, MSAA, passes or the level's draws, which is where this frame's time is. At its
  maximum it has nothing left to give here.
- GPT's GV01/GV02 (cap-skip intervals, pause ageing) don't apply: no cap, no hidden time, no pause in this capture.
- A governor that drops render scale or MSAA on sustained overload would be a visible quality change. **That is a
  product decision for the owner**, not a tuning fix (below, fix 4).

### (3) 1.1–1.3 GB of GPU textures

**What the number is:** the recorder's own estimate (memoryReadout.ts). It assumes 4 bytes per texel, 1 for a
GPU-compressed format, 8 or 16 for half and full floats, and a third more for mips. It **leaves out MSAA buffers**
(renderbuffers, not textures). At 1870 × 1073 with 4× samples that is roughly another 100 MB. Real use is somewhat
higher than the reading.

**Headless split** (main 7c51627's code, St. Jasper's, 63 bots, High, 640 × 368, 45 s after play;
`2026-12-19-safari-capture/texmem-640.json`, probe `texmem.mjs.txt`): **451 MB in about 420 textures.** Safari's 775
textures hold 1,190 MB.

| Group | MB headless | Notes |
|---|---:|---|
| Embedded textures in gun models (GLB) | 119 | **2048² uncompressed with mips, 21 MB each** (combat knife, Glock "high" models) |
| Render targets | 117 | sun cascades 96 MB (2048² × 3 layers, half float); the rest screen-sized, ×8.5 at Safari's size (~175 MB) |
| Embedded textures in props (GLB) | 56 | weapons cache 2048² uncompressed, 21 MB |
| A 2048² made in the page | 48 | (source 12, 16 B/texel) |
| Characters (KTX2) | 40 | 28 of 64 compressed |
| Made in the page (raw: level arrays and the rest) | 28.5 | |
| Sky, VFX, surfaces | ~16 | |

- **Not abnormal for what's loaded, but larger than it needs to be.** The art budget (2026-12-18-art-budget.md, B1/B2)
  covers the level's own arrays: 23–52 MiB a map. Those are a small part.
- **The bulk is models' embedded textures loaded uncompressed (2048² RGBA, 21 MB each), screen-sized float render
  targets, and characters.**
- **Why Safari holds about twice the headless total:**
  - screen-sized targets at 1870 × 1073: about 150 MB more;
  - about 350 more textures: more looks and guns met over a minute of play.
- **Which models' textures Safari held can't be listed from the recording.** It stores a total only.
- **Not shown to cost frame time here.** Memory isn't time, unless the GPU starts paging. The recording shows no step
  in frame time as memory rose 1,117 → 1,298 MB.

### (4) The "outside" 15 ms: GPU-bound or compositor?

**This capture can't say, and it doesn't look GPU-bound.**
- "Outside" is the interval minus our measured spans. Safari supports neither the Long Tasks nor the Long Animation
  Frames API, so the recorder can't tell main-thread work (GC, the browser's own tasks) from waiting.
- **Against GPU-bound:**
  - outside doesn't follow the draws (r −0.04), the casters (0.03) or the meshes (−0.13);
  - it holds at 12–22 ms whatever the frame drew;
  - a GPU slower than our 43 ms of CPU work would show outside time growing with what's drawn;
  - the trace gives the same picture (frame 40 ms, gap 17 ms, start to start 58 ms).
- **Fits a fixed per-frame cost:** WebKit's own frame (presenting the canvas, the MSAA resolve's submit, compositing,
  timers and worker messages arriving between frames).
- **The spikes (88–252 ms outside with ordinary busy time)** look like garbage collections or a GPU or compositor wait.
- **The test that decides it:**
  - one Timelines recording in Web Inspector (JavaScript & Events, Rendering Frames, CPU) over 20 s;
  - render scale Performance and Medium, each for 60 s (the capture steps' switches).
  - If outside shrinks with pixels, it is the GPU or the resolve. If it stays at ~15 ms, it is WebKit's per-frame
    cost.

### (5) Candidate fixes, ranked by what they'd buy (none built; each proved first)

1. **Fewer draws and meshes evaluated per frame (main pass ~17 ms, culling 7 ms).** St. Jasper's draws ~530 a frame
   and evaluates ~3,770 live meshes. The candidates: merge or instance what repeats (glass panes ~22, paths 14–18,
   flower patches 26–36, trees 7–17 a kind, from 2026-12-18-r03-r04-safari-pacing.md), and keep static meshes out of
   the per-frame evaluation (frozen world matrices, `meshsel`).
   - *Proof first:* headless counts per group on the owner's view positions (the recording's `pos`). Then a Safari run
     with `?perfoff=` of the existing savings to price one draw in Safari.
   - *Expected:* the largest saving, on every browser.
2. **Shadows (6.9 ms) and the other targets.** Cascades re-rendered each frame with 70–230 casters.
   - *Proof first:* Medium in Safari (fewer passes) against High, 60 s each; then High with shadows' far cascade
     cached.
3. **Shaders still built in play (16 programs, the 120–175 ms frames).** The warm-up misses some of a 63-bot match.
   - *Proof first:* name them. A recorder field listing each new program's material and shader (perf tooling, small),
     or warmvariants2 with 63 bots locally.
   - *Fix:* add them to the warm-up, test first, as stages one and two.
4. **A sustained-overload step the governor can't take (render scale, MSAA 4× → 2×).** At 16 FPS the deepest cut
   is on and changes nothing visible.
   - *Proof first:* the owner's render scale Performance run and an MSAA-off run.
   - *Decision:* a visible change, so **the owner's call**. Lane B's lead brings it with the numbers.
5. **Characters (6.5 ms, of which hands on guns 2.0).** Hands fitted on bodies too far to see the grip, and far
   bodies' clips.
   - *Proof first:* the split by distance band in a headless 63-bot run; GPT's HU06 numbers are lane A's
     interpolation work, not this.
6. **Uncompressed model textures (≥ 21 MB each for 2048² gun and prop maps).** Memory, upload time at first use, and
   bandwidth; not frame time here.
   - *Proof first:* list every embedded texture's size and format (the probe above).
   - *Owner of the fix:* the content pipeline (KTX2 for embedded maps, as characters already have), not lane B's
     rendering.
7. **The outside time (15 ms).** Can't be ranked until (4)'s test says whether it is pixels or WebKit's per-frame
   cost.

**Not a fix:** tuning the governor's thresholds, the upload spreader or the gate cap on this capture. The first is at
its maximum; the other two are about time to body, which this build can't measure.

### Follow-up 1: are static meshes the culling cost? No (candidate 1's proof)

Probe `2026-12-19-safari-capture/static-meshes.mjs.txt`: St. Jasper's, 63 bots, High, one view, headless on main's
code. Results: `static-grid.json`, `static-upper.json`. Babylon's active-mesh evaluation (`_evaluateActiveMeshes`,
the recorder's "culling") is timed in alternating blocks of frames. Its times are CPU-side JavaScript, so they compare
across runs; Safari's are about 1.3× these (7.0 against 5.3 ms).

**What gets evaluated:**
- 2,810 meshes exist; 1,562 are switched on.
- The game's own selection (meshSelection.ts) hands Babylon **582 candidates**: 387 static (frozen matrix, no
  skeleton) and 195 moving (63 skinned, 81 always-selected, held guns, effects).
- 453 are drawn, 306 of them static.
- Safari's "~3,770 live meshes" counts every scene's meshes, not what is evaluated.

**What it costs** (medians, ms a frame):

| Candidates evaluated | ms |
|---|---:|
| All 582 (as now) | 5.3 |
| Without the 387 static ones (an upper bound for any static-mesh scheme) | 4.4 |
| Without the 195 moving ones | 2.1 |
| A 16 m grid that skips static meshes outside the view (73 skipped) | 5.5 (no gain) |

- A moving candidate costs about **16 µs**, a static one about **2 µs**.
- Freezing, gridding or merging the static meshes could save at most 17 % of the evaluation: about 1.2 ms of Safari's
  7. The 13 Dec plan A counted the same (`2026-12-13-split-baseline.md`, section 6: shelved).
- **The evaluation's cost is the moving meshes:** bodies' parts, held guns, effects. Their world matrices are
  recomputed through each hierarchy every frame.
- So candidate 1 splits in two:
  - **Draw submission (~17 ms):** fewer draws (merging and instancing), unchanged as a candidate.
  - **Evaluation (7 ms):** fewer or cheaper moving candidates. Bodies out of view already skip their skinned meshes
    (body culling); their guns and attachments don't. That is the next thing to measure, not a static-mesh grid.
- No game file was changed, so no proto branch was needed.

### Follow-up 2: what Medium should do in Safari (a prediction for the owner's Medium run)

`client-perf` with `PERF_STILL=1 PERF_BREAKDOWN=1 PERF_SPLIT=1` on St. Jasper's, the four fixed views, 640 × 368,
headless (`2026-12-19-safari-capture/still-{medium,high}.txt`). Means of the four views:

| | High | Medium |
|---|---:|---:|
| Draws a frame | 484 | 369 (−24 %) |
| Passes | main ~375, depth renderer ~37, sun cascades ~50 (28–90), water mirror 43 (one view), sun shafts 1–35 | main ~341, one shadow map ~16 |
| Render, CPU (ms) | 18.4 | 13.4 (−27 %) |
| of which shadows and other targets | 4.0 | 1.7 |
| post-processing | 0.3 | 0 |
| Triangles (M) | 2.13 | 1.45 |

Medium also drops 4× MSAA, ambient occlusion, bloom and the water's scene depth. Those are GPU work, so these CPU
numbers don't show them.

**Prediction for the owner's Safari run** (same map, 63 bots, the same window):
- Scaling Safari's High split by these ratios: shadows and targets 6.9 → ~2.9 ms, main pass 23.8 → ~19.8 ms, post
  0.3 → 0. That is about **8 ms less CPU a frame** (busy 43 → ~35 ms).
- Characters, effects and the game's JS are unchanged. The still views have no bots; with 63 bots the cascades draw
  more characters (Safari: 70–230 casters), so the shadow saving may be larger.
- **If the outside time stays ~15 ms:** about 51 ms a frame, **~19–20 FPS**.
- **If Medium gives clearly more (22+ FPS):** the outside time was pixel or GPU work (MSAA, AO, bloom), which answers
  (4).
- **If it gives less than ~18:** the CPU cost per draw in Safari is higher than this scaling assumes.
- One caveat: the frame isn't fully CPU-bound in Safari. The scaling assumes Safari's per-pass costs keep headless's
  proportions.

### Which headless numbers had the warm-up unfinished (checked after the fact)

The loading gate's warm-up plays every effect the map can use, out of sight. Those plays end the moment the warm-up
finishes (GodotVfx.warm with `draw` returns the end that GameView.prewarm calls). Headless at about 1 FPS, the warm-up
can take minutes, so a probe that reads before it finishes counts the warm-up's effects as if they were the match's.
Each probe here logs `warm-up not finished` when its wait for `view.prewarmed` gave up. The saved copies now refuse to
report in that case. By run:

| Run | Warm-up | Its numbers |
|---|---|---|
| Texture memory (`texmem-640.json`) | finished | stand as an order of magnitude; **the map wasn't checked at the read** (see below) |
| Static meshes, grid and upper bound (`static-grid.json`, `static-upper.json`) | finished | the conclusion stands (the settled run below also shows no kind worth more than noise); **the map wasn't checked at the read** |
| Medium against High (`client-perf` still views) | effects left out by the tool | **stand** |
| Draws by kind (`draws-live.txt`: 227 effect draws of 511) | finished at the wait | **unproven**: 30 s passed after the wait and the map wasn't checked, so a new match's warm-up may have been in it (see below) |
| Hide a kind, render time (`draws-upper.json`: effects −12.8 ms) | **not finished** | **withdrawn** (includes the warm-up's effects) |
| One frame's effect meshes and materials (263 meshes, 251 materials) | **not finished** | **withdrawn** (every effect type once: says nothing about duplicates in a fight) |
| Time to visible body (2026-12-19-time-to-body.md) | not finished (stated there) | the body counts and the mechanism stand; its times were already marked invalid for Safari, and the warm-up's effects slowed those frames too |

So effects may be a real share of St. Jasper's draws in a busy fight (227 of 511 headless; Safari's capture had about
12 effects in view, which at 2–8 draws each is 25–90). What batching would save is open until a settled run measures
duplicates and timing. **The effects batching prototype is dropped** unless that run shows a real share of
duplicates. The settled run (no time limit on the warm-up; it refuses to report otherwise) is below once it's in.

### The settled run (the one to go by)

Probe `2026-12-19-safari-capture/settled.mjs.txt`, results `settled.json`.

**Two more traps found on the way:**
- Without `?test=1`, a match ends and the next map loads: a run was on Saltmarsh Harbor by the time its warm-up
  finished. The earlier runs didn't check the map when they read, so they may have read a later map.
- At about 1 FPS the warm-up can outlast a match.

**How this run avoids them:**
- St. Jasper's with `?test=1` (a match replays its own map) and `&sim=main`, with the match's time and score limits
  lifted through the sim.
- `&govern=1`: Safari's governor was at 1 the whole capture.
- 63 bots, High, 640 × 368.
- It waits for the warm-up without a limit, reads only while the same match is playing on St. Jasper's, and refuses
  to report otherwise.

**Draws a frame:** 501 (Safari's capture: about 530). Main pass 413, depth renderer 36, sun cascades 25, sun shafts'
map 26, 1 other.

| Main-pass kind | Draws | How drawn |
|---|---:|---|
| Other (rocks, small pieces) | 78 | mostly plain |
| Trees and shrubs | 73 | thin instances, one draw per patch |
| Level | 72 | mostly plain (merged pieces) |
| Grass and flowers | 51 | thin instances |
| Bodies (skinned) | 44 | plain |
| Glass | 27 | mostly thin instances |
| Pickups | 22 | thin instances |
| Props | 14 | thin instances and instances |
| Post, sprites | 13 | |
| Sky, water, terrain | 9 | |
| Vehicles | 8 | plain |
| Effects | **0**: no fight in this run (test mode's bots didn't fight here) | |

**Render time with one kind hidden** (headless ms a frame, 4 alternating rounds):

| Hidden | ms |
|---|---:|
| Nothing | 18.4 |
| Grass and flowers | 17.9 |
| Trees and shrubs | 18.7 |
| Vehicles | 20.0 |
| Effects (none present) | 21.1 |

All within about 2 ms of each other: noise.

**Conclusion, as the lead set it:**
- **No kind is worth more than a couple of ms here, so this line of work stops.** Where Safari's ~17 ms of draw
  submission goes waits for the owner's Timelines recording.
- **Effects in a real fight remain unmeasured headless** (this run had none). Safari's capture had about 12 in view,
  at 2–8 draws each.
- No merge or instancing of any one kind is proposed.

### Follow-up 3: St. Jasper's draws by kind (candidate 1, draw submission)

**Withdrawn from this section: the render-time-with-effects-hidden figure (−12.8 ms, −28 %) and the batching plan built on it.** That run read before the warm-up had finished (table above). The draw counts below stand.

Probes `2026-12-19-safari-capture/draws.mjs.txt` (each draw put down to its pass and the mesh drawing it, as
`client-perf`'s breakdown does) and `draws-upper.mjs.txt` (render time with one kind hidden, alternating blocks).
St. Jasper's, 63 bots fighting, High, one view, headless, 30 s into play. Results: `draws-live.txt`,
`draws-upper.json`.

**A frame's 628 draws:** main pass 511, sun cascades 87, sun shafts' map 30. The main pass by kind:

| Kind | Draws | Meshes | Materials | How they're drawn |
|---|---:|---:|---:|---|
| **Effects** (godotVfx glows, rings, impacts, sparks; splats, holes) | **227** | 361 | 345 | thin instances, one mesh and draw per emitter per live effect |
| Other: vehicle wheels (16), rocks, small pieces | 73 | 98 | 49 | mostly plain meshes |
| Grass and flowers | 72 | 72 | 7 | thin instances per patch |
| Trees and shrubs | 36 | 36 | 7 | thin instances per patch |
| Capsules (bodies not yet built; few headless) | 29 | 39 | 39 | plain |
| Pickups | 23 | 26 | 24 | mostly thin instances (batched) |
| Level (merged map pieces) | 18 | 18 | 3 | already merged |
| Post, sprites, layers | 13 | | | |
| Bodies (skinned), own arms | 12 | | | plain |
| Sky, water, terrain; glass; props | 9 | | | |

**Render time with a kind hidden** (an upper bound of what batching it could save; headless ms a frame, medians of 4
alternating rounds; SwiftShader's raster may be in these):

| Hidden | Render ms | Change |
|---|---:|---:|
| Nothing | 45.3 | |
| Effects | 32.5 | **−12.8 (−28 %)** |
| Trees and shrubs | 42.0 | −3.3 |
| Vehicle wheels | 43.3 | −2.0 |
| Grass and flowers | 53.6 | noise (+8) |

**What this says:**
- **Effects are the largest kind and the largest cost: 44 % of the main pass's draws, up to 28 % of render time.**
  The owner's capture agrees: of everything recorded, frame time followed effects most (r 0.37 with effects in
  view).
- **Why they don't batch.** Each emitter of each live effect is its own thin-instance mesh. The materials are cached by
  key, but the key holds the pack, effect, emitter, a gain step (`#g`, effects dimmed by distance), the tint and a
  token. In this fight that made 345 materials for 361 meshes, so almost nothing shares a draw.
- **Batching would mean:**
  - folding the gain step and the tint into per-instance data (the `pcolor` and `pextra` buffers already exist);
  - then letting every live copy of one emitter share one mesh and buffer.
  - The draws would go from one per emitter per effect to about one per emitter type in view. In this fight that is
    roughly 227 → a few dozen.
  - That is a change to `godotVfx.ts` (lane B's effects file, not ART01's), not a page patch. **Proposed as the next
    prototype, on the lead's go.** Pictures before and after would be the proof that nothing looks different.
- **Grass, flowers and trees** are already thin-instanced, with one draw per patch (72 + 36 draws, 7 + 7 materials).
  Merging patches of one material would take them to about 14 draws. The timing here can't separate that from noise
  (−3.3 ms for trees; grass noisy), so it is second.
- **Vehicle wheels:** 16 draws in the main pass and 16 in the cascades, one per wheel. Instancing them is small
  (−2 ms headless).
- **Level pieces are already merged:** 18 draws, 3 materials.

**The moving-mesh lever (held guns and gear of bodies out of the view): nothing there.** Over 20 frames, the 8 bodies
out of view had 0 meshes left in the evaluation, skinned or not. Body culling (`selectLiveCandidates`) already
leaves them out. The evaluation's moving cost is the bodies in view and the effects (above), not those out of view.

**Caveats:**
- Headless, most bodies were still capsules (the files load at about 1 FPS). Safari draws real bodies, so body
  draws count for more there.
- Effects live by the clock, not by frames, so their count follows the fight. A quieter moment has fewer.
- The time comparisons are headless main-thread time, not Safari's.

### What the owner captures next (one request)

**The checklist the lead sends** (once `wip/perf-shader-names` is on the served build too; the lead says which
version). All in Safari on the Mac, St. Jasper's, Team Deathmatch, 63 bots, the same window each time, plugged in, other
programs closed.

1. **Cold run, High:** Develop → **Empty Caches**. Open Develop → Show Web Inspector → **Network**. Start the match.
   As soon as you can move: Esc → Settings → Advanced: performance → **Start recording**. Play **90 s**. Note roughly
   when the last coloured capsule became a body. **Stop and save.** Network panel → **Export** (a .har).
2. **Warm run, High:** leave the match, reload, the same again without emptying the caches.
3. **Timelines, High:** during a High run, Develop → Show Web Inspector → **Timelines** (JavaScript & Events,
   Rendering Frames, CPU), record **20 s** of fighting, **Export**.
4. **Medium:** graphics **Medium**, **60 s**, a recording (Start recording, then Stop and save).
5. **Render scale:** back to High, render scale **Performance**, **60 s**, a recording.
6. If still on the Mac: the **18 Dec** recording file.
7. **Graphics, one frame, High** (added 20 Dec, docs/perf/2026-12-20-safari-levers.md): during a High run, Develop →
   Show Web Inspector → **Graphics** → the game's canvas → **Record** with frame count **1** → **Export**. Every WebGL
   call of one frame: the draws by program and pass.
8. **Chrome on the same Mac, High** (the control): the same match, spot and window in Chrome, **60 s**, a recording.
   It says whether Safari's 23 ms main pass is Safari's per-draw cost or the Mac's GPU.
9. **WebGPU, High:** the page opened with `?renderer=webgpu` added to its address, **60 s**, a recording, and a note of
   anything drawn wrong (white materials, effects in the wrong place).

**Send:** the files (6 recordings, 2 .har, 1 Timelines export, 1 Graphics export, optionally the 18 Dec file), and a line per run: when the
last capsule went, and whether anything froze.

**What each one answers:**

| Run | Answers |
|---|---|
| 1 and 2 | Time to visible body: capsules and their oldest age each second, uploads waiting, whether the warm-up finished before play (the new fields), with the downloads in the .har. And by name, the shader programs built in play (the new `shadersBuilt` list). |
| 3 | Where the frame's 43 ms of work and 15 ms outside it go: Safari's own split of script, rendering and compositing, including the ~17 ms of draw submission. |
| 4 | The prediction above: about 19–20 FPS if the outside time is CPU-side; 22+ means it was GPU work (MSAA, ambient occlusion, bloom). |
| 5 | Whether pixels matter: the number behind any render-scale or MSAA step (the owner's call). |
| 7 | The main pass's draws by program (material) and pass, ranked: which kinds to merge or instance first. |
| 8 | Safari against Chrome on the same GPU: per-draw cost (fewer draws, WebGPU pay) or GPU time (scale, MSAA, Medium pay). |
| 9 | Whether Safari's WebGPU runs our scene and how fast: the first step of the WebGPU question (the owner's decision). |

All of it is read by `tools/perf/safari-capture.mjs` (`--recording`, `--trace`, `--timelines`, `--graphics`) on `wip/perf-safari-levers`.

## What to do (about 20 minutes)

Safari, plugged in, other programs closed. Same window size for every run. The page as you normally open it.

1. **Before the match: open the Network panel.** Develop → Show Web Inspector → **Network**. For run A (a first
   visit) choose Develop → **Empty Caches** first; for run B don't. Keep the Inspector open for the whole run.
2. **Start a local match:** St. Jasper's, Team Deathmatch, **63 bots**, graphics **High**, render scale Auto, the
   frame cap at 60.
3. **Start recording at once:** as soon as you can move, Esc → Settings → Advanced: performance → **Start
   recording**, close the menu. (A few seconds late is fine: each capsule's age counts from when it stood, not from
   the recording.)
4. **Play 90 seconds.** Note by eye roughly when the last coloured capsule turned into a body.
5. **Stop and save:** Esc → Settings → Advanced: performance → **Stop and save**. Rename the download
   `safari-63-cold.json` (run A) or `safari-63-warm.json` (run B).
6. **Export the network log:** in the Network panel, the **Export** button (it saves a `.har`). Same name, `.har`.
7. Leave the match, reload the page, and do run B (step 1 without emptying the caches).

Optional, if there's time: the same two runs in **Chrome** on the same Mac (its DevTools Network panel exports a HAR
the same way), and one Safari run with **23 bots**.

## What to send

The two (or more) `.json` recordings and `.har` files, and one line per run: when the last capsule became a body (by
eye), and whether anything froze.

## What we read from them

- **The recording, per second** (`node tools/perf/compare.mjs safari-63-cold.json safari-63-warm.json`): capsules
  standing and in view, the oldest capsule's age, uploads waiting; and in the header `warmUp`: how long the warm-up
  took, whether it finished before play, and if not, how long after.
- **The HAR:** when each character file (`/characters/*.glb`; their KTX2 maps are inside the files) started and finished downloading,
  and how many were in flight at once.

Together they split the wait into stages:

| What the capture shows | Stage it blames |
|---|---|
| Capsules stand long, and the HAR shows the character files still downloading then | **downloads** |
| Files all in (HAR), capsules still standing, uploads waiting 0, frames fine | **decode or parse** (the trace below separates them) |
| Files in, capsules stand, uploads waiting stays high | **the one-a-frame upload queue** |
| Files in, uploads 0, capsules leave one a frame or slower, steady | **build turns** |
| `warmUp.beforePlay` false and capsules mostly gone by `afterPlayMs` | **the warm-up not finishing before play** |
| Run B (warm) much better than run A (cold) | downloads (or the browser's decode cache) |

## Candidate fixes, by stage (not built)

Each one is proved first on a failing case, before any change is kept: a recording or a probe that shows the stage
is what waits, then the same with the change.

### Downloads

- **More character files in flight while the match loads.** `content/loadOrder.ts` holds other downloads behind the
  characters' until play; if the HAR shows the characters' own files queued behind each other (Safari's per-host
  limit), fetching fewer, larger files would help more than ordering.
  - *Proof first:* the HAR's waterfall: character files waiting with the connection idle vs. the line full.
- **Fewer distinct looks for 63 bots** (bots reuse a set of looks; every bot still a different colour). Cuts the
  files outright. This is a gameplay/look call: **the owner's**, offered only if downloads are the stage.
  - *Proof first:* the count of distinct look files in the HAR against the bodies on screen.
- **Start the bots' files earlier** (at the lobby or map vote, as Character Select already prefetches a hovered
  look).
  - *Proof first:* run B against run A: if the warm run is much better, an earlier fetch buys the same.

### Decode (KTX2 transcoding)

- **More transcoder workers, or the transcoder fetched and compiled before the match** (`content/gltf.ts` serves
  the transcoders from `public/ktx2/`; the first decode waits for the wasm).
  - *Proof first:* the Timelines trace (Develop → Show Web Inspector → Timelines, JavaScript & Events) over the
    first 20 s: worker time per file, and the wait for the wasm's first compile.
- **Cut the maps further before the transcoder** (`characterTextures.ts dropKtx2Levels` cuts to 1024 for every
  body; the far ones could start smaller and sharpen later, as `latemaps` does for other models).
  - *Proof first:* decode time per file in the trace (the maps are inside the GLBs, so the HAR gives bytes per file,
    not per map); only if decode dominates.

### GLB parse

- **Parse fewer times:** a look's parts that share a rig are parsed once each now; checking whether the same file is
  ever parsed twice (a retry, a gear file per look).
  - *Proof first:* a headless probe counting `LoadAssetContainerAsync` calls per file over a 63-bot load; any count
    over 1 is a failing case.
- **Spread the parses** so one frame doesn't take several (the parse runs on the main thread).
  - *Proof first:* the Timelines trace: long tasks at file arrival, matched to the files in the HAR.

### Build turns

- **More than one build a frame while the frame has room** (`game/buildTurns.ts`: one a frame, catch-up only on
  frames over 250 ms). At 15.9 FPS one a frame is at most 16 bodies a second, so 63 bodies take about 4 s of turns
  alone.
  - *Proof first:* the recording: capsules leaving at one a frame with files in and uploads 0. Then a headless probe
    on a fast frame (a smaller map) to check a second build doesn't make a hitch.
- **Build bodies during the loading screen** (the gate already waits; turns there cost no play frames).
  - *Proof first:* the recording's capsules at play start, against `warmUp.beforePlay`.

### The warm-up not finishing before play

- **Let the gate wait longer for characters only** (today: 8 s after the files, 25 s overall, in `session.ts`), on
  the evidence of how long after play it finished (`afterPlayMs`).
  - *Proof first:* `warmUp.afterPlayMs` across runs; if it is a few seconds, a longer cap trades a longer load for
    no capsules. The cap is a feel call with a number on it: **proposed to the lead with the data**, not changed.
- **Warm up fewer things for 63 bots:** the warm-up uploads every look's maps; the near ones first, the rest in play.
  - *Proof first:* the warm-up's own time (`warmUp.ms`) against the look count.

## What the capture can't tell, and what would

- The recorder doesn't time downloads, decodes or parses per file. The HAR and the Timelines trace cover that for
  one capture. If the owner's runs point at decode or parse, a probe with per-file `tt:` spans for those stages is
  the next measurement (perf tooling, proposed first).
- Headless can't stand in for the Mac's times: 63 bots on High run at 1.1 FPS there
  (2026-12-19-time-to-body.md). The stage split above is what carries over.
