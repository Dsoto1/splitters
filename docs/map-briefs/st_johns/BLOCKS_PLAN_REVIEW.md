# Lane A's plan for blocks, groups and fit-outs, read for St. Jasper's rooms

2026-12-22, about `docs/MAPMAKER_BLOCKS.md` (`wip/notes-lead`). Measured on today's map and the drafts. **The plan fits
these rooms:** all 148 cadet rooms are 3.88 x 5.58 m, inside its range, and bots reach the bunk in all 120 open ones.

## What to mend or add

1. **Landing 10 and the halls wait for each other.** It waits for emptied halls; the halls are emptied only together with it.
   Let it land without the map. Each hall then changes over in one step list.
2. **The door leaf belongs to the cadet room.** Its doorway (1.5 m) is too narrow for the bots' routes, and the open leaf carries
   their way in (`sim/passages.ts`). Leaves, not working doors: routing knows 14 openings a map, and this map has 482.
3. **Measure the lane on Dress room's own grid.** Between bunk and desks there are 1.93 m, but that 0.2 m grid finds 1.8. A
   saved lane of 1.9 m would refuse its own room.
4. **Fit out one side of a hall, not both:** its wall and two rooms. 24 of the 148 rooms have a stair, a way in or a corner
   opposite, 12 of them in the middle of Harlan Pryce.
5. **Two bays side by side double the wall between them:** 96 times today. Leave one out, as linked copies do.
6. **Each room in a bay needs its own `from`,** so one changed room doesn't stop "Fit all again" for the rest. In Harlan Pryce 12 of
   60 rooms change use, and 6 of those join in pairs, so a bay also needs a choice "two rooms in one" (7.9 x 5.6 m).
7. **Two washrooms:** the halls' own (8 x 4.2 m), and one made of a cadet room (3.9 x 5.6 m).
8. **Requests 27 and 28 before landing 9.** By hand a wall is at least 20 cm thick; stall walls are 5 cm, partitions 6 and 12. And
   a prop can sink 3 cm unseen, because that landing's test allows 5. Make it 1 cm.
9. **The looks need models.** "Packed" needs a bare bunk, "lived in" an unmade one and untidy desks; only empty desks exist. The
   counters won't show it: they count 120 models here, and with their variants there are 151 to draw.

**Is 0.4 m enough for "drawn only"?** For posts, sills, caps and rails, yes: 15 of an office bay's 34 solid blocks. Not for its
picture boxes (5 cm thick, up to 0.70 x 0.85 m). Add: or at most 5 cm thick and 1 m the other ways. Partitions are 6 cm.

## Order

My first two halls need **6 to 10, and none of 1 to 5:** both keep the kit's outer walls. 3, 4 and 5 serve the chapel, later.
Request 22 (two windows behind the gate tower) is about a kit bay, so landing 3 doesn't reach it. A counter for solid blocks would
help from the first landing on.

## Budgets

| | Solid blocks (3,000) | Props (1,500) | Models (120) | Lights (256) |
|---|---:|---:|---:|---:|
| Today | 3,092 | 1,464 | 120 | 171 |
| DeVarne emptied | 2,750 | 1,314 | 117 | 157 |
| DeVarne furnished again, its thin parts drawn only | 2,976 | 1,464 | 120 | 171 |
| Harlan Pryce too, as drafted | 2,994 | 1,478 | 120 | 175 |
| Doubled walls made single in the other halls (held list) | 2,932 | 1,478 | 120 | 175 |

**Far more room:** let the kit's own pieces use "drawn only". 294 of the campus's 514 thin blocks stand out at most 12 cm from a
wall, lie flat on the floor or hang out of reach.

## GPT's questions

1: kept and shown; nobody finds a silently dropped window again in 148 rooms. 2: either. 3: **v82 by itself and early**, for the
kit's own pieces. 4: from 5001; then one bay makes a whole hall, and its way in is the one copy with a door. 5: **blocks in a
fit-out;** the walls stand 1.35 m (offices) and 1.56 m (cadet rooms) off the line, in two thicknesses. 6: fixed names now, while no
shipped map holds a building of parts.
