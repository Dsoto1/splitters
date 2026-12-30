# St. Jasper's: front doors that work (step 167), and what working room doors would cost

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

## 2. Not built: the halls' room doors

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

**Recommendation:** the 54 first, as a choice of the pieces, open at the start: the halls look and play as now, and a player can shut a door. The 116 only once the 1.5 m size exists. The 28 at sealed rooms stay shut; what lies behind the 4 office doors I have not looked at.
