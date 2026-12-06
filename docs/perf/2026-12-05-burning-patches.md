# Burning patches: cost (2026-12-05)

docs/LOOK.md, "Burning patches" (game/patchFire.ts, game/fireSpread.ts). Measured on Crossroads (`crossroads`),
offline, graphics High, SwiftShader at 960x540 on a shared 4-core 2.1 GHz Xeon container (no GPU) with other sessions'
builds and tests running beside it. The JS numbers are this slow CPU's, and a desktop's are several times smaller. Frame
times here (1.1-1.7 s a frame in software, swinging with the other load) can't show a fire's GPU cost, so the drawing
side is given by construction. Tool: the helper's `perf.mjs` (fires laid 3.2 m apart in front of the player, radius
1.4 m, `PatchFires.stats`).

**Every frame (JS, `PatchFires.update`).**

| fires burning | drawn with flames | flames | smoke puffs | embers | lights | JS a frame (mean) | worst frame |
|---|---|---|---|---|---|---|---|
| 0 | 0 | 0 | 0 | 0 | 0 | 0 (returns at once) | 0 |
| 1 | 1 | 22-24 | 5-8 | 4-7 | 1 | 0.43-0.49 ms | 0.8 ms |
| 4 | 4 | 89-94 | 28-36 | 23-27 | 2 | 0.87-0.93 ms | 1.6-2.5 ms |
| 8 | 6 (the High cap) | 140-143 | 42-54 | 36-39 | 2 | 1.2-1.3 ms | 2.0-2.3 ms |

It's per-card arithmetic into three typed buffers: a flame's sway, a puff's drift, an ember's wobble. Past the cap, a
fire only glows. While a fire spreads or dies, its glow mask (48 x 48 texels) is redrawn every frame; at a steady burn,
every 120 ms.

**Drawing.**
- All fires' cards take three draws together: flames, smoke and embers, each one thin-instanced mesh with one buffer.
  At the High cap (6 fires) that's at most about 150 flames, 60 puffs and 40 embers, all small alpha-blended quads that
  fade out near the camera.
- A fire's glow is one more draw per piece of its decal: one on flat ground, two on a road over the ground.
- The patch under it repaints its material's numbers each frame while it burns, as a fading splat already does.
- No shadows.

**The light: no shader rebuilds.**
- The fire lights (High 2, Medium 1, Low none) go in the map's clustered light container, with its lamps. The lamps'
  tile mask is sized with room for them.
- First version: a plain scene PointLight made at the first fire. That fire rebuilt every lit material's shader: the
  worst frame in the 6 s after it was 11.4 s, against a 1.1 s median. The frozen static materials never saw the light
  at all.
- In the container: the first fire built only its own three card shaders (counted from the engine's compiled effects,
  once the map's own had settled). Those are now built while the match loads (`PatchFires.warm`), so the first fire of
  a fight builds none (0 counted).

**First fire.** The worst frame in the 6 s after it: 2.5 s, the same as the p95 of the frames with no fire (2.5 s); it was 11.4 s with a scene light.

A real-GPU recording of a fight with several molotovs (the owner's M1 Pro, an iPad on Medium) is still wanted
(docs/TECH_ROADMAP.md, Risks: "No GPU in CI").
