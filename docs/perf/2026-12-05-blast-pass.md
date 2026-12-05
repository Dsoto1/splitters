# Blast pass: cost (2026-12-05)

docs/LOOK.md, "Blasts leave their mark" (game/blastMarks.ts). Measured on Crossroads (`crossroads`), offline, graphics
High, SwiftShader at 960x540 on a shared 4-core 2.1 GHz Xeon container (no GPU), with other sessions' builds and tests
running beside it. The JS numbers are this slow CPU's; a desktop's are several times smaller. Frame times here (1.3-1.6
s a frame in software) can't show the drawing, so that side is given by construction. Tool: the helper's
`blastperf.mjs`: 10 blasts of radius 3, 2.5 s apart, every third an incendiary; `BlastMarks.stats`, `Splats.stats`,
`PatchFires.stats`.

**Laying a blast's marks (JS, once, as it goes off).**

| | two runs |
|---|---|
| a blast, mean | 44-58 ms |
| a blast, worst (the first: a big mesh's triangle grid) | 118-215 ms |
| of which the scorch decals | 33-46 ms a blast (19 splats for 10 blasts: the ground's, a wall's, the incendiaries' patches) |
| the rest (rays, debris bodies, puffs, plume and ring set up) | about 10 ms a blast |
| shaders built by the first blast | 0-1 (one plain material, most likely a new debris colour's) |

- The scorch is the cost: a 5-6 m decal clipped from the triangles under it (Splats.land, docs/perf/2026-12-05-wrapped-splats.md).
- Walls' scorches are `optional`, so at most a few splats are built a frame (Splats' OPTIONAL_PER_FRAME). A blast by
  several walls doesn't build them all at once.
- Left for later: a real GPU's numbers. If one blast's decals show as a hitch on the owner's machines, the walls'
  scorches can wait for idle frames, as the triangle grids do.

**Every frame while it smokes (JS, `PatchFires.update`, the plumes and rings in it).**
- 10 blasts' smoke together (16 plumes and rings, 132-184 puffs, 6 small fires drawn with 60 flames): 1.8-3.3 ms a
  frame, worst 2.8-7.4 ms.
- One blast alone: well under 1 ms.
- A plume gives off puffs for 5 s, and each lives 4.5-7 s. A dust ring is gone in 1.3 s.

**The mass-casualty check (`pnpm perf:mass`, frost_basin Medium, 48 bots, 20 killed by one radius-6 blast).** Run
here with each part timed: the worst frame's ragdoll work 25.5 ms (budget 120; branches before this one: 9-36 ms in
CI). Of the blast's own parts, laying its marks took 22.5 ms (in the explosion, outside that measure), the debris
bodies 1.4 ms, and the smoke and fires' update at most 5.9 ms a frame. The first CI run read 784 ms in one frame
while that runner drew 0.2 frames a second (the budget job beside it, 2.7-4.8 s frames); the re-run read 63.5 ms.

**Drawing.**
- The plumes and rings share the burning patches' smoke cards: no new draw, one thin-instanced draw for all smoke.
- Each scorch is one draw a piece, like every splat, within the splats' cap (48).
- Debris chunks are small boxes on the effects physics, as a breaking crate's (9-11 a blast, gone after a while).
- The bend of plants is a few lines in the environment's wind shader (one more vec4 uniform). No CPU work per plant,
  no new shader at run time: the uniform is there from load.
- A blast's fire light is one of the burning patches' pooled lights, in the map's clustered light container. It
  rebuilds no shader.

A real-GPU recording of a fight full of grenades (the owner's M1 Pro, an iPad on Medium) is still wanted
(docs/TECH_ROADMAP.md, Risks: "No GPU in CI").
