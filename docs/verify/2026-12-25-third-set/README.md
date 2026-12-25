# The third set: a corridor's own paint, and the teacher's desk

25 December 2026, campus session, for lane B's lead (their order of 03:02 UTC). **Two patches, not on any branch that lands.** Each stands by itself and they go on in either order, on the second set of
campus pieces (`wip/campus-pieces-2`, `abf130824e`).

| | Patch | Files |
|---|---|---|
| a | [`corridor-paint.patch`](../../map-briefs/st_johns/patches/corridor-paint.patch) | `core.json`, `academy.json`, `catalog.ts`, `tiles.mjs`, `CONTENT_PIPELINE.md`, `setPieceLighter.test.ts` |
| b | [`teacher-desk.patch`](../../map-briefs/st_johns/patches/teacher-desk.patch) | `academy.json`, `setPieceRooms.test.ts` |

**`academy.json` is lane A's file** (eight lines in each patch), so they should see it before it lands. Neither patch takes or adds a part, so every number a map's hide steps use stays.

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

## Checks for both

| | |
|---|---|
| Tests of the shared code that read tiles, set pieces, paint or faces | 28 files, 1,099 tests: all green (04:45 UTC). The five whose texts or numbers changed after that, once more: green |
| MapMaker's own tests (palette, paint, own pieces, redraw, retired props) | 5 files, 72 tests: all green |
| Type checks, shared code and client | clean |
| The whole content check | right but for MapMaker's palette pictures, which `pnpm content:rebuild` draws at the landing: six for these two patches and the sofa (below), seven for the pieces already waiting (04:56 UTC) |
| Each patch alone and both in either order, on the second set | the same files at the end |
| Bullet holes on a painted corridor | they stand 1 cm off the wall, the paint 0.05 mm: they show as before |

**Not proven:** the tests ran on the older main under the second set. Both patches apply on lane A's newest one too (`38c288c1b3` with the second set and the chapel), untested there. No corridor was painted by hand in the page; the click itself is held by a test.

**When they land:** `node tools/content/tiles.mjs`, `node tools/content/setpieces.mjs`, the tiles' fixture (`UPDATE_TILE_FIXTURE=1`, `tilesData.test.ts`), the part index (`UPDATE_PART_INDEX=1`, `setPiecePartIndex.test.ts`),
`node --experimental-transform-types --no-warnings tools/maps/paint-looks.ts --write`, then `pnpm content:rebuild` for the pictures in MapMaker's palette. No map changes, and no content number.
