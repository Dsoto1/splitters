# R03/R04 suspect 1 in Chromium: shader programs built after the loading gate (2026-12-18)

**Status: Chromium-confirmed for missing variants; Safari's cost unmeasured.** Lane B's families are being fixed on
`wip/fix-warmup-variants` (test first); glass cracks and sun shafts are asked of lane A in HANDOFF.

Lane B's perf session, for the Safari frame-pacing triage (docs/perf/2026-12-18-r03-r04-safari-pacing.md, suspect 1:
synchronous shader builds in play). Measured without Safari: which programs the game first builds after the loading
gate in a full match, when, and for what. Main at dba6f4c16, High, 16 bots, team deathmatch, our player kept alive,
turning a quarter turn a second and firing (mouse) in bursts. Software rendering (SwiftShader): **counts and names
carry over, times don't.** Chromium links programs in parallel here (linkProgram reads 0 ms), so this says what
Safari would have to build mid-match, not what it costs there.

Tool: `docs/perf/2026-12-18-r03/shaders-after-gate.mjs` (wraps the engine's `createEffect` once the match is in play;
each new program with its second, shader names, the defines it differs by from the nearest program of the same
shaders at the gate, the meshes and materials drawing with it, and the stack that asked for it).

## The numbers

| Run | Programs at the gate | Built after the gate | Most in one second | Warm-up finished | Built after the warm-up finished |
|---|---|---|---|---|---|
| St. Jasper's, 125 s | 253 | 21 | 5 | after play began (SwiftShader) | – |
| St. Jasper's, 180 s | 248 | 41 | 8 | 68.9 s into play | 3 |
| St. Jasper's, gate waits for the warm-up (`SG_WAITWARM=1`), 155 s | 277 | 18 | 3 | 17.1 s into play | 10 |
| Maple Court, 130 s | 236 | 20 | 4 | after play began | – |

SwiftShader takes about a minute for the warm-up, longer than the gate's caps (20 s for files, 25 s overall, then the
spawn gate): play starts while it is still building, so the early entries of every run mix the warm-up's own builds
with play's. Two things separate them:

- **What the warm-up covers, it covers.** Once it has finished, no Godot effect (`gv_*`: explosions, impacts,
  lightning), no skinned body and no gun program was built again in any run. The ones seen before that (up to 8 in
  one second) are SwiftShader's late warm-up. On a GPU that finishes the warm-up inside the gate's 8 s, they are
  built before Go.
- **What it never covers keeps coming,** after the warm-up as before it, in every run and on both maps.

## What the warm-up misses (in every run unless marked)

