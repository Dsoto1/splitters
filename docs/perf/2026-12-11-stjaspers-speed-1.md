# St. Jasper's speed, first cuts (2026-12-11)

Branch `wip/core-feel-speed-1`, built on `wip/split-screen-2`'s green commit (79406050) because the cuts touch
`view.ts` by one line and sit beside its seats. Part of the core-feel pass (docs/core-feel/2026-12-11-review.md,
section 7: the owner's goal is 60 fps at High with 64 players, by fewer draws, a cheaper draw and a smaller fixed part).

## What changed
- **Pickups** (`game/pickupBatch.ts`): a pickup's spin and bob is copied to the graphics card every frame only within
  40 m of an eye (scaled by scope zoom); to 120 m every 3rd frame, beyond every 8th, staggered so the work is spread.
  A pickup taken or returned shows at once. The batch's bounds are refreshed on a change or every 30 frames.
- **Water mirror** (`game/waterVisuals.ts`): the mirror picture is drawn only while its water is inside a camera's
  view and within reach (six times the water's longer side, at least 80 m). On St. Jasper's the mirrored water is the
  indoor pool; it was drawn every frame from anywhere on the map.
- **Light shafts** (`game/skyEffects.ts`): the occluder picture takes only what can cover the sun: the sphere test
  first, then the world box against the line to the sun, and no shadow-only stand-ins.
- **A gate** (`pnpm perf:stjaspers`, CI's perf check `stjaspers`): St. Jasper's at High with 64 players must stay at
  or under 650 draw calls, spread and clumped (`PERF_MAX_SPREAD_DRAWS` is new in tools/perf/perf96.mjs).
- **Tools**: `PROF_NODRAW=1 node tools/perf/match-profile.mjs` (script cost with drawing switched off, so a machine
  without a graphics card can rank the script work); `tools/perf/mirror-probe.mjs` (frames the mirror is drawn at 8 headings).

## Measured (headless, no graphics card: counts only, no frame rates)
perf96, St. Jasper's, 64 players, High, by picture (draw calls a frame). The test's view differs run to run (the main
picture alone moved between 266 and 434 across three runs of nearly the same code), so only the per-picture figures
are compared; whole-frame totals from single runs are not a fair before and after.

| picture | main 6ed87761 | this branch |
|---|---|---|
| light shafts' occluders (spread / clump) | 85 / 99 | 26 / 31 in one run, 1 / 1 in another |
| water mirror | 43 / 43 | 0 away from the pool or facing away; 43 beside it, facing it |

Mirror probe, 25 m from the pool: drawn at headings 0, 45 and 315 degrees, not at 90 to 270 (before: all 8).

Not yet shown by a picture: shafts still blocked by a tree or wall standing between the eye and the sun (the unit
test covers the choice of occluders; `tools/perf/shafts-probe.mjs` takes sun-facing pictures at the spawn, where
nothing stands in the way).

A real frame rate needs the owner's recording after this lands. By the 12-11 recording's model (about 0.031 ms a
draw), 60 to 140 fewer draws near no water is 2 to 4 ms of a 34 ms frame: a first step, not the goal.

## Not in this branch
The materials that pile up in a match (splats, flashes, blasts: lane A's files, after `wip/far-blasts`), characters
left out of the extra pictures, the per-draw binding cost, the shadow list, and the hands-on-guns regression.
