# A walk through Harlan Pryce as it lands

25 December 2026, Athletics session, for lane B's lead. **Nothing I saw has to come off the map.** Five mends cost no
block, prop or lamp: four stand in a step list, one is a patch of three numbers to a piece. Two ideas have a price. Nothing here is on the map.

**What you decided (17:25 UTC):** the list yes, in the small landing with the houses' back doors; the patch with the third set of pieces; the washroom's lamp yes; the other three if at
least 8 lights stay free; the stair halls after the last count of props; the end stairs to the campus session, the pilasters' lines to lane A. What came of it stands under [the count](#the-count).

Walked: `wip/play-round-8` at `a0fa7d7d1` (map content `cfe5a188622f`: the hall, the joined paths, the lamp and `walk`). Every room on the three
floors, both stair ends, the washrooms, the middle, the west wing and once round outside: 229 pictures standing and 151 from the small body's
height, each on High and on Low, at 15:00, from a software renderer. I looked at all of them on contact sheets, and at the places below larger. (The small body's were taken with the
patch below already in the build.)

**[The sheet](pictures/40-walk-pryce.jpg)** (the numbers below are its numbers).

## (a) What can go away for nothing

[`steps-walk-pryce.json`](steps-walk-pryce.json), 17 steps, `SEED=231`; the last one is the washroom's lamp from (b), 1 light. **It goes on after `walk`:** the last steps change a pier that `walk`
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

The lists: the washroom's lamp is step 17 above; [`steps-walk-pryce-ceilings.json`](steps-walk-pryce-ceilings.json), 3 steps, `SEED=232`, holds the other three, so that they can be left out; since 25 December, 19:36 UTC, with a reach of 5.5 m, below;
[`steps-pryce-stair-halls.json`](steps-pryce-stair-halls.json), 24 steps, `SEED=233`, an honours board and two benches side by side for each of the four stair halls: **12 props, no new kind,** the estimate of draws unchanged. No new gap
just as wide as a body. [Pictures, High](pictures/41-pryce-stair-halls.jpg); I looked at Low too, with the same portrait in all four. It is modest: the rooms are still large and quiet, and one bench looks small on that wall. The pictures show one; you chose two side by side (17:38 UTC), which the list holds now and I haven't pictured.

### The three lamps with a shorter reach (25 December, evening)

**Decided by the lead, 20:09 UTC: list 232 stays out, 231 lands alone.** The brown of the ceilings is looked at where it comes from, in [LOW-SUN-INDOORS.md](LOW-SUN-INDOORS.md).

Capacity measured the three lamps at 8 m: too dear on Low. The list now has them at **5.5 m**, same places, same strength. They end 0.6 m above the upper floor's boards. Pictures from this container (software), hour 15:00, on main `811eeb23c` with list 231.
Mean brightness (0 to 255) of the picture's top quarter, mostly ceiling:

| | Low: none | 8 m | **5.5 m** | High: none | 8 m | **5.5 m** |
|---|---|---|---|---|---|---|
| Entrance hall | 117 | 158 | **130** | 127 | 171 | **140** |
| By the stairs | 107 | 155 | **120** | 113 | 163 | **127** |
| The arch between stairs and corridor | 108 | 172 | **132** | 114 | 181 | **139** |
| Corridor | 130 | 142 | **132** | 133 | 144 | **134** |

- **The ceilings stay nearly as dark as before:** about a quarter to a third of what 8 m gave, still brown and coarse; in the corridor nothing one would see. What one does see is the arches' undersides, no longer near black.
- The floor above: four views, Low and High, no difference beyond what two pictures of the same place differ by anyway.
- Tried besides: 5 m from just under the floor (-0.1): 1 to 6 brighter than 5.5 m, but 0.9 m into the floor above. Without the corridor's lamp: the arch by the stairs stays dark (110).
- Not measured here: the cost.

[Pictures, Low, none / 8 m / 5.5 m](pictures/43-pryce-lamps.jpg).

## The count

Every planned list of the four sessions, one after another with the campus session's `join-all.sh`, on this walk's map with all four hidden lamps in (17:33 UTC):

| | Blocks | Props | Kinds | Lights | Draws, estimated |
|---|---|---|---|---|---|
| Limit | 3,000 | 1,500 | 120 | 256 | 136 |
| Now, with the four lamps | 2,784 | 1,444 | 120 | 225 | 131 |
| With the gym | 2,829 | 1,444 | 120 | 227 | 131 |
| With the churchyard and the five halls | 2,816 | 1,492 | 118 | 229 | 129 |
| With everything | 2,932 | **1,499** | 116 | **235** | 129 |

- **21 lights stay free, so the three lamps go in** (you asked for 8).
- **The stair halls don't fit: one prop is free, they need twelve. They wait until DeVarne has landed and the washstand pairs are in.** The washstands two by two ([SINKS.md](SINKS.md)) would give 50 back for one kind.
- Not in the count: the short walks to the front doors (13 paths) and the bots' look-outs (13 hints). The checkout I counted in lacks what they need; neither holds a lamp or a prop.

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
| Blocks, props, kinds, lights, tiles | the same before and after, without the lamp: 2,784, 1,444, 120, 221, 258 |
| Walks between 63 places in the hall | 7,812 of 7,812 in each of the three body sizes |
| The bots' 1,888 ways | all found, each exactly as long as before |
| 60 bodies for 20 s at random in both homes and the wing, small and large | none caught. This was before I moved the armchair by 9 cm and the doorway by 5 |
| Gaps only just as wide as a body | none new, two fewer than today |
| Tests that read the map or the pieces | ten files, 415 tests, and the whole-map check of this map: green. The full suite hasn't run |
| Together with my lists 211 and 223 | goes on in either order, the same map (without the patch) |

**Not proven:** the walks, ways and tests above were run without the hidden lamps, which touch nothing solid. Also open: how it looks on a real graphics card, and the frame rate. A longer reach makes a lamp count for more surfaces; I haven't measured draws or times.
