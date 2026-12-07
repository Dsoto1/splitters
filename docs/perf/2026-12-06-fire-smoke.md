# Fire and smoke pass: smoothness and cost (2026-12-06)

docs/LOOK.md, "Fire VFX and smooth smoke". Measured offline on `practice_range` at (0, 0), graphics High,
SwiftShader at 960x540 on a shared 4-core container (no GPU) with other sessions' builds beside it, on a frozen frame
clock (e2e/frameClock.mjs) stepped at 30 and at 60 frames a second. Before: origin/main at 1cb19a835; after: this
branch. Tool: the helper's `measure.mjs` (kept with the session, not in the repo).

## Smoothness

| Scene | What is counted | 30 fps before | after | 60 fps before | after |
|---|---|---|---|---|---|
| A burning oil patch's smoke (3 s) | puffs that changed shape between frames, a second | 32.3 | **0** | 42 | **0** |
| A blast's smoke plume (3 s) | the same | 19.7 | **0** | 25.3 | **0** |
| A smoke grenade's cloud growing | frames the radius stood still | 0 of 68 | 0 of 68 | **69 of 139** | **0 of 139** |
| | largest step in a frame (m) | 0.081 | 0.073 | 0.103 | **0.040** |
| | jerk (largest step over the mean) | 2.59 | 2.25 | 6.26 | **2.39** |
| | puffs popping in or out of sight | 0 | 0 | 0 | 0 |

- At 60 fps the cloud moved every other frame (the match's 30 Hz radius set straight on it, seconds left in tenths);
  it now eases every frame. At 30 fps it already moved every frame; the steps are now evener.
- Lasting places: 12 smoke columns round the camera while it turns a full circle in 6 s start 12 effects before and
  after: in a full turn each column is out of view for well over the 1.5 s view hold, so this scene can't show the hold.
  The hold (a drawn effect keeps its place until another is a fifth nearer; 1.5 s in view after leaving it; prefilled
  when it comes back) is checked by `packages/client/test/lastingFx.test.ts`, and the patches' cap's hold by
  `patchFire.test.ts`. The grenade cloud at 30, 60 and 144 fps: `smokeSmooth.test.ts`.

## Cost

- **Burning patches:** four thin-instanced draws for every patch together (flames, cores, smoke, embers), against three
  before (the cores are new). Flames per fire: at most `map.fire.flames.max` 30 slots (2 per site), 4 cores (the near picture's patch drew 30 tongues and cores, 8 puffs, 6 embers; 44 slots before 2026-12-07's tongues); the cap of
  drawn fires per quality is unchanged. JS per frame: the same loops as before over a few more cards (each flame is
  8 floats, each puff 12); `PatchFires.update` stayed inside the blast pass's figures (docs/perf/2026-12-05-blast-pass.md:
  1.8-3.3 ms a frame for 10 blasts' smoke on this machine).
- **Lasting fires** play through the Godot effect player: fire_05 is 60 particles (its smoke left out), fire_09 30,
  against Flame FX's basic fires' 32. The places per graphics quality are unchanged, so the worst case is the same
  number of fires, each up to about twice the particles of the old basic fire for zones, traps and braziers, and fewer
  for vehicles, wrecks and torches.
- **Shaders:** two new port materials (flame, core), compiled once on the first fire; the burning patches' cards
  compile their two new branches with the rest at the first patch.
- **Explosion start (its 40 ms gate):** unchanged: no blast effect, layer or explosion-start code changed, and Impact VFX
  was not brought in.
- Pack size: `vfx/fire_vfx.json` 11.6 KB (2 of 32 effects).

## Pictures

docs/pictures/fire-smoke-{before,after}-*.jpg: St. Jasper's (`st_johns`) at (-110, -128), deviceScaleFactor 2, Reduce
flashing on: an oil patch 1.6 s after it was lit, near (4.5 m) and mid (12 m), its smoke; the troop buggy burning and
its wreck; after only, a grenade's smoke 2.5 s on. (The dark disc above the vehicle in both is the wreck smoke's far
puffs against the sky, there before this pass.)
