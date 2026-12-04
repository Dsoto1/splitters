# Bullets against props' real shape: the short check (2026-12-04)

QUEUE Features, "Bullets hit detailed props by their real shape, if it's an easy win" (owner, 2026-12-04: "bullet hits on props if easy win"). The idea: bullets would test against each solid prop's drawn triangles, using a query-only Rapier trimesh per prop model (LOD 0) on the host. Movement and the navmesh would keep the boxes. The gate before building: if it costs more than about 1 ms a tick or about 50 MB of host memory, stop and report.

**Result: over the memory limit, so it was not built.** Ray time is no problem, about 1 µs a ray, the same as the boxes. But one trimesh collider per placed prop, as specified, takes about **96 MB** on St. Jasper's.

## Method

A scratch script, run from `packages/shared` with Node and `--expose-gc` on a 4-core Xeon at 2.1 GHz:

- **Props.** It took every solid prop with a collision entry (`getProp(model).collision`), the props that collide as boxes today. Environment models (trees, rocks) have their own shapes and were left out.
- **Triangles.** It parsed each model's GLB (`packages/client/public/<file>`, LOD 0): every primitive, node transforms applied, quantized positions decoded.
- **Colliders.** It made one fixed trimesh collider per placement in a Rapier world of its own. Each is moved and turned to the placement, with its scale baked in. That is the simple build: Rapier's JS API copies the vertices and builds a BVH for each collider.
- **Memory.** Process RSS after GC, before and after the world was made.
- **Rays.** A 96-bot Team Deathmatch on each map, 48 v 48 as in `pnpm bench:96`: 10 s of warm-up, then 20 s recorded. It recorded every shot query the host made (`raycastHit`, `raycastHitPast`, `raycastNormal`, `shotLine`) and replayed them against the trimesh world and against a world of the same props' boxes, taking the best of 5 rounds.
- **Sanity check.** A ray straight down onto each placement hits its triangles (St. Jasper's: 858 of 1,116; boxes: 856). The rest are props under a roof or another prop.

## Numbers

| | St. Jasper's (`st_johns`) | Frost Basin |
|---|---|---|
| Solid props with collision / models | 1,116 / 87 (of 1,729 props, 125 models) | 43 / 15 |
| Triangles: the model set / placed | 75,980 / 776,160 | 6,868 / 15,782 |
| **Host memory, one trimesh a placement** | **96 MB** | 2.7 MB |
| Build time | 1.1 s | 0.09 s |
| Shot rays a tick, 96 bots: average / p95 / worst tick | 11.8 / 0 / 8,531 | 24.4 / 48 / 1,396 |
| Ray time, trimesh / boxes | 0.99 / 1.10 µs | 0.91 / 0.91 µs |
| **Added time a tick, average / p95 / worst** | **0.012 / 0 / 8.5 ms** | **0.022 / 0.044 / 1.3 ms** |

The worst ticks are bursts of thousands of shot queries in a single tick, and they cost the same against boxes. They show what a tick can already cost, not something the trimesh adds. So the ray-time limit (about 1 ms a tick) is met easily.

A synthetic check of Rapier's cost per triangle (1,116 colliders of 1,250 triangles each, 1.4 M triangles) used 146 MB, about 105 bytes a triangle. That matches the 96 MB for St. Jasper's 776 k placed triangles.

## A cheaper way, if wanted later (not built)

Most of the memory goes on copies: St. Jasper's places 87 models 1,116 times. **One trimesh per model** costs **9.6 MB** for St. Jasper's (75,980 triangles). It would work like this:

1. The ray is tested against the prop boxes as today.
2. For each prop box the ray passes through, the ray is moved into that prop's model frame (undo the placement's position, yaw and scale).
3. That model's single shared trimesh is tested.

That stays under both limits. It is a bigger change than the "easy win" asked for, though: a second shot path in `PhysicsWorld`, and hits that go through a box but miss the triangles must carry on to whatever is behind. It needs the owner's or the lead's go-ahead.
