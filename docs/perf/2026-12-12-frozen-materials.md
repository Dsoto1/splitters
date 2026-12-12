# More materials frozen (2026-12-12)

Branch `wip/core-feel-speed-2` (on `wip/core-feel-speed-1`). Core-feel pass, speed, "a cheaper draw"
(docs/core-feel/2026-12-11-review.md, section 7).

A frozen material (game/meshSelection.ts `freezeStaticMaterials`) skips working out its shader settings on every draw
and, where the browser uses uniform buffers, most of its uniforms. Until now only the level and the props were frozen.

## Census (`tools/perf/frozen-census.mjs`, St. Jasper's, 64 bots, High, at the spawn)

| | before | after |
|---|---|---|
| meshes the camera draws | 511 | 500 |
| with a frozen material | 113 | 248 |
| worked out on every draw | 398 | 252 |

Now frozen as well (`neverChangesMaterial`): trees and shrubs (`env_`), grass and flowers (`foliage_`), paths (`path_`)
and the backdrop's merged props (`backdrop_merged_`). Their wind, fading at range and grass bending are their plugins'
uniforms and per-copy buffers, bound on every draw whether the material is frozen or not (Babylon calls a plugin's bind
outside the frozen test); nothing sets their colours, textures or alpha after they are made.

Left live on purpose: characters (hit flashes, fades), the sky box and clouds (day cycle, smoke), glass, set pieces'
fixtures, pickups, effects. Held guns in a crowd (43 of the 252) are instances of one merged mesh a gun model, so their
material is already worked out once a model, not once a gun: nothing to gain. The nearest trees' bark and leaves stayed live at first: the trees' shadow-only stand-ins (`envshadow_`, about
100 meshes a material) share them and were outside the rule (traced with `tools/perf/material-users.mjs`); they are in
it now. `kit_stone` stayed live the same way: the backdrop's fading
batches (`backdrop_fade_`) share it; the backdrop's batches are made by the same code as the level's (already frozen),
so all four kinds are in the rule now. With the stand-ins in: 269 of 486 drawn meshes frozen, 217 live.

## What it is worth
In the no-draw profile (50 players, High) working out shader settings (`isReadyForSubMesh`) is about 3 % of script time
and binding (`bindForSubMesh`) about 9 %. Chrome on a Mac runs without uniform buffers, and there a frozen material's
uniforms are still sent on every draw, so on the owner's M1 Pro the saving is mainly the settings check: an estimate
of about half a millisecond a frame for this set, not measured on a graphics card. Other browsers save the uniforms too.

## Checked
Unit tests (packages/client/test/meshSelection.test.ts: the rule; a material freezes once settled, stays live while a
character shares it, thaws for a new batch). Pictures at the spawn before and after (trees on the horizon; grass,
flowers and a cobble path looking down): the same.
