# Wrapped splats: cost (2026-12-05)

docs/LOOK.md, "Splats" (game/splatDecals.ts). Splats became mesh decals clipped from the drawn world where they land,
built once on landing. Measured on St. Jasper's (`st_johns`, 3,161 scene meshes in the match), offline, SwiftShader at
960x540 on a shared 4-core 2.1 GHz Xeon container (no GPU): the JS numbers are this slow CPU's, a desktop's are several
times smaller; the GPU side is by construction.

**Building one (JS, once, on landing).** 60 splats laid round the player's spawn (every third an oil patch 3.7 m
across, the rest blood pools 1.4 m across; tools: the helper's `perf.mjs`, `Splats.stats`):

| | per splat |
|---|---|
| median | 3.9 ms |
| mean | 8.2 ms |
| max | 100 ms (the first splat on a big mesh before its triangle grid was made) |
| gathering the triangles near it | 6.9 ms mean (meshes whose box meets the splat's: 14 a splat on average) |
| clipping the decal (CreateDecal) | 0.65 ms mean (63 triangles gathered a splat on average, 234 at most) |
| its material | 0.27 ms mean (made with the scene's dirty walk skipped, content/freshMaterials.ts; reused from splats gone) |

Why it is cheap: CreateDecal walks every triangle of the mesh it is given and allocates per vertex, so a decal is
clipped from a small mesh of the triangles near the splat (splatSurfaces.ts), not from the terrain or a merged level
(67,000 triangles); a big mesh keeps a grid of its triangles by 4 m cell (flat typed arrays), made once in idle moments
a few seconds after loading, one mesh a tick, so a fight's first splats don't pay for it. Before that (first version):
a grid of string keys built on first touch, 105 ms; a new StandardMaterial per piece with the scene-wide dirty walk,
2-16 ms each; a material alpha per fading frame (the same walk every frame of a fade). A spray's small specks are built
at most three a frame (the rest skipped).

**Every frame.** `Splats.update`: 0.012 ms with the splats lying at rest (a splat writes only while it spreads, dries
or fades: its material's numbers, its mesh's visibility; texture coordinates for the 0.25 s spread). No rebuilding.

**Drawing.** One draw per piece, each a few dozen triangles: 36 pieces for 22 splats here (a pool on a road and the
ground under it is two; a splash's drip on a wall one more), so the cap (48) is about 70-80 small draws at worst, alpha
blended, no shadow casting (they receive shadows). Before: blood was one instanced draw per colour and each hazard one
or two discs. Textures: 32 colour (4 looks x 2 forms x 4 variants) and 8 normal maps of 128 px, about 3.5 MB with mips,
drawn in code while the match loads.

A real-GPU recording in a big fight (the owner's M1 Pro, an iPad on Medium) is still wanted before calling the extra
draws free (docs/TECH_ROADMAP.md, Risks: "No GPU in CI").
