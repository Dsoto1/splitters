# Programs built after the gate on St. Jasper's: which, why, and which are fixed (perf session, 2026-12-21)

Lead's ask (14:08 UTC): list the programs built after the loading gate on St. Jasper's (High, 16 bots), say which are the
warm-up finishing late under the software renderer and which the warm-up never covers, and which perf2, perf3 and
WARM-CLOUD-2 fix. **Software rendering** (Chromium headless, SwiftShader), one machine; nothing here is a Mac or GPU claim.

## Method
- `shaders-after-gate.mjs` (scratchpad tool): wraps `engine.createEffect` once play starts and records every program
  first built after the gate: second, shaders, defines against the nearest program built at the gate, the meshes and
  materials that draw it, and the stack. The route: St. Jasper's, `core.tdm`, 16 bots, High, turning 90°/s, firing in bursts.
- **"After it"** = built after the page's own warm-up finished (`view.prewarmed` set). Under SwiftShader the gate opens
  before the warm-up is done (its 20/25 s caps), so programs before that point are mostly the warm-up finishing late;
  programs after it are ones **the warm-up never builds**.
- **Counts taken with stretched timers are not used here.** Until 16:00 the tool could stretch the page's 8/20/25 s
  timers to 15 min (`SG_WAITWARM`) to hold the gate open. Those timers aren't only the gate's: with them stretched,
  some builds stopped answering after play began (an hour, GPU process pinned) while the same build plays normally
  unstretched (frame probe below). Affected: the R03 item 2 runs (`sg-st_johns-high-1*.json`, the "22 programs" control),
  `late-wt-main.json`, `late-wt-int.json`. The option is removed; the counts below were taken without it.
- Builds: **main** 3dcd041de; **integrated** = perf2 + perf3 + WARM-CLOUD-2 (`proto/int-measure-20261221` 3193270c8,
  measuring only, never merges).

## The list

| program (what draws it) | main 3dcd041de | integrated | kind | fixed by |
|---|---|---|---|---|
| sun-shaft occluder pass `volumetricLightScatteringPass` (terrain, backdrop, props, trees, glass, holes: 7 programs at ~9 s) | built | not built | warm-up never covered the shafts' pass | **perf3** (WARM-RAYS) |
| `avatar_N_mat` without the cloud shadow (a late avatar's capsule, `solid()`) | after warm-up | not built | never covered (made mid-match, drawn before the cloud plugin) | **WARM-CLOUD-2** (view.ts batch) |
| `glassCrackMat` (a pane's first crack) | after warm-up | not seen this run | never covered | lane A's (allowed: WARM_ALLOWED_FOR_NOW) |
| **`pickup_#ffb03b` ring drawn instanced** (`+INSTANCES`, a dropped gun's ring) | after warm-up (57 s) | after warm-up (86 s) | **never covered** | **new: WARM-PICKUP-INST** |
| **a PBR material drawn instanced** (`pbr +INSTANCES`; its mesh was gone before the recorder could name it) | after warm-up (77 s, the stretched run) | after warm-up (77 s) | **never covered** | **new: WARM-PBR-INST** (name it first) |
| skinned characters' first draws (`NUM_BONE_INFLUENCERS 4` / `BONETEXTURE`: Meshy characters' pbr, depth, shadowMap) | before warm-up end | before warm-up end | warm-up finishing late (it builds them) | — (software-renderer timing) |
| muzzle flash `+NONUNIFORMSCALING`, bullet streak `+VERTEXCOLOR` | before warm-up end | before / not seen | warm-up finishing late | — |
| a held gun / prewarm guns (AT mine, M8 smoke) variants | before warm-up end | before warm-up end | warm-up finishing late | — |
| Godot VFX particles (`gv_*`: ice status, explosion trails/rings, magic areas, strikes) | before warm-up end | before warm-up end | warm-up finishing late; which ones depends on the fight | — |

Totals: main 31 programs after the gate, **3 after the warm-up**; integrated 25 after the gate, **2 after the warm-up**
(both new, below).

## New, each gets a failing reproduction (queue after WARM-CLOUD-2 and R03-FAR-STAR)
- **WARM-PICKUP-INST**: the pickup ring material (`pickupVisuals.ts` mat, `pickupShape_*`) is warmed drawn singly but
  drawn instanced once a second copy shares it in play (`+INSTANCES`). Failing case: after the warm-up, a second dropped
  gun of the same colour builds no program.
- **WARM-PBR-INST**: a PBR material first drawn instanced in play (`+INSTANCES`, nothing else different). First step:
  make the recorder keep the mesh's name at the moment the program is built (it was gone 1 frame later); then the case.

## Frame time while at it (the "hang")
Same route, frames counted page-side in 10 s windows, no timers stretched, ms/frame once warmed:
main 618/600/585 and 627/634/633; perf2 603/610/606; perf3 tip 1c711468c 590/591 and 679/674/669; integrated
634/654/623. Run-to-run spread is about ±10 %; no build differs from main beyond it, none hangs. The longest warm-up
frame (main 1433/1800 ms, 1c711468c 2033/1583 ms) doesn't repeat as a difference.

## Tool gap
- Fort Wars (`fort_meadow`, `core.forts`) can't be counted with shaders-after-gate.mjs: the tool starts once the player
  holds a gun, and Fort Wars opens with a build phase without one, so it never starts. The forts e2e flow covers Fort
  Wars' materials instead (WARM-CLOUD-2).

## After perf2 and perf3 landed (main 180c00e28, 19:00 UTC)
Same route, no stretched timers (`late4-wt-main.json`): 31 programs after the gate, **3 after the warm-up**.
- **WARM-RAYS confirmed**: the 7 sun-shaft occluder programs after the gate are gone; one shaft variant remains, for a
  skinned character (`NUM_BONE_INFLUENCERS 4`), built while the warm-up was still finishing.
- **WARM-NUS confirmed**: your own star's non-uniformly scaled program (`muzzleFlash +NONUNIFORMSCALING`) is gone.
- After the warm-up: the pickup ring drawn instanced (WARM-PICKUP-INST), lane A's glass crack (allowed), a PBR variant
  without `TANGENT` (WARM-PBR family). Which late ones show varies run to run with the fight.

## The tool's "hangs" (explained)
With a page heartbeat (frames and longest frame every 10 s) the page kept drawing (~1 frame/s, longest 1.5 s) while the
tool heard nothing for 18 min, then got every heartbeat at once. The tool fired by CDP mouse presses; CDP runs a page's
commands in order, so a press the busy page hadn't acknowledged held up every poll behind it. Only firing runs hung.
The tool now fires by pointer events dispatched on the game's canvas from a page timer.

