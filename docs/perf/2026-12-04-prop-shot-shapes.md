# Bullets hit props by one shared shape per model: built and measured (2026-12-04)

QUEUE Features, "Bullets hit detailed props by their real shape: one shared shape per model" (owner split 2026-12-04,
lane B). The "cheaper way" of docs/perf/2026-12-04-prop-trimesh-check.md, built. Limits from that check: about 1 ms a
tick and about 50 MB of host memory.

**Result: within both limits.** St. Jasper's takes about 5–8 MB of host memory for its shot shapes (100 model files,
65,594 triangles) and the tick time is unchanged within measuring noise. Frost Basin: under 0.1 MB.

## How it works

- `packages/shared/src/sim/propShotShapes.ts`: one query-only Rapier trimesh per prop **model file** (kit variants are
  files of their own), level of detail 0 (nodes or meshes with `extras.lod` ≥ 1 left out), node transforms and
  quantized positions applied, x mirrored as Babylon draws every glTF (checked: on 217 of 218 props with collision
  parts, the mirrored triangles fit their `boxes` better). The shapes live in a Rapier world of their own that never
  steps; each is tested directly (`Collider.castRayAndGetNormal`), so they cost nothing in the level's broad phase.
- `PhysicsWorld.usePropShots(shapes, map)`: the shot queries (`raycastHit`, `raycastNormal`, `raycastHitPast`,
  `shotLine`, `botShotHit`, `botShotLine`) cast as before. When the first thing struck is a prop's box, the ray is
  clipped to the box, moved into the placement's frame (position, yaw and scale undone) and tested against its
  model's shape; the cast then goes on past that box (only nearer hits count) until something nearer than the best
  triangle hit stops it, or nothing does. So a ray through a gap reaches the wall, the next prop or the player behind
  it, in order by distance. Hits are clipped to the box: a prop never stops a round where its box did not.
- Boxes merged end to end (`mergeBoxes`, now keeping which boxes it merged) are tested prop by prop. A collider merged
  from a prop's box and something else keeps its box. Breakable props (the scenario's colliders) are registered too.
- Movement, sight lines, the navmesh, `raycastWorld` and the other probes keep the boxes.
- Where a round comes out (`Match.exitPoint`, penetration) uses `raycastHitFromInside`: a probe that starts inside a
  prop's box counts as struck there, so a prop too thick to probe through stays solid as before.
- Who builds them: the dedicated server and the bench read the files from `packages/client/dist` or `public`
  (`packages/server/src/propMeshes.ts`) as the match is made (about 0.2 s on St. Jasper's). In the browser nothing is
  fetched and nothing waits: the match session taps its ModelLibrary's loads (`game/propShotModels.ts`) and hands each
  prop and kit model it loads for drawing (level 0, as drawn) to `game/propShotMeshes.ts`; the host's match (in its worker, by a `propshape` message from LocalTransport; or on the
  page) and your shots' prediction add each model's shape as it arrives (`PhysicsWorld.refreshPropShots`), boxes until
  then. A model that never loads stays a box. On the page both switch in the same call; with the match in its worker
  the host switches a few milliseconds after your prediction, and the host's impact events place the marks either way.
  (The first build fetched the files before the match started: the `ipad` flow's deliberately broken first request
  went to that fetch instead of the renderer, and MapMaker's Test was ready 10.4 s on CI, over its 10 s gate. Now the
  `ipad` flow passes and Test is ready in 4.6 s here, `pnpm perf:mapmaker` on St. Jasper's. The second build hooked `content/models.ts`, which the menu loads, and pulled
  the physics onto the menu bundle; now `content/models.ts` is untouched and the menu bundle is 809.9 kB gzip, as on main.)
- "Lag-compensated" shots: props never move, so rewinding (players only) is unaffected; `raycastHitPast` (the round
  going on through an open vehicle's hull) tests props by shape like the rest.

## Method

As the first check: from `packages/server`, Node with `--expose-gc`, on this container's 4-core Xeon (a busy box:
see the noise note).

- **Memory**: each map's model files read and parsed first, GC, RSS; then the shapes world built and attached, GC,
  RSS again (the difference is Rapier's copies and BVHs plus the per-collider part records), twice per map.
- **Rays**: a 96-bot Team Deathmatch (48 v 48, as `pnpm bench:96`), 10 s warm-up then 20 s recorded with the shapes
  on, every shot query the host made recorded (`raycastHit`, `raycastHitPast`, `raycastNormal`, `botShotHit`;
  `shotLine` and `botShotLine` go through them), then replayed against the same world with the shapes and with boxes
  only, best of 5.
- **Bench**: `pnpm bench 96 30 maps/frost_basin.json --mode=core.tdm` with and without `--prop-boxes` (new flag: the
  old boxes).

## Numbers

| | St. Jasper's (`st_johns`) | Frost Basin |
|---|---|---|
| Model files / triangles in the shapes | 100 / 65,594 | 15 / 4,840 |
| Colliders tested by shape (static + breakable) | 5,155 | 222 |
| **Host memory for the shapes (RSS, two runs)** | **5.4 / 7.6 MB** (heap 3.0 MB of it) | < 0.1 MB |
| Build (parse already done) / with reading and parsing the files | 68–109 ms / ~170–190 ms | 5 ms / 16 ms |
| Shot queries a tick, 96 bots: average / p95 / worst tick | 11.8 / 0 / 8,524 | 24 / 49 / 1,275 |
| Ray time, shapes / boxes (two replays) | 2.25 / 1.80 µs, then 2.17 / 3.18 µs | 1.37 / 1.48 µs, then 1.67 / 1.48 µs |
| **Added time a tick, average / p95** | **0.005 / 0.0001 ms** (second replay −0.012 / 0.0001) | **−0.003 / 0.006 ms** (second 0.005 / 0.029) |
| Worst tick, shapes / boxes | 15.1 / 14.5 ms, then 18.6 / 26.7 ms | 2.1 / 2.4 ms, then 3.0 / 2.0 ms |
| Recorded shot queries whose first hit is a prop's box / of them through a gap | 2 / 1 | 3 / 2 |
| `bench 96 30` Frost Basin, avg tick, shapes / `--prop-boxes` | | 7.50 / 6.85 ms |

Noise: the same replay of boxes alone took 1.80 then 3.18 µs a ray, and in the bench every part of the tick that never
casts a shot (character moves, snapshots, bot paths: the same 1,941 path queries both runs) was 7–10% slower in the
first run, as was the total; combat (firing, bullets) was 0.92 vs 0.88 ms. The differences are the box's load, not the
change. What the change adds is bounded by how rarely a shot's first hit is a prop's box: 2–3 rays in 20 s of a
96-bot match, a few microseconds each. A ray that strikes no prop box pays one map lookup.

The worst ticks are the same bursts of thousands of queries as before; they cost the same either way.

## Pictures

`docs/pictures/prop-shots-{school-desks,mess-table,stair-rail}-{before,after}.jpg`, St. Jasper's (SwiftShader): a fan
of 117 shots from a shooter's eye at the prop (thin white lines from the left), each drawn where the host's shot query
stops it: yellow with boxes (`raycastBoxes`, the old rule: a flat sheet on the box's face, in the air in front of the
chairs and under the tables), red with the shared shapes (`raycastHit`: on desk tops, chair backs and legs, and through
the gaps onto the floor behind). The dots are drawn over the picture without depth. The stair rail already collided as
many small boxes, so it changes little. The pictures show the shot queries, not bullet-hole decals.
