# St. Jasper's: front doors and room doors that work (steps 167 to 170)

30 December 2026. Owner: replace old leaves at usable openings.

## 1. Built: seven doors

![By day on High and Low, at night on High](doors.jpg)

- The front doors of the six houses (shut at the start) and the Lantern Hall's red door (open at the start) are MapMaker's Dorm door now, opened and shut with Use. The still leaves and their collision are gone. Each hangs on the same side and swings the same way as the old leaf.
- **Colour:** three houses and the hall are red as before; that finish is new on the Dorm door (a fourth look of our Painted Door Leaf; the map format knows the word already). The three blue ones are the door's navy, which looks alike.
- **Frames:** the dark oak every Room doorway's frame is of can't be painted on the map. On the houses pale boards in the trim's white lie over it, outside the opening (step 169); a dark strip of 6 cm stays round the leaf. (Boards that reach 2 cm into the opening shut the bots out of all six houses.) [Pictures](pale-frames.jpg), High and Low.
- **Way through:** the old frame left 1.85 m, the working door 1.84 m.
- Four bots from each side at once, at each: all eight through, opened once, never shut. The whole campus: 37 of 38 doors; the third freezer 7 of 8, as before.
- Saved and opened again: the same byte for byte. Props 1,469 of 1,500, kinds 119 of 120, solid blocks 2,846 of 3,000. Map format as before.
- The wedge of lawn over the paving at the house by (58, 124) is gone (step 168): laying the brick walk into the ground had raised it, and the walk lies on top of the ground now.

## 2. The halls' room doors: counted and tried first

| Still leaves | How many | Can one go in? |
|---|---|---|
| Open, 2 m (`oak_open`): classrooms 23, offices 14, Harlan Pryce's centre 14, stair ends 3 | 54 | yes |
| Open, 1.5 m (`oak_slim_open`): dorm rooms, 2 of them loose | 86 | yes |
| Open, 1.5 m, in one piece with the room's furniture (`cadet_door`): dorm rooms | 30 | yes |
| Open pairs at stair lobbies, porch and the officer's flat | 11 leaves | yes |
| Shut: 28 at the dorms' sealed rooms, 4 at offices in DeVarne | 32 | no |

**The 54 of 2 m**, tried on a copy as played, all shut at the start:

| One match of 6 minutes, 32 against 32, one seed | Now | With 54 working room doors |
|---|---|---|
| Doors in the match | 38 | 92 |
| Doors, zones, vehicles, buttons and the like together (advised limit 300) | 43 | 97 |
| Mean time per tick | 5.14 ms | 5.40 ms |
| Walks through any door | 362 | 343 |
| Walks through those 54 | (not counted) | 15 |
| Standing 5 s at a door | 2 | 4 |
| Pressed again within 5 s; for nothing | 0; 0 | 2; 4 |

Four bots from each side at each of the 54: all eight through at every one. They need no new engine work: the pieces (Classroom Bay, Admin Bay, Barracks Centre, Stair End Bay) would get a choice, Room doors: still or working. A door is sent to players only when it changes, and all of them with every full picture of the match. Draw calls were not measured; 70 doors cost 2 to 18 a picture on 29 December (docs/verify/2026-12-29-doors-82).

**The 116 of 1.5 m** can't work today. A working door is 2 m or 3 m wide; bots pass a 1.5 m doorway only on a link that belongs to the still open leaf. It takes a third door size, a link that closes with the door, and work on the one-piece dorm rooms, whose walls are part of the floor tile. For 30 of them the leaf would first have to come out of the furniture piece again, which was made to save one prop a room: 30 props more, with 1,469 of 1,500 used. A new size probably needs a new map format number.

