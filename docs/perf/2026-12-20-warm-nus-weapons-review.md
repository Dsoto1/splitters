# WARM-NUS, the weapons side: effect meshes whose program depends on mesh state

Lane B weapons session, 2026-12-20, for the perf session's WARM-NUS (`wip/fix-warm-nus`). Read-only review of
main 9b987c761, no code. The lead asked (20:30 UTC) for every pooled impact or muzzle effect mesh whose shader
variant can differ by mesh state (non-uniform scaling, plugins, instances) and isn't warmed in both states.

## How the defines are chosen (Babylon 9.32, node_modules)

- **StandardMaterial / PBR.** `NONUNIFORMSCALING` is `mesh.nonUniformScaling` (materialHelper.functions.js:593). A
  node sets it in `computeWorldMatrix` from its own scaling, or inherits it from a parent's flag
  (transformNode.pure.js:1125–1136). `isNonUniformWithinEpsilon` compares absolute values, so glTF's `(1, 1, -1)`
  root counts as uniform.
- **Instances.** An `InstancedMesh` is drawn through its source mesh (`_effectiveMesh`). The define is the
  source's, whatever each instance's scaling is.
- **ShaderMaterial** (the pack's muzzle rig, every GodotVfx effect). It has no `NONUNIFORMSCALING` at all. Its
  mesh-state defines are only `INSTANCES` / `THIN_INSTANCES` / `INSTANCESCOLOR`, `VERTEXCOLOR` (with a colour
  attribute) and `FOG` (`mesh.applyFog` with scene fog, the same for the whole match).
- **The flash lights** (flashLights.ts) live in the map's clustered light container. By design they change no
  material's shader, so lights in range are not a mesh state here.

## Not warmed in both states: two, both under the first-person view root

Both are children of `viewRoot` → `opticRoot`. `opticRoot` is scaled `(picture, picture, 1)` off the optic
(view.ts:4563) and `(squash × lens, squash × lens, 1)` on it (view.ts:1438).
- **At the hip** a gun with the gun lens (gunLens.ts: `GUN_LENS` ≈ 1.35, every gun except melee, shields and
  mounted guns) has `picture` ≈ 1.35, so **everything under the view root is NONUNIFORMSCALING**.
- **At full aim on iron sights** with no sight picture, `picture` eases to exactly 1: **uniform**.
- Melee weapons, shields and mounted guns are always uniform.
- On an optic it is non-uniform unless squash × lens comes to 1.

So both states occur in ordinary play, and the warm-up draws each of these in one only.

1. **Your own first-person gun** (the held viewmodel; not a pooled effect, but on the weapons side).
   - The warm-up's view copies (`prewarm_gun_<i>_view`, view.ts ~2442; `prewarm_later_<i>_view`, ~2362) are
     parented to `viewRoot`. They get whatever state `opticRoot` is in during the warm-up: at the hip with a lens
     gun that is the non-uniform one.
   - The **uniform variant of each held-gun material's program is never warmed**. The first full aim down iron
     sights (a pistol, an SMG) builds it mid-fight; or the other way round, if the warm-up ran with a melee
     weapon or mounted gun in hand.
   - One program per distinct define set of the held guns' materials (PBR/Standard with their maps), not one per
     gun.
   - warmvariants doesn't catch it: it never aims.
2. **Your own star flash** (`muzzleFlash<tag>` and `muzzleFlash2`: StandardMaterial, emissive, unlit).
   - Parented to `viewRoot` (view.ts:4664 on its first flash for seat 0, at creation for other seats ~1705;
     4316 for the pair). So it is non-uniform at the hip.
   - Its warm-up is `warmStarFlash(scene, stage, …)` (view.ts:6952, muzzleVisuals.ts:77). It is drawn on the warm
     stage with uniform scale (`setAll(0.002)`), so only the uniform program is built. That is also the program
     the far remote star uses: no parent, its world position copied each frame (`followFlash`), uniform
     `kickFlash`.
   - Your own star shows on **every railgun shot** (`starFlash = true`, view.ts:4171), on **any gun without a
     pack effect** (`muzzleEffectFor` null), and on the **Battle Axe's barrel before the pack has loaded**. The first
     such shot at the hip builds the non-uniform program.
   - warmvariants doesn't catch it: it fires the rifle and the Arc Caster, both with the pack rig.

Smallest failing cases for perf's flow, measured with warmvariants' own program tap after the gate:
- **(1)** With a pistol, set `aimAt` to 1, wait for full aim (iron sights, no optic), then 10 frames: expect no
  new program. Today I expect a PBR/Standard program differing only by `NONUNIFORMSCALING`.
- **(2)** Give the railgun and fire once at the hip: expect no new program. Today I expect the star's
  StandardMaterial with `NONUNIFORMSCALING`.
- I have not run either: these are predictions from the code, for perf to confirm.

Possible warm-ups, perf's choice:
- Draw each view copy once at `opticRoot` (1, 1, 1) and once at (1.35, 1.35, 1): two frames, or a second copy
  under a plain sibling of `opticRoot` with the camera parent and its scaling fixed.
- Put a second warm star under `viewRoot`, with renderingGroupId 1 as the real one has. Its `NONUNIFORMSCALING`
  then follows `opticRoot` the same way.

## Checked, no gap

| mesh | why it doesn't vary, or is warmed in the state play uses |
|---|---|
| Pack muzzle rig (`MuzzleFlashRig` pieces, yours and remote) | ShaderMaterial: no NUS define. Pieces are plain meshes (`pieceOf`), never instanced; FOG is the same for the whole match. Its non-uniform blade scaling `(1, w, h)` changes nothing. |
| Far remote star (`<avatar>_flash`) | No parent and uniform `kickFlash`, the same as `warmStarFlash`'s stage copy. |
| Sparks, chips, dust (impactVisuals pools) | Instances: the source decides. Sources are uniform (`prepareSource`: `setAll(0)`). Warmed instanced by `MeshPool.warm` (impactVisuals.ts:703). Chips' non-uniform instance scaling changes nothing. |
| Bullet streaks | Instances of `bulletStreak` (source uniform, scale 0). Instance scaling `(1, 1, len)` changes nothing. warmvariants step 1 fires the rifle and its program tap stays clean on main. |
| Level holes; block and prop holes | Thin instances. The level's and a prop look's are drawn by `warmDraw`. Block bodies are built at size (`CreateBox` with width/height/depth, scenarioVisuals.ts ~1531), and a prop's scale is one number (map `scale`), so a hole mesh parented to either is uniform, like the warm disc. |
| Puffs | WARM-NUS's own subject (perf's claim). |
| GodotVfx effects (impacts, blasts, accents) | ShaderMaterials on thin-instanced meshes; the warm-up plays each effect out of sight as a fight does (`vfx.warm`). |
| Muzzle lights | Clustered container: no shader change by design (flashLights.ts header). |

