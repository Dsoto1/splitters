# St. Jasper's: doorsteps, oak doors, two lamps, and the arches (31 December 2026)

What the walk of the campus at night found (branch `wip/stj-night-walk-20261231`, points 1, 2, 3, 5, 6 and 7), mended. Step 175 is the doors and doorsteps, step 176 the two lamps (a step of its own, so it can be left out). Points 4 (light through walls on Low) and 8 (the house doors) stay as they are.

## Step 175: doors and doorsteps

| Where | Before | Now |
|---|---|---|
| Aldergrove Hall's front door | 15 cm of grass across the paving, since step 172 | the lower slab reaches the upper one |
| Lantern Hall inside, red chapel north east, health center east and west, student hall south and south east, post office | the older Oak door, one leaf of 3 m in broad stripes | the Oak entrance, opened by hand |
| Student hall's two front doors, red chapel's north and north east doors | the floor's dark edge over the path | a stone in front, 3.6 m wide, 60 cm deep, 2 cm under the floor |
| Harlan Pryce, Wexcombe's east end, the health center's front | 18, 28 and 8 cm of grass between landing and door | the landing reaches the door |

The red chapel's north east door opens outwards only: a wooden platform stands right behind it, and leaves opening both ways would have gone through it.

All 26 outer doors but the three freezers' were looked at from standing height at noon before the change. Aldergrove's was the only paving with a gap in it. Left as it is: 20 to 50 cm of grass between path and door at the health center's two side doors; the post office's door stands on plain grass, with no path.

![Doors at noon and at night, High](doors-high.jpg)
![Doors at night and at noon, Low](doors-low.jpg)

## Step 176: two lamps at the red chapel

MapMaker's own wall lamp, warm (`#ffe0b0`, strength 0.6, reach 8 m), beside the front door and beside the north east door. By the front the gable's trim hangs over the wall, and a lamp under a roof burns all day; so it stands 26 cm out on a small white bracket. With the time of day running, as in a match, both are out at noon and lit at 19:00 and 23:00. Where the time stands still they are lit at every hour, as every lamp of a map is.

Lights 233 to 235 of 256. Draw calls from three places round the chapel, twelve ways each: median High 207 to 208, Low 185 to 186.

![The lamps](lamps.jpg)

## The arches (points 5 and 6)

- **The mess hall's arch: no fault.** The dark strokes are the undersides of the two corbel stones and of the first stones over them, seen from below, and the ends of the skirting. The stones have the wall's own colour, so nothing else of them shows. Nothing changed.
- **The great chapel's rear arch: the piece's shape** (`core.door_front_pointed`, made by `docs/map-briefs/st_johns/scripts/tiles-door-front.py`). The joints between the stones were 3 cm deep and the ring behind them ended 2 cm short of the arch's inner edge and 3 cm short of its outer one: each joint was a lit notch. Now 1.5 cm deep, and the ring reaches both edges; from nearby a small tick is left at each joint, as at any stone joint, and from the path none is seen. Test: `packages/shared/test/pointedFront.test.ts`. The piece stands on no other map.

## Found on the way: light through the Oak entrance

With a lit room behind it, a row of light dots stood along the top of both leaves: the leaf is hollow, and the grooves between its planks were open at their ends. A board inside the leaf shuts them (`tools/content/kit/doors.mjs`), on every map with that door. Test: `tools/content/test/doorLeaves.test.mjs`, which found 20 open looks through one leaf before. Stray light pixels in the picture below: 37 before, none now; at 23:00 34, none now. (The sheets of the doors above were taken before this mend.)

![Arch and door, before and after](arch-and-leaf.jpg)

## Checked

- Swing test: none of the seven new doors comes within 6 cm of anything.
- Four bots on each side at every door: through all seven, 56 of 56. All 96 doors: 94 without a stop; at two of the three freezers 7 of 8 came through. On the map before this step it was one freezer; which one changes from run to run.
- The 50 test files that read this map: 1,155 passed. Tiles, set pieces, doors, arches and the kit's own: 87 files, 1,007 passed, 1 skipped, 1 failed: the stored copy of every tile (`tiles-resolved.json`), which still had the arch's old joints. Written again on purpose; only `core.door_front_pointed` differs in it, and its 3 tests pass.
- Again with main merged in (117f40a67): a full content rebuild that changed nothing, types, `content:check`, and the same 137 files: 2,164 passed, 1 skipped, none failed.

Not tried: Medium, a real graphics card, a whole match on this state, the whole prepush, the browser flows.
