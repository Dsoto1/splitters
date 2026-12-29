# St. Jasper's: which 14 entrances get the new doors (MODULAR-DOORS, step 5)

Lane A, helper 3, 29 December 2026. **Placed the same day** (steps 127 to 134; pictures: docs/verify/2026-12-29-stj-doors). The finishes in the table are the ones that stood after looking at them.

**How it was chosen.** Bot routes on the map as it is (`maps/st_johns.json`), from each of its 82 starts, flags, hills and pickups to every other: 6,642 routes, all found. Counted: how many go through each doorway a door fits in. Bots tell the first 14 openings of a map apart, so these come first in the map file, in this order. Positions are map metres (x, height, z).

| | Where | Routes | There today | New door | Later |
|---|---|---|---|---|---|
| 1 | Harlan Pryce, east end (-76, 0, -80) | 473 | a still oak leaf, open | Dorm, oak, number plate none | by itself |
| 2 | Chapel, rear (11.75, 0, 56) | 415 | Arched door, moves | Chapel, round, oak | by itself |
| 3 | Chapel, main front (-41.6, 0, 56) | 371 | two still arched leaves | Chapel, round, red | by itself |
| 4 | DeVarne, north end (48, 0, -28) | 313 | two still slim leaves, open | Dorm, oak | by itself |
| 5 | Student Hall, north front, west (-86, -0.65, -112.25) | 295 | Oak door, moves | Oak entrance, oak | by itself |
| 6 | DeVarne, west porch, upper floor (36, 4, -48) | 277 | a still oak leaf, open | Dorm, oak | by itself |
| 7 | Wexcombe, east end (76, 0, -88) | 255 | a still oak leaf, open | Dorm, oak | by itself |
| 8 | Student Hall, north front, east (-76, -0.65, -112.25) | 237 | Oak door, moves | Oak entrance, oak | by itself |
| 9 | Red Church, front (100.25, 2.4, -60) | 232 | Arched door, moves | Chapel, pointed, oak | by itself |
| 10 | Brennock, west end (-44, 0, -72) | 154 | a still oak leaf, open | Dorm, oak | by hand |
| 11 | Red Church, north side (112, 2.4, -52.25) | 174 | Oak door, moves | Oak entrance, weathered | by hand |
| 12 | Chapel's cellar (6.2, -4, 56) | 162 | Oak door, moves | Oak entrance, oak | by hand |
| 13 | Health Center, north (-54, 0.15, -140.25) | 161 | Oak door, moves | Gym, grey | by hand |
| 14 | Post Office, north (144, -7.5, -124.25) | 161 | Oak door, moves | Gym, navy | by hand |

First on the list in Brennock's place: the pool's street door (168, 0, 4.25), 193 routes. It fell out while placing: the landing inside lies 25 cm above the doorway's foot, so leaves would cut through it. Next in line: the locker wing's west side (163.75, 0, 5.75), 140, Utility; the Red Church's south side (112, 2.4, -67.75), 107, Oak entrance.

**By itself or by hand.** All 14 open by themselves until bots open doors by hand. "Later" is for then: the busy ones (over 200 routes) go on opening by themselves, so that no fight stops at a handle; the five quieter ones by hand.

**What it changes on the map.** Eight doors that move get a new look, six doorways get a door that moves (as placed: Harlan Pryce, the chapel's front, DeVarne twice, Wexcombe, Brennock). The other ten doors that move stay as they are and come after these 14: 24 in all. The still leaves in 1, 3, 4, 6, 7 and 10 go, or two doors stand in one opening.

**Left out on purpose.** The passages (4 m arches, 5 m Wide openings, the Coldbrook Gate): no door is made for them. The dorm rooms' 1.5 m leaves: step 7. The houses outside the campus: hardly a route goes there.

**To look at while placing**
- A Room doorway is 2 × 2.6 m, and only Dorm and Utility fit in it: so the ends of the halls get a Dorm door, not the Oak entrance.
- 2, 3 and 9 have the Arched doorway, 3.6 m high. The Chapel door brings its own, 3.2 m, so the wall over it changes a little.
- Room for the leaves: whether a post, a bench or a step stands where they swing was **not** checked.
- Doors take routes: the bots' ways and the frame times, 32 against 32, before and after.

## What the doors cost to draw (29 December 2026)

Counted by mesh and by pass at four starts, High, one view, all doors shut and resting: **14 to 17 draws a picture**, 8 to 10 for the leaves and 6 or 7 for their ironwork. All of them are in the main pass: the kept shadows (DOOR-SHADOWS) draw nothing for a door that rests.

- Leaves of one kind and finish already share one mesh, drawn as instances, and so does each kind of ironwork. The draws come from the number of kinds on the map (nine leaves, six pieces of ironwork), and one more where a kind is seen at two levels of detail at once.
- Leaving the ironwork out far off was tried and dropped: 0 to 3 draws.
- **What fewer would take (not done).** All of them have one of two materials, `kit_wood` or `kit_painted_metal`. Leaves and ironwork that rest could be one batch for each material, which would make about 2 to 4 draws of the 14 to 17. It needs a batch that takes different models at their own levels of detail, that lets a door go as it starts to move and takes it back at rest, in the same picture, without a gap or a doubled leaf; and the kept shadows, the number plates and split screen have to follow it. That is new code beside `madeDoorVisuals.ts`, with checks to the pixel, not a small change in it.
