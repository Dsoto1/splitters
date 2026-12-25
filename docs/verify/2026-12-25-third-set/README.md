# The third set of campus pieces: eight patches, one command

25 December 2026, campus session, for lane B's lead. **Nothing of it is on a branch that lands.** Lane B's lead wants it as one landing of its own, after lane A's small MapMaker repairs and ahead of the churchyard, so that every later step on the map is
steps only (their word of 10:17 UTC). Lane A said yes to the corridor's paint and the teacher's desk (07:21 UTC, through the lead). **Three more came with the lead's word of 12:34 UTC:** `room-ways`, `stair-end-window` and `painted-door`; the first two write in lane A's `academy.json`
and are for lane A to read.

| Patch | What it brings | Who sees it |
|---|---|---|
| [`headstones`](../../map-briefs/st_johns/patches/headstones.patch) | a row of three old headstones and a stone obelisk ([the churchyard's page](../2026-12-25-churchyard/README.md)) | nobody until the churchyard lands; map makers at once |
| [`corridor-paint`](../../map-briefs/st_johns/patches/corridor-paint.patch) | a corridor can take its hall's colour (a, below) | nobody until somebody paints one |
| [`teacher-desk`](../../map-briefs/st_johns/patches/teacher-desk.patch) | the teacher's desk stands across the corner (b, below) | every classroom on the campus, at once |
| [`room-ways`](../../map-briefs/st_johns/patches/room-ways.patch) | the pupils' rows 1.03 m apart in place of 0.80 and 0.70, two toilet stalls and the registrar's second desk, so that every body size gets in: 26 parts moved, none added or taken out (the Athletics session's, `OPENINGS.md` on its branch, with its pictures and trials); it lies over `teacher-desk` | every classroom on the campus, at once |
| [`stair-end-window`](../../map-briefs/st_johns/patches/stair-end-window.patch) | the halls' stair ends: a sash window over the door, in line with the one above (c, below) | Harlan Pryce's and Brennock's ends, once they stand; map makers at once |
| [`stall-gaps`](../../map-briefs/st_johns/patches/stall-gaps.patch) | two gaps beside the washrooms' stalls and one behind a sofa in Harlan Pryce's new middle, which could hold a large body | Harlan Pryce's landing; until then only the test map |
| [`chapel-bulbs`](../../map-briefs/st_johns/patches/chapel-bulbs.patch) | the chapel's side aisles keep their light without the bare bulb | the chapel, at once |
| [`painted-door`](../../map-briefs/st_johns/patches/painted-door.patch) | the Painted Doors in smooth gloss paint; on High the old one looked like scratched velvet (the Architecture session's) | one door of today's map, the first buildings' houses |

## How it lands

`bash docs/map-briefs/st_johns/scripts/pieces.sh <a checkout of main>`, from a checkout of this branch. It commits nothing. What it does, in this order:

| | Command | Time here |
|---|---|---|
| 1 | the eight patches, in the order above (`room-ways` needs `teacher-desk` under it, the others need none); one that is there already is left out | 1 s |
| 2 | `pnpm content:rebuild`: tables and locks (1 min 20 s), the build (4 min), nine pictures for MapMaker's palette (20 s), provenance (5 s), the whole content check (80 s) | 7 min 5 s |
| 3 | the three records the tests compare with: `UPDATE_TILE_FIXTURE=1` with `tilesData.test.ts`, `UPDATE_PART_INDEX=1` with `setPiecePartIndex.test.ts`, `tools/maps/paint-looks.ts --write` | 20 s |
| 4 | the changelog's lines | |

**Tried whole three times, the content check green each time** (25 December): twice with the first five patches (11:16 to 11:32 UTC, 7 min 27 s each, the second time on lane A's repairs), then with all eight on the next train's commit joined with those repairs (`2160f2441` and
`f8427a06c`, 13:37 to 13:45 UTC, 8 min 34 s beside another long run). The nine palette pictures are looked at: the headstones and the obelisk are new, seven set pieces look as before.

**46 files change** where `stall-gaps` and `chapel-bulbs` are in already. By hand: `kitprops.json`, `kitprops/monument.json` and `door.json`, `setpieces/academy.json` and `campus.json`, `tiles/core.json`, `tools/content/kitprops.mjs`, `tiles.mjs` and `kit/graves.mjs`, `catalog.ts`, `CONTENT_PIPELINE.md`, five test files, the changelog.
Written by the tools: four generated tables, the lock and the provenance, thirteen models (five new, the eight painted doors), the palette's sheets and its list, the records. **No map changes.** Of these, lane A's repairs touch `core.json`, `catalog.ts`, `tiles.mjs` and `CONTENT_PIPELINE.md` as well; the patches apply
on them. PATH-JUNCTIONS touches none.

**Lane A's two branches meet here.** Its small repairs and the joined paths change the same three places: `packages/shared/src/index.ts` (one export line each), `packages/client/src/editor/paletteCatalog.ts` (one import line) and the palette's list, `palette.json`. Both lines stay in the first two; the list is written anew by `pnpm content:rebuild`, which then draws 152 pictures
in place of nine and takes no longer for it.

**What is in a checkout already is left out:** `stall-gaps` and `chapel-bulbs` go on the map with Harlan Pryce and the small mends, `painted-door` with the second small landing. The same command then brings the other five.

**The tests that read what it changes are green** with all eight patches, on the next train's commit joined with lane A's repairs: 49 files, 1,457 tests passed, none failed (3 skipped and 2 expected to fail, as on main; 13:52 to 14:12 UTC); before that 46 files with the first five. They are the ones for tiles, set pieces,
kit pieces, paint, doors, face hiding, flicker, the part index, the coverage map, the budgets, MapMaker's palette and redraw, and the content tools' own; among them the new `headstones.test.ts`. The longest are `facesUpdate`, `zfight` and `setPiecesAcademy`, 2 to 6 minutes each on this machine. Which files CI
needs, `tools/ci/testChanged.mjs` works out.

**All eleven landings on top of it, in a row, as steps only** (11:32 to 11:38 UTC): the first buildings, Harlan Pryce, the small mends, the gym with both choices, the churchyard with the gate, the five other halls and the lowered starts, 21 to 46 seconds each. No patch had to come along,
every landing changes exactly what it was checked to change, and none goes over a limit (at the end 2,807 of 3,000 blocks, 1,492 of 1,500 props, 118 of 120 kinds, 129 of 136 draws).
**Once more with all eight patches on the next train's own map** (13:52 to 13:56 UTC): the nine that are left then, each exact again.

## The first two, as they were built

**`academy.json` is lane A's file** (eight lines each for the corridor and the desk, eighteen for `room-ways`, two for the window). None of the four patches in it takes or adds a part, so every number a map's hide steps use stays.

## a. A corridor can take its hall's colour

The cadets' corridors run between walls that belong to the floor's own tile, "Two Small Rooms" (`core.room_pair`). Those walls were white and nothing could change that. Now the corridor's side has a paint of its
own, white until somebody paints it. In MapMaker one click on the corridor's wall paints that bay's corridor on both sides, doorways included; the rooms behind it stay white. The text of the choice "Slim, walls in one with the rooms" says so now.

![Five corridors, white and in their hall's colour (High, noon)](1-corridors-high.jpg)

**Nothing changes unasked.** No list of this session and no map in `maps/` paints or hides these walls. The solid boxes are the same to the last one (16,516 on Harlan Pryce's stage), so walking, bots and shots
are as before, and a wall that took a colour still stops a round as plaster does. What is drawn grows by 0.3 % of the faces.

**How:** four drawn-only boxes on the corridor's side of each wall, in the tile's paint for solids ("Pillar, cover or step" in MapMaker's list). A general possibility for any tile, one word in its data (`"paint": "solids"`).
They lie level with the wall. A first form stood 2 mm before it and showed as a thin broken line of light where a plain wall goes on beside the tile; the pictures found it, and a test now holds the joint.

### The proposal that uses it

`draft-corridor-colours.json` (87 steps, `SEED=136`): the corridors of five halls in the colours of [their stair halls](../2026-12-25-hall-ends/README.md), on every floor. Paint only: no block, no prop, no light, and the same 131
draws in MapMaker's count. It goes on after `draft-hall-colours.json`, and it keeps the Athletics session's floorboards for Harlan Pryce and Ravelstone, whichever list goes first. Brennock's corridors run through its classrooms' own walls; the Athletics session has them in sage in its list for that hall.

| Hall | Stair hall | Corridor | |
|---|---|---|---|
| Harlan Pryce | `#ebe0c4` | the same | cream |
| Ravelstone | `#f8d2c4` | the same | rose |
| Wexcombe | `#c7e0f1` | `#a3bace` | the stair hall's blue turns white under a corridor's warm lamps; this one stays blue |
| DeVarne | `#d5cbde` | `#c9c0d9` | the same reason |
| Aldergrove | `#ecd0a8` | `#ecd6b6` | soft ochre. Here the other way round: in a corridor the colour fills three times as much of the picture as in the stair hall, so it is a step quieter |

![Where corridors end, turn or meet a plain wall (High, noon)](2-ends-high.jpg)

- **Harlan Pryce's middle stays white,** a neutral joint between cream and rose.
- **Where a bay has plain blocks for that wall** (Aldergrove's officers', common and study rooms, its corner, the halls' entries, Wexcombe's west end) the block is painted whole, so its colour shows inside the room as well.
- **A doorway shows the colour in its reveal** and ends with a white edge of 6 cm towards the room, like a door's frame.

![The same corridors on Low (noon)](3-corridors-low.jpg)

Low draws no shadows. In the corridors that run east and west the sun falls through the south rooms at noon and washes that side out, white or painted; the other side tells the hall. DeVarne's and Aldergrove's run
north and south and show their colour on both sides. The painted corridors take as many draw calls as the white ones (seven views, one of them one call more).

## b. The teacher's desk

It stood 26 cm from the board with its drawers to the wall: nobody could sit behind it or get to the board there, in 13 rooms. Now it stands across the corner by the hall, its
plain front to the class: 0.88 m behind it for a chair, 1.13 m between it and the first row of seats, its back corners 8 cm off the walls.

![Today and across the corner, from three places (High and Low)](4-teachers-desk.jpg)

**Better than the first draft, and why:** the Athletics session's draft moves the desk straight out into the aisle. A large body then has 0.74 m to the first row, too little (it needs 0.94). Turned by 45 degrees into the corner,
the same desk leaves both ways open. In the rooms set up for maps and in the cleared ones there is no first row, so there it stays straight, half a metre further from the wall.

| Checked | |
|---|---|
| Bodies of three sizes walk from the door past the desk to the front of the room, and back | 8 of 8 each |
| 1,296 bodies let loose round it in three rooms, three sizes | nobody caught, nobody shut in |
| Bots' ways on the finished copy | 1,888 of 1,888, each as long as before to the centimetre |
| New test: a chair fits behind it, and a body of every size reaches the front of the room | red with the old place in all three kinds of room, green now |

A chair behind each desk would be 13 props more. The finished campus has 8 left, so that waits for the cadets' sinks (the lead's point c).

## Beside them: one sofa, 4 cm

In Harlan Pryce's new middle a sofa stood 94 cm from the room's wall, the largest body's own width. Nobody was caught there (the Athletics session found the place). It is 90 cm now: that body can't get in, the usual one passes.
The change and its test ride in [`stall-gaps.patch`](../../map-briefs/st_johns/patches/stall-gaps.patch), which `landing.sh` takes along with Harlan Pryce; that landing was run whole again with it and gives the same map (04:54 UTC).

## c. The window over the halls' stair doors

Lane B's lead saw it on Brennock's sheet (12:19 UTC): over the door, one wide bare pane under a sash window with bars. It is part 40 of the Stair End Bay, in its fronts `windows` and `over_door`, so Harlan Pryce's ends have it too.

**Why it was wide:** it came over from the bay with the stair to the roof, DeVarne's end, where two posts and a bar of solid blocks part it into three lights. The plainer bay left those three blocks out, to save them, and the pane stayed bare.
**What stands behind it is not the landing but the second stair's solid steps:** it shows a pale blank and gives no daylight, wide or narrow. Now it is the same sash as the one above, in line with it. No part more or less, no block. Inside, a corner of 25 by 25 cm
shows above a step where a narrower sliver did. The bay with the roof stair keeps its three lights.

![Before and after, High and Low, 15:00](5-stair-end-window.jpg)

Its test is mended with it (`setPiecesAcademy.test.ts` compares the two bays piece by piece); that file and the five others that read the bay are green.

## Checks for the first two, on the older main

| | |
|---|---|
| Tests of the shared code that read tiles, set pieces, paint or faces | 28 files, 1,099 tests: all green (04:45 UTC). The five whose texts or numbers changed after that, once more: green |
| MapMaker's own tests (palette, paint, own pieces, redraw, retired props) | 5 files, 72 tests: all green |
| Type checks, shared code and client | clean |
| The whole content check | right but for MapMaker's palette pictures, which `pnpm content:rebuild` draws at the landing: six for these two patches and the sofa (below), seven for the pieces already waiting (04:56 UTC) |
| Each patch alone and both in either order, on the second set | the same files at the end |
| Bullet holes on a painted corridor | they stand 1 cm off the wall, the paint 0.05 mm: they show as before |

**Not proven:** no corridor was painted by hand in MapMaker's page (the click itself is held by a test), and lane A's repairs were still in work when I tried it on them: if `core.json`, `catalog.ts` or `tiles.mjs` changes again before they land, `git apply` says so at once and stops.

## Whole with all eleven patches (25 December, evening)

On main `811eeb23ce`: `pieces.sh` ran through in 8 min 32 s, "content OK"; 20 palette pictures still need drawing, which belongs to the landing. Of the 47 test files that read what it changes, 46 passed with 1,406 tests, none failed; `driveSnags.test.ts` skips its three tests by itself. Flicker audit on today's map and on the map with [everything that waits](../2026-12-25-sum/README.md): 0 and 0. Not run: the map's own tests on this set, and a build in the browser.