## Evidence: built in play? (main 9b987c761, local, lead's 20:50 ask)

warmvariants on a fresh build of main 9b987c761, with a temporary print after the warm-up settles (not committed:
docs/verify/2026-12-20-warm-nus-weapons/nusprobe.patch). The print uses the flow's own program tap
(`__warmTap.made`): a program built after the warm-up is "built in play". Run 2 passed in 71 s
(run2.txt). Run 1's aim step didn't aim (`buttons: 8` without `zoom: true`), so only its railgun case counts
(run1.txt).

| case | state in play | built in play | program |
|---|---|---|---|
| Baseline: pistol held at the hip, 30 frames | opticRoot (1.351, 1.351, 1), gun NUS on, like the warm-up | **no** | none |
| (a) Pistol at full iron-sight aim (`__autoInput = {buttons: 8, zoom: true}`) | opticRoot (1, 1, 1), gun NUS **off** | **no** | none |
| (b) Railgun fired from the hip | own star `muzzleFlash` on, NUS on, parent `viewRoot` | **yes** (both runs) | `default` + NONUNIFORMSCALING, users `muzzleFlash \| muzzleFlashMat` |
| (b) same shot, run 1 only | — | **yes, once** (not in run 2) | `scopeGlint+scopeGlint`, no program of these shaders before the fight, users `scopeGlint_2 \| scopeGlint` |

