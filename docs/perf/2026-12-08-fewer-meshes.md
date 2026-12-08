# Fewer live meshes in a fight (2026-12-08)

Lane B's part of the big-battles work (docs/perf/2026-12-07-big-battles.md, "Next steps" 4; the owner, 2026-12-08: the
game itself to play better). Babylon walks every switched-on mesh each frame (world matrix, bounds test, the choice of
what the camera draws: "mesh evaluation" in the frame split, about 10 ms a frame on St. Jasper's), and a fight added
many small meshes of its own: a smoke grenade's cloud was 22 camera-facing planes, every glass shard, every debris
chunk (an `InstancedMesh`: one draw, but still one entry each in the walk) and every spent case a mesh. Branch
`wip/perf-fewer-meshes`; engine-wide, nothing per map, no map file changed.

## What moved to thin instances

| Piece | Before | After |
|---|---|---|
| A smoke grenade's cloud (`arsenalVisuals.ts` ZoneVisuals) | 22 planes, each a billboard under the cloud's root | one plane mesh a cloud, 22 thin instances. Each puff's matrix is worked out as Babylon worked out the billboard's (`smokePuffMatrix`: its size, breath and spin, then the root's scale and place, then turned to the camera; a billboard keeps its parent's scale and place but not its turn), once a frame as the frame's meshes are picked (`onBeforeActiveMeshesEvaluation`, the camera drawing it). Same material, same fade (`visibility`), same fog inside |
| Glass shards (`view.ts` glassShards) | a box mesh each | one unit shard a glass tint (`game/thinBatch.ts` ThinBatch), each shard its width and length as scale; written back to front from the eye every frame, the order the transparent pass gave them as meshes |
| Debris chunks (`view.ts` debris) | an instance each of one white box, coloured per instance | thin instances of the same box, the same colour per instance (`color`) |
| Spent cases (`view.ts` throwCasing) | a cylinder mesh each | thin instances of one brass case, each its size as scale |

`ThinBatch` pieces are placed like meshes (`position`, `rotationQuaternion` or `rotation`, `scaling`, `dispose()`), so
the physics bodies, the canned arcs, the fade at the end of their life and the caps (`DEBRIS_MAX` 160, the 40 shared
pieces) move them exactly as before; the batch writes the matrices once a frame (`GameView.render`, before
`scene.render`) and its bounds round them (culled, and sorted against other see-through meshes, where they are). An
empty batch is switched off. Shadows: what cast before casts now (debris and cases, opaque, as one caster each kind);
shards and smoke cast none (see-through and unlit, as before), shards still catch shadows.

## Measured

`tools/perf/crowd-cost.mjs` (480 x 270, High, 40 s warm-up, 30 s; this container draws with SwiftShader, so compare
counts and the script's own parts, not frame rates), the build of origin/main a4765f7bf ("before") and this branch
("after"), one after the other. crowd-cost now prints the active meshes by their root's name and the pieces drawn
(`smokePuffs` in `smokeMeshes`, `shards` in `shardMeshes`); `CROWD_FX=<n>` (with `sim=main`) lays n smoke clouds round
the player at the start and half-way and breaks the n nearest panes every 5 s, the same in both builds.

**The same fight's pieces on cue** (St. Jasper's CTF, 57 bots, `CROWD_FX=8`): 176 puffs and up to 224 shards in both.

| | before | after | |
|---|---|---|---|
| Smoke: meshes for its puffs | 176 | **8** | |
| Shards: meshes (peak) | 224 | **1** | |
| Scene meshes / switched on (avg) | 3,405 / 2,124 | 3,070 / 1,796 | -15 % switched on |
| Active meshes (peak) | 831 | 654 | |
| Draw calls (avg) | 492 | **374** | -24 % |
| Mesh evaluation (ms a frame) | 8.33 | **6.12** | -27 % |
| Render, our script's part (ms a frame) | 44.2 | 34.4 | -22 % |
| js (ms a frame) | 36.4 | 28.0 | |

**Ordinary fights** (two different matches each, so the fight differs; the counts say what the pieces cost):

| Scene | | smoke puffs in meshes | shards in meshes | debris | switched-on meshes | scene meshes | draws | mesh evaluation (ms) |
|---|---|---|---|---|---|---|---|---|
| St. Jasper's, CTF 57 | before | 118 in 118 (peak 198) | 55 in 55 (peak 139) | 55 | 2,185 | 4,927 | 537 | 10.25 |
| | after | 186 in 8.5 (peak 220 in 10) | 105 in 1 (peak 206) | 113 | 2,033 | 4,575 | 513 | 10.59 |
| Pantry Raid (small), TDM 40 | before | - | - | 82 | 599 | 2,329 | 342 | 3.84 |
| | after | - | - | 45 | 507 | 2,008 | 317 | 3.60 |
| Frost Basin x4 (stress), TDM 60 | before | 22 in 22 (peak 66) | - | 116 | 1,036 | 1,993 | 466 | 5.25 |
| | after | 16 in 0.7 (peak 66 in 3) | - | 97 | 916 | 1,781 | 485 | 4.48 |

The St. Jasper's "after" match happened to be the heavier fight (frames 1.53 s against 1.27, effects 34 ms against 26,
1.6x the smoke and 2x the shards on screen), and still switched on 150 fewer meshes and drew 24 fewer calls; its mesh
evaluation stayed level with the lighter "before" fight's. In the Pantry Raid fight's last sample before, 79 of the 301
active meshes were debris chunks (now one). The fixed-scene table above is the like-for-like measure: a fight's smoke
and glass alone cost about 2 ms of mesh evaluation and 120 draws a frame on St. Jasper's, now gone.