**Recommendation:** the 54 first, as a choice of the pieces, open at the start: the halls look and play as now, and a player can shut a door. The 116 only once the 1.5 m size exists. The 28 at sealed rooms stay shut; behind the 4 office doors in DeVarne lie bare rooms (the Admin Bay's choice "North one shut": nobody goes in, to save furniture), so they stay shut too. (Since then furnished and opened: part 4.)

## 3. Built: the 54 doors of 2 m (step 170)

![One room of each kind, from the hall and from the room, open and shut, High](room-doors-high.jpg)

[The same on Low](room-doors-low.jpg), from the room.

- **A choice of the pieces:** *Room doors: Standing open / Opened by hand* on the Classroom Bay (2 doors), Classroom Entry Bay (1), Stair End Bay of three floors (3), Admin Entry Bay (2) and Barracks Centre (17 in all its forms). The Admin Bay has eight choices already, the most a piece may have in the map format, so there it is two more values of *Offices*. Standing open stays the first choice: other maps and saves are as they were (`packages/shared/test/roomDoors.test.ts`).
- **On St. Jasper's:** classrooms 23, offices 14, Harlan Pryce's centre 14, stair ends 3. Each has the Dorm door's look; the four kinds of old leaf (plain, half-glazed, diamond panels, dark) are one kind of oak door now, dark ones walnut. Props 1,415 of 1,500 (54 fewer), kinds 118 of 120. Map format as before.
- **In the wall:** each hangs in the middle of its wall. (Hung where the old frame stood, those in Harlan Pryce left a gap of 30 cm on the room side.) In walls 30 cm thick the oak lining stands out 10 cm on both sides, as at the working doors DeVarne had already.
- **The swing:** corrected on 31 December. The first check left out furniture that can break and measured turned pieces as if unturned. Done again: 53 of the 54 had 6 cm or more; in one classroom (-5.7, 0, -74.7) a bookcase stood 3 cm from the open leaf. Nothing touched. Moved in step 172 (part 5).
- **Shut on somebody:** 324 tries, a player standing in six places in the doorway or the swing of each door. Nobody was moved or ended up in a leaf; the door waits (it ended shut in 108, where nobody was in its way).
- **Four bots from each side** at every door: 91 of 92; the third freezer 7 of 8, as before.
- Saved, opened and saved again: the same byte for byte.

| Six minutes, 32 against 32 (capture the flag) | seed 1 | seed 2 | seed 3 |
|---|---|---|---|
| Walks through a door, before / now | 315 / 351 | 365 / 296 | 295 / 307 |
| Times a door was opened | 11 / 13 | 11 / 11 | 10 / 8 |
| Standing 5 s at a door | 3 / 2 | 0 / 0 | 0 / 0 |
| Pressed twice, or for nothing | 0 / 0 | 0 / 0 | 0 / 0 |
| Mean time per tick, ms | 5.42 / 5.53 | 5.64 / 5.63 | 5.23 / 5.29 |

("Before" counts only the 38 working doors of then. No bot shut a door, so all 54 stayed open.)

**State sent** (the part of an update with doors, flags and the like, as text before packing): 157 bytes on average before, 169 now; the full one now and then 9,395 and 10,097.

**Draw calls,** 9 places at the doors, 4 ways each, the least of five frames:

| | Still leaves | Doors open | Doors shut |
|---|---|---|---|
| High, median / most | 209 / 294 | 212 / 295 | 210 / 297 |
| Low, median / most | 186 / 258 | 188 / 259 | 188 / 259 |

On average 2 more a view. Triangles the same within 1 %. A shut door hides nothing from the drawing: the room behind is drawn all the same.

Not tried: players among the bots, other modes, a real graphics card.

## 4. DeVarne's four offices (step 171) and the half-glazed leaf

![The four offices, from the hall, from the door and from inside, High](offices-high.jpg)

[The same on Low](offices-low.jpg), from the hall and from inside.

- **Four small offices that differ:** in the basement two clerks' desks with books and a filing cabinet, and a store clerk's room with keys, a map, files and shelves; on the upper floor the dean's (dark desk, two armchairs, red rug, trophy case, portrait) and a counsellor's (desk, sofa, blue rug, plant, picture). No new kind.
- **Doors:** working ones, by hand, **shut at the start**. One more value of the Admin Bay's *Offices*: "Both by hand, the north one shut at the start" (`packages/shared/test/roomDoors.test.ts`).
- **Way in:** inside, from each door to the far wall, 2.4 m is free in three rooms and 1.9 m in the clerks' (1.5 m asked). Nothing stands in a door's swing.
- **Four bots from each side:** 8 of 8 at all four doors. Over the whole map 95 of 96 doors; the third freezer 7 of 8, as before.
- **Counts:** props 1,436 of 1,500 (21 more), kinds 117 of 120 (the old shut leaf is gone), solid blocks 2,846 of 3,000, lights 233 of 256. Saved, opened and saved again: the same byte for byte.

**Draw calls** in the corridor beside the four doors, 4 ways each (16 views), the least of five frames:

| | Before | Doors shut | Doors open |
|---|---|---|---|
| High, median / most | 236 / 269 | 237 / 269 | 237 / 269 |
| Low, median / most | 198 / 223 | 199 / 223 | 198 / 223 |

The most any one view gained: High 3 shut and 3 open, Low 5 shut and 2 open.

**The half-glazed leaf** is a look of the Dorm door: oak below, four frosted panes above the lock. The offices whose fronts had such a leaf have it again. It uses the finish `sand`, a word the map format already has (sandblasted), so there is no new format and no new kind; on the door's card in MapMaker it reads "Sand".

- **Drawn on the leaf, not a hole in it**, like the glazed doors of the gym look on main: nobody sees through, neither player nor bot. Its body is the oak leaf's to the millimetre, and every door counts as wood for shots (`packages/shared/test/madeDoors.test.ts`, `tools/content/test/doorLeaves.test.mjs`).
- **Sight through the four shut doors,** hall to room at eye height: blocked before, blocked now.
- **Shots:** the old shut leaf was 16 cm of wood, a working door is 8 cm. All 34 guns with an energy go through both; a round loses 80 now where it lost 160 (a pistol's round has 450). That comes from the door working, not from its look.


## 5. What the leaves swung into, and the basin in the gym (step 172)

Lane B found four leaves that end in something. All four were so, and measuring every door found three more close calls:

| Door | Was | Now |
|---|---|---|
| Lantern Hall's side door (9.8, 0, 44.3) | 29 cm into the wall, over its window | two leaves (Oak entrance) |
| Piano hall's west door (-91.8, -0.7, -126.1) | 31 cm into the wall | two leaves |
| Red chapel's rear door (112, 2.4, -67.8) | 26 cm into a pew | two leaves |
| Lantern Hall's cellar, double door (6.2, -4, 56) | 25 cm into a bookcase | bookcase 33 cm on |
| Aldergrove Hall's front door (44.3, 0, 24) | its foot 4 cm into the paving slab | slab 15 cm out |
| Piano hall's inner door (-76, -0.7, -127.8) | touched the serving line | serving line 10 cm on |
| Classroom's study (-5.7, 0, -74.7) | 3 cm from a bookcase | both bookcases there about 23 cm on |

![Before and now, High, the doors stood open for the picture](door-swings-high.jpg)

The three single leaves were 3 m wide and turned past a right angle; the older Oak door can't be turned round or hung on its other side in a building's wall. The Oak entrance in the same opening has two leaves of 1.44 m that open away from people: way through, place and "by hand" stay.

**The gym's washroom** (112.9, 0, 4.8): nobody walks into the gap between basin, wall and tower, but someone who falls in from the basin was caught, at 2 of 128 spots tried. The basin stands 40 cm nearer the tower: 214 spots tried, all walk out.

**A test on the map:** `packages/shared/test/doorSwings.test.ts` turns every leaf of all 96 doors and wants 6 cm to every solid thing but its own wall, breakable furniture included. On the map before this step it names exactly these seven.

Four bots from each side: as before, 8 of 8 at the five doors named above that bots were sent through again, 95 of 96 in all (the third freezer 7 of 8). Counts unchanged: props 1,436, kinds 117, solid blocks 2,846.

Not tried: players among the bots, a whole match after these steps, draw calls after step 172, a real graphics card.
