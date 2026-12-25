# New pieces for a wide chapel: what they are, for lane A's review

23 December 2026, final version. Written by the campus session. **The owner approved the chapel as pictured, both winding stairs
in fieldstone included** (recorded in the oversight list, 23 December, 20:40 UTC). **The seven pieces are on main since 24 December,
01:09 UTC (`9f8429ea4`),** the code exactly as joined in `3ef8e8dd3`; the map itself is step 20, `steps-20-chapel.json`, and lands by
itself ("On main's own map", below). `patches/chapel-pieces.patch` and `patches/chapel-pieces-changes.diff` are the way there and no
longer needed. Requests 13 (tall windows with stepped buttresses) and 14 (chapel lamps, flags,
hymn boards) of `MAPMAKER_REQUESTS.md` are what they answer. They need no map format number and no change in the engine
(beside them stands one shared fault with a patch of its own, below), and every piece works on any map. All of it is our
own work: nothing of Kenney's or Quaternius', no downloaded model or picture.

**Where it stands.** Lane A read the first version on 23 December, 15:05 UTC, and the second at 18:16 UTC: yes, with one wish,
for the look of the turrets' steps. It is done here, with three small things the whole test run found:

| What | Why | Now |
|---|---|---|
| **The turrets' steps and newel wear the wall's own stone** (the role `stone`; on the campus its fieldstone) | lane A's wish: the old coarse cobbles looked like black steps from the aisle | the stone the floor there has, `core.pbr_flagstone`, was tried first, as asked: its steps come out nearly black and hardly read as steps. `core.pbr_limestone` reads as tiles. In the fieldstone they read at once as rough stone steps and the newel belongs to the walls: `pictures/chapel-2-turret-stones.jpg` side by side on a test ground, `pictures/chapel-2-turret-stair.jpg` on the campus, from the stair and from the aisle |
| **The roof over the landing is 13.36 m long instead of 14,** and on the turret's side towards the landing the two merlons and the wall under them are one box each | MapMaker's headroom check ("too low to walk standing", `headroom.test.ts`) measured 1.4 m under the towers' tops, where the roof's ends reached into the closed towers. Nobody can stand there, but the check would have stopped the landing | no warning. Same outline, as many boxes as before; seen from above only a strip 45 cm wide and 32 cm long behind each tower changes |
| **`tools/content/test/kitprops.test.mjs`** names the four new models | the test lists every kit model; I had missed that file | the patch has 14 files |