| Family | Material (mesh) | Variant built in play | Owner file |
|---|---|---|---|
| Bullet holes | `bulletHoleMat` (`bulletHoles`); its shadow-map program (alpha test off) | instanced + thin instances | `impactVisuals.ts` |
| Holes in props | `bulletHoleMat_wood` (`prop_…_holes`) | instanced, cloud plugin, no bump | `impactVisuals.ts` |
| Bots' muzzle flash | `avatar_N_flashMat` (one program for all) | UV1, DIFFUSE, OPACITY, EMISSIVE | `view.ts` (avatars) |
| Our muzzle flash | `muzzleFlashMat` (St. Jasper's) | NONUNIFORMSCALING, with and without the texture | `muzzleFlash.ts` |
| Bullet streaks | `bulletStreakMat` | VERTEXCOLOR | `impactVisuals.ts` |
| Shell casings | `brassMat` (one run) | thin instances | `impactVisuals.ts` |
| Debris | `debrisMat` (one run) | INSTANCESCOLOR | `impactVisuals.ts` |
| Splats | `splat_blood` (2: with and without the cloud plugin), `splat_oil`, `splat_scorch` (2) | the wet look (sky reflection, Fresnel, alpha test after alpha) on the real decal mesh | `splatDecals.ts` |
| Smoke clouds | `arsenal_smoke` (`zone_smoke`) | DIFFUSE, thin instances | `arsenalVisuals.ts` |
| Pickups | `pickup_#…` (`pickupShape_N`) | instanced; without vertex colour | `pickupVisuals.ts` |
| Players' caps | `avatar_N_mat` (`avatarcap_N`) | without vertex colour; cloud plugin variant | `view.ts` (avatars) |
| Glass cracks | `glassCrackMat` (St. Jasper's) | cloud plugin, no level array | `glassVisuals.ts` |
| Steady arc beams | `steadyArcCore/Glow_beam` (Maple Court) | NONUNIFORMSCALING | `steadyArcs.ts` |
| First-person head | `char_0_fpHeadMat` (one run) | NONUNIFORMSCALING | `firstPersonBody.ts` |
| Sun shafts | `volumetricLightScatteringPass`: 5 programs at once, the first time the sun comes into view (St. Jasper's) | not built at the gate at all | atmosphere (sun shafts) |

**Why the warm-up misses them.** Most of these families already have a warm hook: `splats.warm()`,
`impacts.warm()`, `MuzzleFlashRig.warm()` (view.ts:2251–2256). They build their programs on a stand-in: a bare plane
(`forceCompilationAsync(plane)`), a pool's pieces, a hidden rig. The real thing in play draws a different variant:
instanced or thin-instanced, with the cloud-shadow material plugin (`MATERIALPLUGIN_2`, `CLOUDSHADOW`) or without it,
with or without vertex colour, scaled non-uniformly. A program is keyed by its defines, so the warm-up builds one
program and play asks for another. The rest (smoke zone, pickups, caps, glass cracks, arc beams, sun shafts) have no
warm hook at all.

**When.** In the clean run (gate waits for the warm-up), all 10 came in the first fights: bullet holes and the first
bot's flash together at 22 s, smoke at 25 s, two splats at 29 s, a cap at 30 s, pickups at 34 and 36 s, streaks at
79 s, a prop's holes at 86 s. At most 3 in one second here. The sun shafts' 5 come together in one frame.

## What this means for Safari

If Safari builds a program on the main thread when it is first drawn (the owner's capture will say: the recorder's
`shadersNew` per second next to the long frames), these are the stalls of a match's first minute: a few in the second
a fight starts, 5 at once when the sun first comes into view. A synchronous build can cost a few to tens of ms (not measured here); several in one second could make a frame of
100 ms or more. **The 308 ms frame is not explained by this note alone.**
It needs the capture's `shadersNew` for that second.

## What a fix would cost (not built; failing test first, after the lead's go)

- **Test first.** A browser flow that plays a scripted fight on a small map once the warm-up has finished (holes on a
  wall and a prop, a flash, a streak, a casing, blood, an oil and a scorch splat, a smoke grenade, a pickup, the
  sun in view) and fails when the engine builds any program after the warm-up (`view.shaderCount()` before and
  after). It would fail today on about 15 programs. Cost: one flow of 2–3 minutes in CI.
- **Fix.** Warm each family by drawing its real mesh once, out of sight, in the warm-up's stage (view.prewarm), not a
  stand-in: one instance of the bullet-hole and prop-hole meshes, a flash on a hidden avatar's rig, a streak, a casing,
  a debris piece, a splat of each look on a real decal mesh with the cloud plugin, a smoke card, a pickup shape, a cap,
  a crack, an arc beam, and one render of the sun-shaft pass. About 15–20 more programs at the gate, built in parallel
  where the browser can. Load time on a fast GPU: well under a second. The code is small in each file (10–30 lines). It
  spans about 8 files that belong to both lanes (impact, splat, muzzle, pickup, glass, arc, smoke visuals, the
  atmosphere's sun shafts), so a fix batch per lane.
- **Alternatives.** (a) Babylon's parallel shader compile is already on where the browser has
  `KHR_parallel_shader_compile`; if Safari lacks it, warming is the only cure. (b) Hiding a new effect for a frame or
  two until its program is ready (`isReady` before the first draw) trades a missing frame of effect for no stall: a
  look change, so pictures first.

## The fix for lane B's families (`wip/fix-warmup-variants`, fe7546b36)

**Test first.** The e2e flow `warmvariants` plays a scripted fight on the training range once the warm-up has
finished: rifle shots on a wall, a bot shot down (blood, its dropped gun), a bot firing back, a launcher's blast (a
scorch), a smoke cloud, an Arc Caster with Reduce flashing on. It fails on any program built in the fight, naming its
mesh and material and the defines it differs by. Lane A's glass cracks and sun shafts are allowed by name for now.
**22 December: both are warmed now** (the sun shafts by WARM-RAYS; a pane's first crack by `GlassVisuals.warmDraw`), so
nothing is allowed by name any more, and the range's fight stops a round on its bulletproof pane.
On main (dba6f4c16) it failed on 6:

| Program built in the fight | Differs from the warm-up's by |
|---|---|
| bullet holes (`bulletHoleMat`) | + thin instances (the level's mesh had only been drawn with none) |
| blood splat | + the sky's reflection, Fresnel, alpha from the texture |
| scorch splat | + alpha from the texture (scorch wasn't warmed) |
| smoke cloud (`arsenal_smoke`) | never built (no warm hook) |
| arc beam (`steadyArcCore`) | + non-uniform scaling |
| a sight's glass (`ttOpticGlass`, the rifle's holo) | never built |

**Fix.** In the warm-up's stage (view.prewarm), each family draws its real mesh and material once, invisibly, until
the warm-up's `ready`: one zero-size thin instance of the level's holes and of a prop look's holes
(`ImpactVisuals.warmDraw`), a patch of every splat look at 1 % visibility with a fresh splat's gloss
(`Splats.warmDraw`), one zero-size puff of a smoke cloud (`ZoneVisuals.warmDraw`), a stretched beam segment at a
thousandth of its additive strength (`SteadyArcs.warmDraw`), and a 2 mm speck of sight glass (`warmOpticGlass`). The
flow passes: 0 programs in the fight. A unit test (`warmDraws.test.ts`) checks each piece draws nothing visible and
leaves nothing behind. The flicker check's `flashing` and `flashing4` pass.

**The gate's time** (1280×720, High, 8 bots; 4 runs each, software rendering: this machine has no GPU, so a "normal"
Chromium launch also draws in software):

| | Load to play, main → branch | The warm-up's own time, main → branch |
|---|---|---|
| Training range | 52.5 → 54.1 s (spread ±4 s) | 79.1 → 85.2 s (+8 %) |
| St. Jasper's | 78.6 → 80.2 s (spread ±7 s) | 127.1 → 130.3 s (+2.5 %) |

The gate's caps are unchanged (files 20 s, everything 25 s, then the spawn gate), so the start can't move past them.
On a software renderer the warm-up already runs past Go and finishes out of sight, and the few extra programs do too.
On a GPU that finishes the warm-up inside its 8 s, they are part of that wait: about 20 more programs, built in
parallel where the browser can.

**Not reproduced on the range:** the bots' and our muzzle flash variants and bullet streaks seen on St. Jasper's (the
range's rifle and bots drew the warmed variants). Prop holes with the cloud plugin, casings and debris likewise. Left
for a St. Jasper's version of the flow if the owner's capture points at them.

## Left open

- The 308 ms frame on St. Jasper's in Safari: the owner's capture (the procedure in the R03/R04 note).
- Maple Court with the gate waiting for the warm-up (the second run timed out here); its first run's list matches
  St. Jasper's (holes, streaks, splats, flash, pickups, arc beams, prop holes).