## What else a big fight has many of (not changed here)

From the active meshes by root (crowd-cost), the largest kinds left in a fight:

- **Godot effects' parts** (`gv_*`: `godotVfx.ts`, lane A): in the Pantry Raid fight's sample, 25 `gv_Flame`, 15
  `gv_Impact`, 10 `gv_Bits` and 10 `gv_BitsTrail`, 8 `gv_Smoke`, 7 `gv_MeshInstance`, 6 `gv_Glow` and more: well over a
  hundred meshes, the largest share of a fight's active meshes; in the stress scene 16 each of seven part kinds. Each
  effect playing is several meshes; pooling or batching them is lane A's (`wip/perf-battles-4` is in that file).
- **Scorch splats** (`splat_scorch`, `splatDecals.ts`, lane A's fix batch): 14 in Pantry Raid's sample, 21 in the
  stress scene's, each its own mesh (blood 3). Reported, not changed.
- **Impact puffs** (`puff`, `impactVisuals.ts` puff: pooled meshes, a material per colour, each its own `visibility`):
  26 in the stress scene. A batch would need a per-instance alpha in place of `visibility`; left for lane A's effects
  work, which has `impactVisuals.ts` in its claims.

## Pictures

`tools/perf/fx-shots.mjs` (new): an offline St. Jasper's match with no bots (`?test=1&sim=main`), the player put beside
a window with a roof on one side, Math.random seeded before each piece starts; a window broken from outdoors and from
indoors (the shards' physics held after five 30th-of-a-second steps and the shards kept young until the picture, since
a frame here takes seconds), a smoke grenade's cloud from 9 m and from inside it, and (`FX_WHAT=chunks`) a crate's
debris and spent cases in front; by day and by night (the map's time set to 22:00, served in place of its file), at
Low, Medium and High. Side by side, before | after: `docs/pictures/fewer-meshes-{day,night}-{low,medium,high}-{window-out,window-in,smoke-out,smoke-in}.jpg`
and `docs/pictures/fewer-meshes-{day,night}-{low,high}-chunks.jpg`.

What I saw (looked at, every pair): the shards are the same pale see-through panes in the same tint, lit and shaded
alike (darker and more glinting on High, flatter on Low, bluish at night), drawn over the interior and the trees the same
way from both sides; they fall in a slightly different spread (the same seeded throw, the physics stepping with the
page's frames). The smoke cloud is the same grey mass with the same soft edge, as dark at night, and from inside the
same grey fog at every quality. Debris chunks keep their colour and shading and cast their shadows; the cases are the
same brass. Nothing is brighter, nothing flickers: Reduce flashing has nothing new to calm (none of these pieces read it,
and none changed how it looks).

## Tests

`packages/client/test/smokePuffs.test.ts`: every puff's matrix equals Babylon's own world matrix for the old billboard
plane under the old root, for three cameras, times and sizes, in a left- and a right-handed scene; a cloud is one mesh
of 22 instances, faded as it thins, written for the camera as the frame's meshes are picked, its bounds round the cloud,
gone with the cloud. `packages/client/test/thinBatch.test.ts`: a piece's matrix gives the same corners as a mesh of its
size placed the same; off when empty, removal keeps the rest, growth past the first buffer, back-to-front order, colours
per piece and turns from yaw, pitch and roll. e2e `physicsfx` (glass) counts the live shards through
`GameView.glassShardsLive()`.