(The third is a step of the map's list, not a piece: the low range's ceiling boards lie 1 cm lower, so that MapMaker no longer
counts 211 hidden places where their upper side met the walls' tops.)

What lane A asked for in the first version, before a landing, and what was done:

| Asked | Now |
|---|---|
| (a) the great window as two pieces, each with a collision box of its own | done: `kit.window.great` and `kit.window.great_front` |
| (b) the three lists that name every piece, the turret's climbing case | done, in the patch |
| (b) one of each on the coverage map | as a MapMaker list, `steps-chapel-coverage.json`; it is applied when the pieces land |
| (b) the palette's pictures, a look in MapMaker | done on the copy, 23 December, 17:25 UTC: *What was checked*, at the end |
| (c) `pnpm content:rebuild` last | rehearsed on the copy, the whole content check passes; again with the landing |

**What changed since the first version,** beside that: the front's window is 7.2 × 7 m instead of 5.1 × 5.8 m, softly
pointed, with its own stonework, and clear of the porch's battlements; the aisles' west ends have a window; the
battlements are one block a side; the hanging behind the altar is a truer green; walls and piers start 25 cm in the
ground; the flat-roofed ends have a ceiling of their own, so no strip of its wood shows outside.

**Four faults of my own, found by measuring and looking, and closed:**

| Fault | How it was found | Closed by |
|---|---|---|
| Beside, under and over the front window's glass 3 to 6 cm of the wall's opening stayed open to shots | 671,540 shots along the edges of all eleven windows, from both sides, straight and slanted; 8,938 passed | the opening starts at the glass's foot, the glass's box is 5 cm wider than it on each side and 13 cm higher; none passes now. A test in the patch |
| Behind each stair tower a shaft 1.7 m wide ran from the roof to the ground, between the tower's slanted side, the landing's wall and the nave. Nobody comes there on foot; whoever came over the roof fell in for good | bodies moving at random for minutes, one of them off the roof; then a search from above over the whole chapel | the landing's roof runs on to the nave, no block more; no such place is left. A test in the patch |
| The gallery's two corners were cut off for bots by its pews | a map of every place one can stand | the pews stand against the side walls |
| The landing's two side walls ended level while its roof falls towards the nave: their last metre and a half stood out of the slates, to be seen from the air only | the pictures from above | the walls step down under the roof, in the same two blocks; from below they still meet the boards |

## How the new layout and outside land

**They go on the map first,** before the map's first buildings (the owner's wish; lane B's lead, 24 December, 23:45 UTC). **The owner has approved placing it** once its checks pass (25 December, 02:01 UTC, oversight list). It isn't on the map yet.
What the owner sees and why: [inside](../../verify/2026-12-24-chapel-layout/README.md), [outside](../../verify/2026-12-24-chapel-outside/README.md).

**First of all** two things have to be on main: lane B's drawing round 3 (the nightly draws, below) and its second set of campus pieces (`wip/campus-pieces-2`). The outside uses its rounded corners, lean-to roofs, rear building and rose window. It also brings the
Capacity session's mend of the content check, without which `pnpm content:check` refuses this map ("names edge style corner, which isn't in content/tiles/edges.json"): one arched door of the new
layout stands at the corner of its bay, MapMaker writes that as an anchor, and the check took the anchor for a style. Tried here: with the mend this map passes, and a style that doesn't exist is still refused, beside an anchor too.

**The commit is made already,** by lane B's lead (25 December, 02:28 UTC): from the three lists below with their seeds, the same map as the trial copy's, both records, two changelog lines, the lists as steps 21 to 23. It goes on main in
their next turn, with drawing round 3 and the second set of pieces. **The three lists don't change any more.** `scripts/landing.sh <checkout> chapel` does the same for rehearsals.

Step by step it is three lists, each run on the result of the one before, with the seeds of the team's common copy:

| | List | Steps | `SEED` |
|---|---|---|---|
| 1 | `draft-old-pieces-out.json`: the last old plants, rugs, toilets, couches and armchairs of another pack leave five halls. It comes along because the chapel alone would bring the map to 121 kinds of prop | 52 | 111 |
| 2 | `draft-chapel-layout.json`: the inside | 162 | 8 |
| 3 | `draft-chapel-outside.json`: the outside | 41 | 9 |

`SEED=<number> node --experimental-transform-types --no-warnings tools/maps/apply-steps.ts <map before> <map after> <list>`, on main's map as it is (`77f6b46fb5`). **Keep these seeds:** the third list names 25 things
the second one makes, by the names that `SEED=8` gives them; with another seed its steps 16 and 20 are refused. The result holds 2,919 solid blocks,
1,493 props, 119 kinds of prop, 191 lights, 263 tiles, 130 draws of 136; the content number the Capacity session's counter gives it is `1f66898ac13c`. All 96 double partitions stand. The first buildings' lists on top give the
same map as in the other order (`CAPACITY.md`).

**What changes in the same commit, or tests go red:**

- The fixtures: `node --experimental-transform-types --no-warnings tools/maps/paint-looks.ts --write`, and the part index (`UPDATE_PART_INDEX=1`, `packages/shared/test/setPiecePartIndex.test.ts`).
- Lines in `CHANGELOG.md`, for example: "St. Jasper's Military Academy: in the Sentinel Chapel one can walk between the pews, and the upper seats face the altar. Its rear is half as deep, with the stair
  down on the left, rounded corners, red-tiled roofs and the rose window over the one rear door; the side door is closed." and "St. Jasper's Military Academy: the last old rugs, couches,
  armchairs, plants and toilets in five halls made room for newer ones."
- **The picture on the menu needn't change yet:** it is from 22 December, older than the chapel's last step as well, and shows Wexcombe and the old parish church from the street with the campus small
  behind them. The first buildings' landing takes a new one, because the church in its foreground changes.

**Tests.** Every unit test that reads this map was run with this landing's map in its place, on the second set of pieces (25 December, 00:25 UTC): 54 files. 52 pass as they are; the two others,
`paintLooks` and `setPiecePartIndex`, pass once their records are written anew as above. The mended content check passes. MapMaker's check has one known note, the audit finds no trap.
Every start's way to every goal is there (1,888 of 1,888), 0.7 m longer in the mean; 93 grow by more than 5 m, 39 shrink by as much. The largest: from the start in the chapel's right aisle (`spawn_2919`) to
one hill 148 m instead of 110, because the side door is closed. Flag to flag stays 257.73 m both ways.

**The nightly check of draws** (`pnpm perf:stjaspers`, at most 650 with 64 players on High; a landing doesn't start it, the night after does) **passes with drawing round 3 in.** The Capacity session measured
18 fixed starts with it (25 December, 01:58 UTC): 487 in the mean and 584 at the dearest start, against 482 and 565 on today's map. Without that round it wasn't measured for this map alone. The same session let 5,472
bodies loose in the twelve buildings where this landing changes anything: nobody stuck.

**Browser flows** that follow this map: `ipad`, `warmvariants2`.

**In MapMaker's own page** (a phone or a person would take the same steps there): done on 25 December, 01:28 UTC, on today's map with the second set of pieces: all three lists, 255 steps, none refused.
The map is the same as the step tool's, thing by thing; only 43 of the names MapMaker makes up differ.

**A test that may fail by chance:** `zfight.test.ts` takes random points on this map. With this landing it passes at its own start; at one of twelve others it fails, on strips inside the round towers'
stones that nobody sees. `patches/face-frames.patch` (request 39 in `MAPMAKER_REQUESTS.md`) ends that, together with lane A's 0eb25f54f (its second form, 25 December, 01:55 UTC). The first buildings' landing needs it; it is better in before this one too. Both are on main since 04:19 UTC the same day.

## The files the patch touches

It only adds: no existing piece changes. The two lines it alters in `tools/content/kitprops.mjs` grow by one name each.

| File | What |
|---|---|
| `tools/content/kit/campus.mjs` | the shapes: great window (and its stonework), truss bay, arched leaves |
| `content/kitprops/window.json` | the great window, the great front window |
| `content/kitprops/roof.json` | the truss bay |
| `content/kitprops/door.json` | the arched leaves |
| `content/tiles/core.json` | the stair turret |
| `content/setpieces/campus.json` | the bay and the front |
| `content/kitprops.json` | the triangle limits of the arched leaves, one entry |
| `tools/content/kitprops.mjs` | the arched leaves' generator by name, two lines |
| `tools/content/test/kitprops.test.mjs` | the four new names in the list of every kit model |
| `packages/shared/test/`: `kit`, `kitProps`, `setPiecePlay`, `setPiecesCampus`, `setPiecesShells` | the new names in the lists, the turret's climb, walks through both set pieces, the windows' edges, the roof behind the towers; the "roof over every stair" test leaves out the corners of a cell that a round tower doesn't fill |

If lane A's stone kit is on main first, both grow the same two lines of `tools/content/kitprops.mjs` and the limits in
`content/kitprops.json`; whoever lands second joins them.

`content/kitprops/wall.json` isn't needed, nor a file of its own for lights and hangings: the chandelier, wall lamps and
lanterns MapMaker has are enough, and the flags are blocks. What is generated stays out of the patch: the tables,
models and locks come from `pnpm content:rebuild`, last. **Three fixtures are written anew,** each with the landing that
changes what it holds:

| Fixture (`packages/shared/test/fixtures/`) | With | By |
|---|---|---|
| `tiles-resolved.json` (gains the turret) | the pieces | `UPDATE_TILE_FIXTURE=1 pnpm vitest run packages/shared/test/tilesData.test.ts` |
| `paintLooks.json` (`maps/test_coverage.json`, then `maps/st_johns.json`) | the pieces, then the map | `node --experimental-transform-types --no-warnings tools/maps/paint-looks.ts --write` |
| `setPiecePartIndex.json` (parts 51 and 55 of `dorm_corner_bay`) | the map | `UPDATE_PART_INDEX=1 pnpm vitest run packages/shared/test/setPiecePartIndex.test.ts` |

## The seven pieces

| Piece | What it is | Made from | Size | Solid |
|---|---|---|---|---|
| tile `core.stair_turret` | an eight-sided battlemented tower, four storeys, a spiral stair inside; doorways at the ground and one floor up | the tile format's own boxes, the Spiral Stair's flight (16 steps of 0.25 m) | one cell; 7.1 m across, 17.5 m high | 109 boxes |
| `kit.window.great` | a tall round-headed window with stained glass seen from inside, dark leaded glass from outside; fills a wall block's Grand arch doorway | a new shape, `great`, of the window generator | 4.5 × 6.8 m, 0.36 m deep | its box, a little wider than the opening; the set pieces mark it as unbreakable |
| `kit.window.great_front` | the same glass, wider, with a soft point and its own stonework: a smooth splay through a wall 0.8 m thick and a band of dressed stones on both faces. A wall block's widest round doorway is 5 m; here the wall stands round the opening in steps, and the band covers them | the same shape with its `ring` | opening 7.2 × 7 m, 8.7 × 7.8 m with its stones | its box, 7.3 × 7.15 m, reaching into the wall all round |
| `kit.roof.truss_bay` | one 8 m bay of a low timber roof 24 m across: boards, purlins, rafters, one truss on stone corbels | a new shape, `truss`, of the vault bay generator | 23.4 × 6 × 8 m | nothing |
| `kit.door.arched_leaves` (red, oak) | two arched leaves folded back beside an open doorway | a new small generator, `archleaves` | 6.2 × 3.7 × 0.4 m | nothing (they lie 14 cm off the wall) |
| `setpiece.chapel_great_bay` | one bay of a great chapel, five cells across: a nave of three cells, an aisle of one on either side | blocks, `core.hall_tall_3`, `core.room`, the pieces above, pews, altar, organ, lectern, rose window, chandelier | 8 × 40 m, 14.5 m to the ridge | see below |
| `setpiece.chapel_great_front` | the front: two stair turrets, a porch between them, a landing over the way in, a great window | two `core.stair_turret`, blocks, the pieces above | 8 × 24 m, 17.5 m high | see below |

**The bay's options.** *Inside:* pews, gallery over the entrance, altar behind a great arch, clear. *South aisle* and
*north aisle:* aisle, aisle closed at the west end, flat-roofed end with a door outside, flat-roofed end with a door east.
Each aisle bay has a sloping tiled roof with a board ceiling under it, one window and one wall lamp.
Any number of bays stand side by side; the front stands before a gallery bay, one cell in from its corner.

## What one copy costs

| Piece and options | Blocks | Tiles | Props | Lights | Solid and drawn boxes |
|---|---|---|---|---|---|
| front | 28 | 3 | 3 | 4 | 309 |
| bay, pews | 28 | 3 | 7 | 3 | 175 |
| bay, gallery, both aisles closed at the west | 36 | 6 | 8 | 4 | 248 |
| bay, altar, one door outside, one door east | 68 | 5 | 7 | 5 | 212 |
| bay, clear | 28 | 3 | 3 | 3 | 147 |

A front and five bays (gallery, three of pews, altar): 216 blocks, 23 tiles, 39 props, 22 lights.

| Model | Triangles near, middle, far | File |
|---|---|---|
| `kit.window.great` | 961, 368, 66 | 133,828 B |
| `kit.window.great_front` | 984, 486, 136 | 137,860 B |
| `kit.roof.truss_bay` | 398, 218, 28 | 48,040 B |
| `kit.door.arched_leaves`, each colour | 172, 92, 16 | 24,532 B |

Every model is drawn once for all its copies, so the four add at most five draws to a map, however many bays it has.
Nothing glows, flickers or moves. The chandelier is the one the game has, with its own calm mode.

## What was checked

- `node tools/content/kitprops.mjs`, `tiles.mjs` and `setpieces.mjs` pass.
- **The tests that name every piece are in the patch,** with the new names, the turret's climb, the walks through both
  set pieces and the two new ones named above: `kit`, `kitProps`, `tilesData`, `setPiecesCampus`, `setPiecePlay` and
  `coverageMap`, 203 of 203. Each of the two new ones fails on the version before its cure.
- **One more test needed a line (added 23 December, 18:20 UTC):** `setPiecesShells`, "every stair has a roof over it", looks
  straight down on the whole cell of a stair. The turret is eight-sided and leaves its cell's corners free, so 8 of 50 looks
  passed it by and hit the ground outside. The test now leaves out a look that meets nothing of the stair's own tile: 64 of
  64, and no other stair is judged differently.
- **Bots climb the turret's stair:** in four turns at six places on the ground's grid, up and down, 48 of 48 ways. Lane
  A has measured it far more closely since (16:46 UTC): 3,200 of 3,200 ways, with their cure for winding stairs and
  without it.
- On a scratch copy of the campus with a front and five bays, bots reach both towers, the gallery, the nave, both aisles,
  the altar and every room behind it. The navigation audit finds no trap.
- **Players' own bodies, small, standard and large, by the game's own movement:**
  - 1,440 walks between 16 places (forecourt, entrance, nave, both aisles, both towers, landing, gallery, altar, the rooms
    behind it, the office below), walking and running: every one arrives. (On main's own map 1,434 do; six of the small
    size stop on one stair tread: "On main's own map", below.)
  - 216 bodies moving at random for half a minute each, set down all over the chapel, and 168 more set down on its roofs
    (72 of them after the last change there): asked 2,590 times in all whether they can still walk out, every one can,
    and none falls out of the world.
  - 9,504 times pressed against a window from both sides, running and jumping, straight and slanted: nobody gets through.
- **Shots:** 3.78 million, from every room in every direction, come out only by the doors, the aisles' and end rooms' open
  windows, the arrow slits and between the towers' battlements.
- The coverage map with one front and one bay (`steps-chapel-coverage.json`, two steps) loads with the same four notices as
  before.

- **The landing's last step, rehearsed:** the full content rebuild with the seven palette pictures; "content OK". (Where the
  installed browser isn't Playwright's own, `CHROMIUM=<path>` names it.)
- **In MapMaker's own window, by mouse and keyboard:** the search finds all seven, both set pieces show their ghost and
  place, a second one on the same spot is refused in red with the reason, each of the bay's nine other choices rebuilds it
  in place under its plain name, nine undos bring the first one back, no page error.

**One remark:** in the palette the door leaves show little more than their rim. Eleven older wall pieces do too; that is the
palette's camera, not the pieces (request 36 of `MAPMAKER_REQUESTS.md`).

**The thin light line beside the porch** on the front's picture is the tower's slanting side: its outermost face stands at
x −43.55, and 15 cm further round the slant meets the porch's wall at −43.40. No gap.

**The green sliver on a flat lawn is gone** (lane A's cure, 23 December, 21:40 UTC; it never showed on the campus). The game
lowers the ground under straight floor boards only (`settle.ts`, `terrainUnderFloors`), and the tower's two slanted boards lay
1 and 1.5 cm lower than the lawn. They now end 3 and 6 mm above it, without one box more. With the 10 and 15 mm lane A named the
sliver goes as well, but the edge shows as a dark line about a metre long across the floor; with 3 and 6 mm a line one picture
point wide is left in the dark of the tower, and nothing on the campus's own floor. The thin dark dashes one sees on the tower's
top from the air stay as they are: straight rows would end them, about eleven small boxes more a tower.

Pictures: `pictures/chapel-2-front.jpg` (today, the first draft, now), `chapel-2-outside.jpg`, `chapel-2-inside.jpg`,
`chapel-2-below-low-night.jpg` (the stair down and the room below; the front and the nave on Low at noon and on High at
22:00), `chapel-2-turret-stair.jpg` and `chapel-2-turret-stones.jpg`.

## On main's own map: step 20

24 December, on main `9f8429ea4`, with its own pieces and its own map; the list is `steps-20-chapel.json`:

| Tried | Result |
|---|---|
| The 212 steps, headless and in MapMaker in a browser | all 212 taken both ways; in the browser 203 by mouse and keyboard, 9 as the page's own command where it has no control for the detail. No page error. Both results equal the approved draft in every section: 1,097 entities, 108 placed pieces, 34 paths, the ground; as played 5,087 things and 255 tiles. The headless result carries the approved draft's own content hash |
| `validate-map` | OK, no issue |
| `nav-audit` | 0 traps; 4,511 polygons, 58 drop links |
| Every way from every start to every flag, hill, pickup and turret | 1,888 of 1,888 found, 0.51 m longer in the mean; 110 more than 5 m longer, 78 more than 5 m shorter. The longest is 57.5 m longer (to the rocket launcher, which lies in the nave now). Flag to flag 257.73 m both ways |
| The unit tests that read the map (92 files) | 1,652 green |
| Solid blocks, props, kinds, lights | 2,995 · 1,494 · 120 · 191 (3,074 · 1,464 · 120 · 171 before) |
| MapMaker's own time gate, today's map and this one in turn, three runs each, nothing else running | all six within the limits. An edit of a building with its copies: 94, 96, 104 ms today, 88, 104, 145 ms with the chapel (limit 600). Test ready after 4.0 to 4.3 s, and 4.1 to 4.7 s (limit 10) |
| Each edit of the 212 steps, from the command until it is drawn | three rounds of 671 edits, alone: 177 to 193 ms in the middle, nine of ten under 340. **16 take more than 600 ms:** a whole piece of a building put in or taken out, or a point of a walk moved; the longest single one 1.36 s. The chapel isn't the cause: the same 20 edits on both maps, three rounds, give 0.70 s today and 0.75 with the chapel for a hall bay taken out, 0.77 and 0.77 for one put in, 0.88 and 0.83 for a walk's point, 0.20 and 0.21 for a pickup. (The gate's limit is for the editor's own work on an edit, not for the picture after it) |
| A phone's cost (Low, 844 x 390, the same fifteen places) | 189 to 194 draws in the mean, 0.70 to 0.73 million triangles (+3 % each); at the five places in and before the chapel 239 to 250 draws, elsewhere the same (118); the most anywhere 351 to 363. Pictures in memory 448 to 444 MB, the page's own memory about 740 to 785 MB. Measured in software, one run each; the counts are exact, the page memory swings |

**Up both winding stairs.** One real bot at a time, in the three sizes, went up and down each stair 48 times out of 48. Then bodies
walked blind, straight along the bots' route, between 16 places (the forecourt, the entrance, under the gallery, both aisles, the
front pews, the altar, both rooms at the back, the lawn to the south, the landing, three places on the gallery, the hall behind the altar, the
cellar): the middle and the large size arrive 480 times of 480, **the small one 474 of 480.** The six stop on the north
stair's last tread but one, at a slow walk, where the route comes in a little slanted. The stair is the same as in the approved
draft; it does no worse than the Spiral Stair the map has today, where 13 to 20 of 1,000 such tries stand still for half a second on the
last treads (on the new stairs 0 to 18, by size); a turn of the head frees a player, and the real bots get over it. The cause is the step
rule of the body (`packages/shared/src/sim/physics.ts`: a step up needs 15 cm of tread): a note for lane A, not a fault of the chapel.

## Before that: the same steps on the joined commit

24 December, on `3ef8e8dd3` (the pieces joined to main), a copy of main's map and the same list:

| Tried | Result |
|---|---|
| The 212 steps in MapMaker in a browser | all 212 taken: 203 by mouse and keyboard, 9 as the page's own command where it has no control for the detail (three plateaus' edge width and snap, three hidden parts, one tinted role, two places). 698 edits, no page error, the map opens without a complaint |
| The browser's map against the draft the owner approved | the same in every section: 1,097 things, 108 placed pieces, ground, walks, rooms; all 5,087 things of the map as played |
| `validate-map`, `nav-audit` | no issue, no trap |
| Ways | 1,888 of 1,888; flag to flag 257.73 m both ways |
| Up to the upper seats, on both sides alike | porch to the stair's foot 10 m, up to the landing 14 m, landing to the seats 10.5 m |
| A phone (Low, 844 × 390, drawn in software; the counts are exact, the speed isn't measured) | the west front 304 → 314 draws, 1.07 → 1.13 million triangles; the nave from its door 228 → 252 draws; the gallery 236 → 253; the nave from the altar 163 → 155. Pictures in memory 448 → 444 MB. The page's memory about 735 → 757 MB |

The times of single edits were taken on a loaded machine there and say nothing about the 600 ms rule; the table above has them taken alone.

## A shared fault these two set pieces are the first to meet

**An opening that isn't in the middle of its wall doesn't turn with the set piece.** `placeEntityPart`
(`packages/shared/src/map/setPieces.ts`) turns a wall's place and swaps its width and depth, but copies the place of its
openings along the wall (`doorways[].at`) unchanged. That place counts from the wall's middle, towards +x or, on a wall
deeper than wide, towards +z. So with the piece turned half round each such opening stands on the wrong side of the middle;
with a quarter turn, or mirrored, those of half the walls do.

It is so since openings in free blocks came (`cd51dabe8`, 25 November). Nobody could notice: in every set piece the game has,
the openings are in the middle or the same on both sides, and no copy on any of the 90 maps is affected. The bay (its eight
window walls, 0.7 m off the middle) and the front (two walls, 0.64 m) are the first others. On the campus, where neither is
turned, the chapel is right; turned on another map, its windows would miss their openings.

`patches/turned-openings.patch` cures it: one small function, one line, and a wider test. It applies to main `b65b78b92` itself and on top of the chapel's patch, and belongs before the chapel's pieces or with them. **Lane A lands it before them, as a
commit of its own** (23 December, 19:29 UTC).

| | Without | With |
|---|---|---|
| `setPieceExpand.test.ts`: a piece with openings off their middles, and every shipped piece like that, in every turn and mirrored | 4 of 23 fail | 23 of 23 |
| 30 other test files about set pieces, blocks and buildings | | nothing new fails |
| All 90 maps as played: every box and all trim | | the same as before |

What stays: a block exactly as wide as deep keeps its opening along x at a quarter turn, and the few opening styles that dress
one face of a wall alone show that trim on the other face after half a turn. Both are only seen, neither can be walked into.

## Two things found on the way, for the stairs you have

(None of the draft's own stairs stands at a bad place: it places two Stair Turrets, in step 37 of `steps-20-chapel.json`,
and one straight stair, in step 50; no Spiral Stair.)

1. **A spiral's steps must stay clear of the shaft's wall.** With the wall's inner face at 3.15 m, a stair of radius 3.05
   or 3.10 m can be climbed; at 3.14, 3.16 and 3.20 m it cannot, for bots: the first step's corner reaches into the
   doorway.
2. **The Spiral Stair (`core.stair_spiral`) fails for bots at one place of the ground's grid:** unturned, 16 cm off the
   grid both ways, they come neither up nor down. The other 46 of 48 ways are right. No map is known to have one there.
   **Lane A has found it to be wider than that and built a cure** (STAIR-SPIRAL-GRID, `wip/fix-spiral-grid`).
