# A walk through the first buildings, put right

25 December 2026, campus session. **Not on the map.** Lane B's lead decided it (12:34 UTC): a small landing of its own, after Harlan Pryce and the small mends.
`bash docs/map-briefs/st_johns/scripts/landing.sh <a checkout> walk` does it: `draft-front-walk.json`, 54 MapMaker steps (`SEED=159`), and `patches/painted-door.patch` unless it is there already.

![Before and after, High and Low, 15:00](1-corners-and-doors.jpg)

| Row | Where | Before | After | Steps |
|---|---|---|---|---|
| 1 | the health center's sick room | 92 cm between the bed's foot and the desk: a large body doesn't get behind the bed | desk and chair 20 cm along the wall | 40, 41 |
| 2 | the gable house's kitchen | 80 cm between the fridge and the table: a usual body only just gets through, a large one doesn't | the table 25 cm away | 42 |
| 3 | the cottage | 61 and 75 cm beside the round table: nobody walks into the corner behind it | the table and its two chairs 45 cm north and 20 cm east | 43 to 45, 52 to 54 |
| 4 | Harlan Pryce's low west wing | the red cap of the old hall's buttress sticks out of the room's corner beside a narrower pier | one stone pier from the floor to the ceiling, 74 by 78 cm, holds both | 46, 47 |
| 5 | the houses' painted doors | on High they look like scratched velvet | smooth gloss paint | the patch |
| 6 | the six houses' porches | posts and beams in old, flaking paint, grey beside the white windows | the windows' smooth white | 1 to 29 |
| 7 | the long house's garage | the way in goes right up to the ceiling; the window at the back is an empty hole | a white head board, 3.05 m clear below it; a sash window | 35, 38, 39 |

![Four small things](2-small-things.jpg)

| Row | Where | Before | After | Steps |
|---|---|---|---|---|
| 1 | the health center's gables | the white boards under the green crosses in flaking paint | smooth paint | 30, 31 |
| 2 | the hall south of Tamarack Street, west room | a dark slot between the ceiling's board and the wall | the board reaches the wall | 36, 37 |
| 3 | the farmhouse | two bookcases part the room, both with their plain backs to the hearth | the one by the door shows its books | 32 |
| 4 | the rectory's kitchen | the stove stands in the corner, its door 28 cm from the sink's side | stove and cupboard have changed places | 33, 34 |

**Four gaps only just as wide as a body** (steps 48 to 51, no picture; a body gets stuck where it has 1 or 2 cm to spare):

| Where | Before | After |
|---|---|---|
| the rectory's living room, armchair and bookcase | 96 cm: too close for a large body (94 cm) | the armchair 15 cm away |
| the rectory's kitchen, table and wall | 82 cm: too close for a usual body (80 cm) | the table 20 cm away |
| the long house, sofa and wall | 94 cm: too close for a large body | the sofa 15 cm away |
| the cottage, behind the sofa | 96 cm: too close for a large body | the sofa 8 cm nearer the wall: a large body doesn't get in, the others get in and out |

In the rectory nobody was caught in the tries by lane B's lead and the Capacity session. Beside the two sofas a large body put there by hand could not move; now the standard and the small body get out behind the cottage's, the standard and the large one beside the long house's.

Steps 1 to 39 and the doors' paint are the Architecture session's (its walk through the nine buildings: `WALK-FRONT.md` on its branch), rows 1 to 3 come from the Athletics session's search for corners that furniture shuts off (`OPENINGS.md` on its branch).

**It costs two solid blocks** (the garage's head, the pier); no prop, no kind of prop, no light.

**What stays:** the thin line round the doors' panels breaks into dashes from about 2 m away at 1280 by 720 on High. The table in the cottage moves further than the 10 to 25 cm first thought of: with less, a large body still doesn't get round it.

## Checked

| What | Result |
|---|---|
| The steps | none refused, the same change on five maps (own number `ac878a090b8b`): main's after the small mends (`83d32d6b4110` → `0d43b45c689e`), the same with the lowered starts, the next train's, on top of the third set of pieces, the finished copy |
| The one command | on the next train's own commit (`wip/paths-pryce`, 2160f24416), 41 s: "The lists change exactly what they were checked to change". By hand afterwards: `pnpm content:rebuild`, for the two doors' pictures in MapMaker's palette |
| MapMaker's own page | the 54 steps taken there give the same map |
| Counts after it | 2,784 of 3,000 solid blocks, 1,444 of 1,500 props, 120 of 120 kinds, 221 of 256 lights, 131 of 136 draws |
| Tests | all 54 files that read this map: 1,059 passed, none failed; the kit pieces' three files with the new doors: 134 passed |
| Flickering surfaces | none among 214,878 |
| Map check | right, with the same four old notes as before; bots: no trap, 1,888 of 1,888 ways as long as before |
| Gaps as wide as a body | 468 places after, 479 before; none is new |
| Into the opened corners, walking, running, jumping, crouching | before, the cottage's corner only by jumping, the gable house's and the health center's for a large body only by jumping; after, every size in and out every way |
| The Capacity session's whole check | nothing failed (13:33 to 13:45 UTC): 980 of 980 walks in each of the three sizes, headroom at least 2.60 m; 35 runs with 5,040 bodies let loose, none shut in, none caught; 93 of the 96 double walls, as after Harlan Pryce; no floor newly out of reach, no narrow gap that wasn't there before |

Pictures: software, 15:00, High and Low, all looked at. Steps 48 to 51 move furniture by 8 to 20 cm and 52 to 54 set the cottage's table on its floor; they have none.