So **gap 2 is real** and **gap 1 doesn't reproduce**: the uniform variant of the held gun's material is already
built before the fight (probably by a world copy with the same defines). Gap 1 is worth at most a guard case, not
a fix. The scope glint is a third, intermittent case: the railgun's scope glint can reach its first draw in the
fight (it was seen once in two runs; the trigger is not named).

## Checked after writing, no gap

- **First-person arms**: parented to the camera, not `viewRoot`; the root is scaled uniformly
  (`scaling.setAll(scale)`, firstPersonArms.ts:28; view.ts:4063).
- **Casing and debris thin batches**: the ThinBatch base meshes have no parent (view.ts:6925, 6968) and draw thin
  instances. The source state decides, and it is uniform.

## Not checked

- **Clip-plane passes** (water reflections): these are a render-pass state, not a mesh state, so they were left out.

## Who writes the failing cases

Perf is the only writer of warmvariants. Cases that fail on main: the railgun hip star (`default`
+NONUNIFORMSCALING). Optional: a guard case for full aim, and the scope glint if it can be made to happen
every time.

## The fix (WARM-NUS-STAR, 21:55 UTC)
On `wip/fix-warm-nus`: dc033f83b (failing unit: the own star warmed under the hip view root's scaling builds the
non-uniform program) and fced21f78 (`warmStarFlash` takes a parent scale; `warmBatches` also warms your own star under
`[GUN_LENS, GUN_LENS, 1]`; the warm piece is gone at the end, nothing visible). Merged with perf's f3fbfd14f: 6d40a60b7.
Local warmvariants, Chromium, one at a time (lines in docs/verify/2026-12-20-warm-nus-weapons/):
- before the fix, 760e62081 (warmnus-e2e-base.txt): the hip check fails, `1: default [+NONUNIFORMSCALING] muzzleFlash`.
- with the fix, twice (warmnus-e2e.txt, warmnus-e2e2.txt): the hip check passes (0), iron sights 0, the whole fight 0.
- Not the fix's: in all three runs the far star at 78–97 m failed with `shots: 0` (the far bot never fired; its
  `noMuzzle` 4–5), and the 6 m rig flash failed in 2 of 3 (0 frames), the base run included. Both are perf's checks
  on this branch's base; they were failing before this change.

## Step 3b: why the far star and the rig failed on the branch (22:50 UTC, lead's question)
Local Chromium, one run at a time, nothing else on the machine (lines: docs/verify/2026-12-20-warm-nus-weapons/3b-*.txt).
- Plain main 9b987c761: 3/3 pass (~107 s); the far star at 78 m `shots 1` within 25 frames.
- FAR-DIST-PRINT 5a5f73bea alone: 2/2 pass (~105 s); the print says the far bot holds `core.pistol`.
- With perf's hip step (760e62081 and on top): the far star failed 3/3 and the rig 2/3; when it passed, the far star took 551 frames.
- **Cause:** at `holdBots` on main, both bots carry knife and pistol only (2/2 runs, print added locally). On the branch, the
  WARM-NUS block runs **before** `holdBots`, and in those few extra seconds bot[1] picks up range guns: knife, pistol,
  `core.swarm`, `core.blast_rockets` (inst2). Steps 3 and 3b assume the pistol. The bot then fires rockets at 6 m
  (no pack rig drawn; the blast throws you 18–20 m off your spot, `youOffEye`) and switches guns at 78 m
  (`shots 0`, `noMuzzle`). The waits themselves are fast (each hold ~0.5 s, the shot 0.4 s, full aim 0.3 s). The run's
  extra 120–180 s is the rig's 60 s and the far star's 90 s waits running out.
- Not machine load and not main. The smallest change (perf's file): run the WARM-NUS block after `holdBots` (or hold the bots before it).
