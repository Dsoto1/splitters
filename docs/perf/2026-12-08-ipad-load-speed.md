# iPad: the start waits for the structures in view, and tablet speed (2026-12-08)

Branch `wip/ipad-load-speed` (QUEUE Bugs, "St. Jasper's on an iPad: what's left": item 5, the first visit, and the
tablet frame time). Engine-wide; nothing per map.

## 1. The first visit (the start gate)

Written up in docs/LOADING.md, "The structures in view of the spawn". In short, St. Jasper's TDM, 16 bots, Medium, an
iPad's Safari as headless Chromium sees it, a fresh profile, CPU x2 (`tools/perf/spawn-gate.mjs`):

| Line | Build | Countdown at | Props round your spawn in at Go |
|---|---|---|---|
| 8 Mbit | before | 46.8 s | 0 of 608 (no prop on the map in) |
| 8 Mbit | after | 57.6 s | **608 of 608** |
| 12 Mbit | before | 47.7-52.4 s | 36 % to 100 % (a race) |
| 12 Mbit | after | 62.2 s | **100 %** |

Pictures (tablet size, looked at): `docs/pictures/ipad-gate-loading.jpg` (the line on the loading screen),
`docs/pictures/ipad-gate-before-go.jpg` and `docs/pictures/ipad-gate-after-go.jpg` (St. Jasper's at the spawn at Go,
8 Mbit, before and after).

## 2. Tablet speed

### The owner's recording (iPad, Medium, St. Jasper's)

~20 fps, a frame ~50 ms: render 15.1 ms, the mesh walk (cull) 6.3, characters 6.0 (of it the hands on guns 3.6: the
pistol hold fixed since by `wip/fix-hands-cost`), shadows 2.7, 332 draws, 936 MB of GPU textures (the device cap,
docs/LOADING.md "Small-memory devices", already holds it at the 1024 tier with a 900 MB budget), the host's sim 1.9 ms a
tick in its worker.

### The tablet profile

`tools/perf/match-profile.mjs` with `PROF_DEVICE=tablet` (an iPad's Safari: the Mac user agent with 5 touch points,
a 1366 x 1024 screen, touch and tablet controls, render scale auto) and `PROF_CPU=2` (CDP CPU throttling of the page;
the host's sim runs in a worker, which CDP can't throttle: "Operation is only supported for pages, not workers"), core
TDM, 16 bots, Medium, a local host, `govern=1`.

This machine draws through SwiftShader on 4 shared cores, so whole-frame times (~450-900 ms) are the software GPU, not
the game ("(program)" 858 ms of every second). What carries over to a device is the script's own split
(`window.__perf`) and the counts.

**Before** (St. Jasper's, a frame on average): script 21.1 ms, render's script 35.3; of the systems the **mesh walk
9.1**, characters' clips and aim 5.7 (hands 2.6), effects 5.3, ragdolls and effects physics 4.7, shadow maps 4.6,
characters' update 2.3. CPU profile: `_evaluateActiveMeshes` 6.3 ms/s, `computeWorldMatrix` 3.5, `getBoundingInfo` 2.2,
`getWorldMatrix` 1.4; GC 14.7 ms/s. 3,022 meshes, 135 draws.

**The mesh walk's biggest share was nothing in view.** A census of a frame's candidates (St. Jasper's, 30 s in): 2,832
meshes, 1,257 candidates, 569 drawn. About 400 of the candidates were the static kit's and props' **instance sources**:
a model's merged meshes and their levels of detail, parked at y -10000 and only ever drawn through their instances
(`content/models.ts`). Each frame Babylon still checked each one's readiness, world matrix (two thirds weren't
frozen), level of detail and bounds, to find it out of view. A slow CPU pays that in full.

### What changed

- **Parked instance sources leave the walk** (`content/parked.ts`, `game/meshSelection.ts`, `?perfoff=parkedsel`
  brings it back). `ModelLibrary` marks a model's parked sources (the whole model's mesh, each merged mesh, each level
  of detail, a held gun's levels); the per-frame candidate list (`selectLiveCandidates`) leaves them out. An instance
  in view still activates its source's current level itself (Babylon's `InstancedMesh._activate`), so what is drawn
  is the same: the same active meshes in every measure below. Their levels' world matrices are frozen too (billboards
  excepted).

Nothing on screen changes, so no pictures for this part.

### After

**The walk itself**, measured in the page with the same frame's view, the same set of meshes, 40 walks per side,
five rounds alternating, median (`_evaluateActiveMeshes`, CPU x2, tablet profile, 30 s into the match):

| Map | Candidates | Drawn | Walk before | Walk after |
|---|---|---|---|---|
| St. Jasper's | 1,263 → 768 | 580 = 580 | 3.09 ms | **1.84 ms (-40 %)** |
| Norman Shores | 719 → 573 | 415 = 415 | 2.17 ms | **1.57 ms (-28 %)** |
| Pantry Raid | 546 → 465 | 321 = 321 | 1.70 ms | **1.46 ms (-14 %)** |

**A whole match** (the split, 30 s after a 40 s warm-up, same build, `?perfoff=parkedsel` for before; one run each,
so the fight differs between the two: read the walk's and candidates' lines, the other systems swing with the fight):

| Map | Candidates | `cull` before | `cull` after |
|---|---|---|---|
| St. Jasper's | 1,313 → 783 | 8.59 ms | 7.33 ms |
| Norman Shores | 793 → 637 | 8.32 ms | 7.60 ms |
| Pantry Raid | 546 → 555 | 6.56 ms | 6.47 ms |

(The split's `cull` holds the whole mesh evaluation, the world matrices of moving things included, under the software
GPU's load; the in-page walk above is the clean comparison.) Maps with much static kit gain most; a small map with few
kit models little.

### What is left on a tablet (measured, not changed here)

- **Effects** (5-35 ms in the split by fight, 6.0-9.1 on St. Jasper's) and **ragdolls and effects physics**
  (2.5-8.6): lane A's (`godotVfx.ts`, `eventFx.ts`, the frame governor, `wip/perf-battles-4`'s allocations); the
  governor already trims far effects when frames run late. No change proposed from here beyond what lane A has in
  hand; the numbers above are theirs to compare against.
- **Characters' clips and aim** (5.3-18 ms, hands 2.4-14 of it, swinging with how many are near): animation LOD is
  already judged by size on screen (`game/animLod.ts`), so a tablet's screen gets no different treatment that would
  help; far characters already take the coarse detail. Not a tablet-specific cost.
- **The host's sim**: CDP can't throttle the worker it runs in, so this profile can't show it; the owner's recording
  has 1.9 ms a tick in the worker, off the frame's thread.
- **The backdrop belt** (St. Jasper's: 281 instanced meshes round the map, 204 drawn) is the next largest group of
  candidates; batching it (`game/backdrop.ts` builds its props with no batches) would shorten the walk further.

## Tools

- `tools/perf/spawn-gate.mjs`: a first visit as an iPad, the props round the camera loaded once a second, the gate's
  count, downloads by kind and when each was asked for, pictures at the loading screen and at Go.
- `tools/perf/match-profile.mjs`: `PROF_DEVICE=tablet`, `PROF_CPU`; the split reports draws, candidates and meshes.
