# The owner's marked walks, four small findings, and the dining hall's side aisle

1 January 2027. Steps [192](../../map-briefs/st_johns/steps-192-marked-walks.json) (the walks), [193](../../map-briefs/st_johns/steps-193-pryce-upper-west-room.json), [194](../../map-briefs/st_johns/steps-194-pryce-plant.json), [195](../../map-briefs/st_johns/steps-195-wexcombe-table.json) and [196](../../map-briefs/st_johns/steps-196-field-guns.json) (the findings). Only the map's file changes.

## Lantern Hall and Brennock (192)

![Before and now, High](library.jpg)

- Red brick runs on through the junction to the avenue's near edge, 3 m wide as before, where the cobbles were.
- Brennock's west door has a brick link 3.5 m wide to that walk. It ends at the door's stone step and makes no second way to the road.

## Across the avenue (192)

![Before and now, High](crossing.jpg)

- One brick approach, 6 m wide, from the verge to the side walk and the fountain's brick. It takes in the road corner by the walk to Harlan Pryce's east door.
- The strip outside the curved seat is brick too. The planting inside the curve stays. No grass sliver is left from the 10:17 side, and the asphalt is clear.

## Harlan Pryce (192)

![Before and now, High](pryce.jpg)

| From the walk's edge (minus: the walk ran through it) | Before | Now |
| --- | --- | --- |
| End pier | -1.30 m | 1.20 m |
| Stepped wall | -0.97 m | 1.79 m |
| Banner post, east / west | -1.23 m / 0.85 m | 0.96 m / 0.68 m |
| Raised bed by the east door | -0.90 m | 0.14 m |

The gateway's piers and its 4 m did not move. The two pictures of the east door were taken with the walk 20 to 30 cm nearer the bed than it lies now; the Low picture below shows it as it is.

## Where the paths came from

All 64 were in use. Four pairs of runs of the same width and look are one run each now: the walk through the archway on x = 8, the gatehouse's walk (both go on under the floor there), the path past the cabins across the dirt road, and the dirt road north. The map still has 64 of 64.

![The fault and the four joined runs, both ways](joined.jpg)

In the first version a strip of cobbles showed through the archway's paving: the ground there came up to 5 cm under it, and the walk is drawn 7 cm over the ground. The ground under both floors goes down in step 192 now, before the runs are joined. The cobbles lie 4 cm under the archway's paving and 2 cm or more under the gatehouse's boards. Nothing shows from either side or from inside, High and Low.

## Four findings, each seen first (193 to 196)

![Before and now, High](four-findings.jpg)

- **Harlan Pryce, upper west room:** its front stood 54 cm back and it had no washstand. It is flush with the hall now, with the sink and mirror, as the room in Wexcombe since step 185.
- **Harlan Pryce, upper lounge:** the plant's leaves stood in the leather chair. The chair moved 12 cm.
- **Wexcombe's dining hall:** the small table by the end wall stood 8 cm in it, with two chairs inside the wall. It stands 60 cm further in.
- **Heritage Court:** both field guns hung over their pads, by about 4 and 8 cm. They stand on them.

Seen on the way, not changed: between two front stones of a gun's pad one can see a thin line of lawn up close.

## Wexcombe's dining hall: the side aisle (197)

![From both ends, from above, and on Low](dining-aisle.jpg)

- Each of the six small tables left 80 cm to the arcade's pier beside it. A standard body is 80 cm wide, a large one 94 cm: both got stuck there, on main too. Only the small body passed.
- All six stand 35 cm nearer the outer wall ([step 197](../../map-briefs/st_johns/steps-197-dining-aisle.json)), 1.15 m from the piers. The two beside a wall pier also stand 70 cm further along, clear of it, and the first table 10 cm.
- All three sizes get past every table now, both ways. `packages/shared/test/diningAisle.test.ts` keeps it so, and shows that the old places stop the large body every time and the standard one most times. Bots plan the way through as well.
- No chair stands in a wall, under a sill or in a banner.

## On Low

![The walks and the findings, Low](low.jpg)

## Checks

| What | Result |
| --- | --- |
| Bot walks, 11 ways both ways, standard and large bodies | 88 of 88 each, as before |
| Bots into the upper west room and through the upper lounge | all arrive |
| Steepest place on the walks | 4.5 cm in 25 cm (3.5 before), by the library and at the approach's south edge; no step |
| Overlapping surfaces on this map | none found by the test |
| Saved, opened in MapMaker, saved again | the same, byte for byte |
| Counts | paths 64 of 64, solid blocks 2,930 of 3,000, pieces 1,416 of 1,500 |
| Drawing, eight places on the walks, in the Harlan Pryce hall and in the dining aisle, twelve ways round each, against main's map | High: 200.5 draws before, 200 now (middle), 308 and 306 (most); Low: 166.5 and 166.5, 265 and 266. Triangles the same to 0.2 % in the middle |

Not done: frame times, a film for flicker in motion, and walks by hand in the game.
