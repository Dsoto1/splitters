# St. Jasper's: warmer stone, a mown lawn, a chapel you can see into (STJ-LOOKS)

27 December 2026, lane A's lead. Branch `wip/stj-looks-20261227`, on the planting and the west door (steps 86 and 87). The owner saw the sheets and said yes at 12:09 UTC, "only where each preset preserves current performance"; it lands with [the approved campus](../2026-12-26-campus-expansion/APPROVED.md).

The owner approved the visual direction at 02:15 UTC with scalable presets: small changes first, with the materials and the light the game has, no more draws, lights or passes, and nothing slower on any preset.

## Before and after, the same camera, sun and build

| | |
|---|---|
| The chapel's front | [High, Medium and Low](chapel.jpg) |
| The center aisle | [High, Medium and Low](aisle.jpg) |
| The red tower | [High, Medium and Low](tower.jpg) |
| More of the chapel's inside, after, on High | [four views](more-high.jpg) |

Taken in software (Chromium's SwiftShader), 1280 × 720, `?test=1`. "Before" is the branch's first commit's parent (9e42d5eb7): it has the planting and the west door already.

## What is changed

| What | How | Taken back by |
|---|---|---|
| The halls' and the chapel's stone is a warm buff in the shade too; the dressed stone round doors and windows stays lighter than the wall | Collegiate Rubble keeps more of its own colour in the shade (`shadeLift` 0.12 → 0.24); a dressed stone of the campus's own, Collegiate Trim; map step 88 | reverting 1865803d8 and 1f3e76aa4 |
| The lawns are mown and light, on the campus and on the land around it | A new ground, Mown Lawn, and a Ground theme of its own, Lawn; map step 89 | be041edc9 |
| The chapel's floor is worn, pale flagstones; pews, roof boards and trusses are a brown you can make out | A new floor, Worn Flagstones; a second look of the roof truss; the pews' oak look; map step 90 | e2e86fc3c, c04f74487 and de3104647 |
| The red tower's paint is a faded barn red | One colour of the finish Worn Red Boards | 92ed26d46 |
| An arched window's stone surround goes with its wall | Openings read the finish's own dressing | 89dbd534f |

MapMaker has a new choice for it: Paint, Apply to, **Every surface with this finish** changes one finish for another wherever the map shows it, in one undo step (ad00d53a2).

**Kept as they are:** every block, prop, light, start, route and shot; the stained glass; the trees (their light is lane B's TREE-LIGHT); noon; the gallery's dark front. Each new finish stops a bullet as the one before did.

## Draw calls

| View | High before | after | Medium before | after | Low before | after |
|---|---|---|---|---|---|---|
| Chapel's front | 719 | 728 | 312 | 312 | 223 | 223 |
| Its side | 333 | 333 | 225 | 225 | 163 | 163 |
| Center aisle | 382 | 382 | 279 | 279 | 216 | 216 |
| Red tower | 206 | 206 | 125 | 125 | 95 | 95 |
| The court | 214 | 214 | 123 | 123 | 90 | 90 |

The meshes drawn are the same in number in every row. Counted once a picture; the count in one view moves by up to twelve between two pictures of the same version, with the shadow map's own refresh. Frame by frame (40 frames of the new version on High): the chapel's front takes 423 in a settled frame and 714 in the few in which the shadow map is renewed, so both of its pictures above fell on such a frame; its side takes 334, the aisle 381, the tower 206. The version before wasn't counted that way.

Two photographs more are downloaded with the map (Grass005 and Tiles143, both ambientCG, CC0): 125 kB together.

## Why a tint alone didn't do it

A finish's photograph is multiplied with its tint, so a tint can only darken. In the chapel's shade the light is about 0.6 to 0.95 of a sunlit wall's, and the picture's contrast curve takes a value of 0.2 down to 23 of 255. So the dark finishes needed a lighter photograph (`adjust.gain` in content/textures.json) or a different one, not a stronger tint: docs/LOOK.md, "What a colour shows as".

## Checked

On c1f79a711 (main f6401ccbd merged in):

- the typecheck of every package that holds a changed file; the 81 test files that hold records of maps, materials and pieces, no record changed beyond the listed ones; 391 tests in the 12 files nearest to the change;
- the finish tool on 259 swaps over every shipped map: nothing but the named finish changes, one undo step, a swap back gives the same map;
- map steps 88 to 90 compared value by value with the map before: only finishes, tints, one look and the Ground theme differ.

Left for the joined campus branch, before it lands: the palette's pictures (`pnpm content:rebuild`), the flows `editorpieces` and `editorground` with a look at the Paint panel, path placement, Make unique, a hidden floor and whole-map paint with undo and reload, and new baselines if a picture of theirs shows the campus.

## Not tried

A real phone and a real graphics card, WebGPU, split screen with three and four views, night, rain and snow on this map. **The next idea, not built:** colored light from the stained glass on the floor, on High only; it would add a drawing.
