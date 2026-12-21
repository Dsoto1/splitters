# R03-CHAR: the JS side of the frame (characters stage, mesh evaluation), profiled (2026-12-21, lane B, the core-feel session)

Lead's item (02:23 UTC, split out of the perf session's R03-DRAW). On the owner's Mac, Safari was slower than Chrome
at work that makes no GL calls: culling 5.3 vs 2.5 ms, characters 4.6 vs 2.8 ms. This note says where that JS time goes
and what could be skipped, cached or throttled.

All times here are **V8 time in headless Chromium**: SwiftShader draws in its own process, and the profiler and the
counters add overhead. Read the shares and the calls a frame. Safari runs JavaScriptCore, so its absolute times differ;
removing the work helps both engines.

## Setup

- main 6a977924c, built with `vite build --minify false --sourcemap --outDir dist-prof` so functions keep their names
  and map to source. Same code as the release build; only the names are kept.
- St. Jasper's, TDM, 1 human + 63 bots, High.
- The equal staged view from R03-SUSTAIN (docs/perf/2026-12-21-r03-sustain.md): every bot held on the same ring spot
  round the player, 24–25 characters in view, ~14 animated a frame.
- The tools, on `proto/r03-char` (388b40fe5; never merged):
  - `tools/perf/sustain.mjs` with `SUS_CPU` writes a V8 CPU profile over each pass's 20 s route (250 µs sampling);
  - `tools/perf/char-profile.mjs` gives each sample to the nearest stage on its stack (`updateAvatars`,
    `Scene.animate`, `Skeleton.prepare`, `_evaluateActiveMeshes`, as perfProbe's spans do) and lists self and
    inclusive time by function, sourcemapped;
  - `SUS_COUNT=1` wraps the top CharacterAnimator methods and TorsoSurface's `measure`/`points`, and counts calls and
    ms a frame by whose body: drawn last frame or not, `culled`/dormant, distance.
- Runs: 3 profiles (t = 249, 335, 427 s; 98 frames), and a counting run at t = 247, 337, 429 s (91 frames).

## Stage totals (V8 ms a frame)

| stage | t=249 | t=335 | t=427 |
|---|---|---|---|
| anim (clips + after-animation aim and grip) | 14.2 | 10.6 | 7.7 |
| cull (mesh evaluation, skinning taken out) | 2.5 | 2.8 | 2.6 |
| avatars (`updateAvatars`) | 1.8 | 2.0 | 1.6 |
| skin (`Skeleton.prepare`) | 1.2 | 1.4 | 1.1 |
| garbage collector | 0.6 | 0.8 | 0.3 |

The anim stage falls from 14.2 to 7.7 ms because of one item, the torso measurement (top 10, row 7). It is a one-off
per look, and staging made every held bot reach it at once; in a plain match it barely runs (below). t=427 is the steady state.

## Top 10 at the steady state

From the t=427 profile, with the t=429 counting run's calls.

| # | function (source) | V8 ms/frame (inclusive) | calls/frame | runs for bodies off screen / far? |
|---|---|---|---|---|
| 1 | `CharacterAnimator.afterAnimations` (characterAnimator.ts:2087, observer at :627) | 5.2 | 126 | yes; 111 of the calls return at once |
| 2 | `pose` (:2286) | 5.0 | 15 | yes, see below; none beyond 40 m |
| 3 | `placeHands` (:2350) | 3.5 | 15 | same as `pose` |
| 4 | `placeWeapon` (:2469) | 3.3 | 14 | same |
| 5 | `freshWorld` / `fresh` (freshWorld.ts:23/77) | 2.5 | not counted | inside the hand fit |
| 6 | Babylon `_animate` (clips) and the game's `proto._animate` (characterAnimator.ts:475) | 2.5 (1.6) | 1 walk of ~3.5k animatables | paused ones return at once |
| 7 | `TorsoSurface.measure` → `points` (torsoSurface.ts:49/64) | 0 now; 5.8 while a backlog drains | ≤1 (FrameCap) | yes: first long-gun aim of each look |
| 8 | `_evaluateActiveMeshes` (Babylon) | 2.6 | 1 | ~1,530 candidates for ~290 drawn |
| 9 | `updateAvatars` (view.ts:4675) | 1.6 | 1 | yes: `CharacterAnimator.update` 19.6 a frame, 4.4 of them culled and dormant (~0.2 ms) |
| 10 | `Skeleton.prepare` (Babylon) | 1.1 | ~3 | live bodies only |

Row notes:
1. `afterAnimations`: 15 of the 126 calls pose a body. 46 are pooled bodies and 19.5 culled-dormant ones; all of
   these return on their first lines, ~0.2 ms in all.
2. `pose`, off screen: at t=429, 3.4 of the 15 posed bodies a frame were not drawn last frame (all within 40 m). They
   took 36 % of `pose`'s time (2.35 of 6.45 ms instrumented); at t=337, 48 %.
5. `freshWorld`: hundreds of matrix reads a frame inside the hand fit; already the cheap path (docs/CHARACTERS.md,
   "Hand fitting").
6. `_animate`: paused animatables return at once (R03-SUSTAIN: +891 of them cost +0.08 ms).
7. `TorsoSurface.measure`: 6.7 ms a miss, here.
8. `_evaluateActiveMeshes` breakdown: self 0.5, `isParked` 0.2, bounding info 0.16, `layerMask` getter 0.14,
   `getActiveMeshCandidates` (meshSelection.ts) 0.13. Candidates are the enabled meshes, from ~4,400 in the scene;
   Babylon walks them twice.
9. `updateAvatars` breakdown: `setDormant`/`park` 0.3, `driveClipGait` 0.25, `fadeOut` → `AnimationGroup.stop` 0.19,
   `drawTags` 0.15.
10. `Skeleton.prepare`: self is mostly `Bone._decompose` 0.47 and matrix multiply 0.27. The bone texture upload is
    small (`texImage2D` 0.07).

- **Per character:** one posed body costs ~0.33 ms of instrumented time a frame (on screen, under 15 m).
- **Allocations:** the garbage collector is 0.3–0.8 ms a frame. At the t=249 burst, the torso measurement's
  `getPositionData` copies (`_getData`, `GetTypeByteLength` 1.1–2.2 ms self) are the biggest allocator.

## The torso measurement (row 7): what happens

`placeWeapon` measures a body's torso surface the first time the body settles into a long-gun pose
(`this.torso === undefined && ik >= 0.999 && blade ≈ long gun`). The measurement skins the torso on the CPU:
`getPositionData(applySkeleton)`, plus every vertex and triangle near the right shoulder. It is kept per body
(`this.torso`) and per look (`byLook`, keyed by the avatar's spec), and capped at one a frame for all characters
(animLod.ts `TORSO_MEASURES_PER_FRAME = 1`).

St. Jasper's 63 bots have 63 different looks, so `byLook` almost never hits. Counted over time:

| | t=247 | t=337 | t=429 |
|---|---|---|---|
| measures in the 20 s route | 31 | 18 | 13 |
| misses (CPU skinning) | 31 | 8 | 0 |
| bodies still unmeasured | 54 | 19 | 16 |

So in a match the cost is about **6.7 ms (V8, here) once for each look's first settled long-gun aim**, one a frame:
- 63 such frames in this match;
- more in a mode that changes looks (Roulette) or brings new bodies in.

**In a plain match (no staging, bots free; same build, seed 1, routes at 61, 240 and 330 s):**
- no measurement ran inside any route (0 calls in 98 frames);
- at 330 s only 8 of 63 bodies had ever been measured (4 surfaces, 4 `null`: no torso skin; `null` is kept too, so it
  isn't measured again), and 55 never had.

Free bots seldom hold a settled long-gun aim (`ik ≥ 0.999`). So in normal play this is a handful of ~6.7 ms spikes in
the first minutes, not a frame cost. The 5.8 ms a frame at t=249 was the staging: it held every bot aiming at once.

The lead's checks, from the code (characterAnimator.ts:2592, torsoSurface.ts:49, view.ts:5803):
- **What invalidates a measurement:** nothing. `this.torso` is set once per animator and never cleared: not by a
  weapon swap, nor by re-placing (staging only moves the root), nor by a level of detail.
- **The cache key:** `byLook` is keyed by the spec string (`specKey`), so it is stable.
- **Which calls miss:** only a look's first body. A new body of a measured look (respawn, pool re-use) is a hit: a
  `Map` lookup and a small allocation.
- **The fix's ceiling** (every miss after the first per look a hit): 0. There were no repeat misses (t=429: 13
  measures, 0 misses).
- **Off-screen or far bodies:** they take their turn too; the measurement isn't gated by view or animLod. It is still
  one a frame.

It is not a steady cost, but it is a spike on each of those frames. At 1 fps the backlog takes minutes to drain; at 60
fps it is about a second.

## Candidates

### Same picture (no change to what is drawn)

1. **Torso surface measured ahead of the aim.**
   - Measure it when the body arrives, inside the loading slices (the same pose and the same result, earlier), or
     precompute it per character model in the content build.
   - Saves the ~6.7 ms spike on each look's first aim (63 a match here).
   - Also removes the burst's allocation (`getPositionData` copies, the GC share at t=249).
   - Check: the measurement says "in its current pose". The pose it is taken in is the long-gun aim, so an earlier
     measurement must use that pose (precomputed offline: identical).
2. **Dead and pooled bodies off the after-animation list.** Remove the `afterAnimations` observer while dead or
   dormant and add it back on waking. ~0.2 ms a frame (65 calls). Small.
3. **Fewer mesh candidates.**
   - The static map meshes (most of the ~1,530 enabled) go into a cell grid or Babylon's selection octree, so the two
     walks see only the cells in view.
   - The cull stage is 2.6 ms, half of it per-candidate tests: a guess of ~1 ms saved. Needs measuring.
   - On Safari this is the stage that was 2× Chrome.

### Needs a look (the picture can differ)

4. **Off-screen characters' hand and weapon fit.** 36–48 % of `pose` time (2.3–3.3 ms instrumented here) went to live
   characters not drawn last frame, all within 40 m. Skipping or slowing it (every 2nd–4th frame) changes:
   - their **shadows**: a near character off screen can still cast into view, and its hands and gun are in that
     shadow;
   - their **first frame back on screen**: a pose one step old, unless re-posed before the draw.
5. **Lower fit rate for on-screen characters at 15–40 m** (~0.9–1.1 ms here): the hands could visibly lag the gun.
6. **Animation LOD** (already in animLod.ts): any further step is a picture change by definition.

### Not worth chasing from this profile

- `Skeleton.prepare` (1.1 ms, live bodies only, small upload).
- `updateAvatars`'s pieces (each ≤0.3 ms).

## Reproduce

```bash
cd packages/client && npx vite build --minify false --sourcemap --outDir dist-prof && cd ../..
```

```bash
CHROMIUM=<path> SUS_DIST=dist-prof SUS_STAGE=1 SUS_HOLD_S=2.5 SUS_PASSES=240,330,420 SUS_CPU=<dir> node tools/perf/sustain.mjs
```

```bash
node tools/perf/char-profile.mjs <dir> packages/client/dist-prof 15
```

```bash
CHROMIUM=<path> SUS_DIST=dist-prof SUS_STAGE=1 SUS_HOLD_S=2.5 SUS_PASSES=240,330,420 SUS_COUNT=1 SUS_JSON=<file> node tools/perf/sustain.mjs
```
