# A walk through Harlan Pryce as it lands

25 December 2026, Athletics session, for lane B's lead. **Nothing I saw has to come off the map.** Five mends cost no
block, prop or lamp: four stand in a step list, one is a patch of three numbers to a piece. Two ideas have a price. Nothing here is on the map.

Walked: `wip/play-round-8` at `a0fa7d7d1` (map content `cfe5a188622f`: the hall, the joined paths, the lamp and `walk`). Every room on the three
floors, both stair ends, the washrooms, the middle, the west wing and once round outside: 229 pictures standing and 151 from the small body's
height, each on High and on Low, at 15:00, from a software renderer. I looked at all of them on contact sheets, and at the places below larger. (The small body's were taken with the
patch below already in the build.)

**[The sheet](pictures/40-walk-pryce.jpg)** (the numbers below are its numbers).

## (a) What can go away for nothing

[`steps-walk-pryce.json`](steps-walk-pryce.json), 16 steps, `SEED=231`. **It goes on after `walk`:** the last steps change a pier that `walk`
brings. On main's map of today the list stops at step 13.

| | Place | What is wrong | What the list does |
|---|---|---|---|
| 1 | The way from the walk to the arch | The map's only strip of dark flagstone, almost black in the hall's shade, with a hard end at the cobbles | The walk's cobbles |
| 2 | The officers' living rooms, both upper floors | A sofa shows its bare back to the door | First floor up: the sofa against the bedroom's wall. Top floor: an armchair in the corner by the bay window in its place |
| | Kitchens and bedrooms beside them | No lamp of their own; the living room's reaches 6 m, so the top floor's are dark grey | The same lamp in the same place reaches 9 m, as the corridors' do. Better, not bright: the wall one looks back at stays grey |
| 3 | West wing, front corner by the arches | The old buttress's red cap and a strip of cream stick out. The back corner, mended by step 34 and `walk`, is clean | The same stone pier here, paid by one that stands hidden inside the back corner's |

**A patch for the campus session's piece** (three numbers): [`patches/hall-doorway.patch`](patches/hall-doorway.patch).

| | Place | What is wrong | What the patch does |
|---|---|---|---|
| 4 | The first cadet room east of the middle, street side, all three floors | A dark line up the corner: a doorway's oak frame ends exactly in the face of the room's wall | Moves that doorway 5 cm, so the frame ends inside the wall. The line is gone on all three floors |

The patch applies to today's main; the pieces' tables have to be made anew with it. List and patch don't need each other.

## (b) What has a price

| | Place | What is wrong | Idea | Price |
|---|---|---|---|---|
| 5 | Ceilings on the ground floor, the washroom's worst | Brown and coarse. A lamp hangs so close under its ceiling that it only grazes it; upstairs the lamps of the floor below light the ceiling through the floor, and down here there are none below | A hidden lamp under the floor (0.9 m down, reach 8 m). Tried in pictures: the ceiling turns pale and mostly smooth, and the arches' dark undersides light up | **1 light for the washroom, 3 more for the entrance hall, the stairs and the middle of the corridor.** About 10 for the whole floor, an estimate. 221 of 256 are in use |
| | The stair halls at both ends | Empty but for a chair: 36 m² at each end on the ground floor, 34 m² on the top floor | An honours board and a bench or a trophy case in each of the four | About 8 props, an estimate, not tried. 56 are left on the map and other lists want some |

**I would take the washroom's one lamp and leave the rest** until the count at the end.

## Two things on Low, for lane A

- **6: the end stairs lose their steps.** From below, treads and risers get nearly the same light and run together into a smooth slope. On High they
  are clear. It is the same piece in every hall that has it, so it matters more than anything else on this page. A darker riser in the piece would
  probably do it; I haven't tried it.
- **7: thin bright lines on the pilasters.** Low draws no sun shadows, so the pilasters' west sides are lit on a front that lies in the shade. They come from
  the façade style, not from the map; no step can paint them.

## Already on somebody's list

The stair halls' colours, the wide bare pane over the halls' stair doors and the white hairlines between the arches' stones (campus session); the lawn at the west wing's
sill, its doubled oak doors and the floorboards upstairs (my list 211); the washrooms' furniture (my list 223).

## Checked, with list and patch in

| | |
|---|---|
| Blocks, props, kinds, lights, tiles | the same before and after: 2,784, 1,444, 120, 221, 258 |
| Walks between 63 places in the hall | 7,812 of 7,812 in each of the three body sizes |
| The bots' 1,888 ways | all found, each exactly as long as before |
| 60 bodies for 20 s at random in both homes and the wing, small and large | none caught. This was before I moved the armchair by 9 cm and the doorway by 5 |
| Gaps only just as wide as a body | none new, two fewer than today |
| Tests that read the map or the pieces | ten files, 415 tests, and the whole-map check of this map: green. The full suite hasn't run |
| Together with my lists 211 and 223 | goes on in either order, the same map (without the patch) |

**Not proven:** how it looks on a real graphics card, and the frame rate. A longer reach makes a lamp count for more surfaces; I haven't measured draws or times.
