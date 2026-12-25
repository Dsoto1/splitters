# Stalls, doors and gaps a player can't get into

25 December 2026, Athletics session, for lane B's lead. You asked at 08:42 UTC which stalls, cubicles, locker rows and doorways look open but keep one of
the three bodies out, and for a draft with the fewest changes. **Nothing is on the map, and no piece is changed.**

Looked at: every indoor floor of all the buildings on the finished map, that is the gym's map with the thirteen lists as they stood this morning
(`cd008bce22f3`). The bodies are 62, 80 and 94 cm wide.

## In short

- **Every doorway lets all three bodies through.** What keeps them out is furniture that stands too close.
- **The worst are Brennock's 23 classrooms.** The aisles between the desks are 80 cm wide, so only the small body fits. The strip before the board is 59 cm wide: nobody walks in.
  The campus session's `teacher-desk.patch`, which lane A said yes to at 07:03 UTC, opens that strip, but not the aisles. My draft builds on it and moves only the rows.
- **Only 7 of the 18 showers let the large body in.** Eight of the other eleven are from my own lists 221 and 222, three from Harlan Pryce's middle. My lists mend all of them: everybody gets into
  all 18 now, and out again.
- **Your 70 cm stall** goes from Wexcombe with my list 221. It is still in the piece Dorm Bay End, for every other map that takes it.
- **The draft for lane A:** 17 parts of three pieces move, by 19 numbers. Nothing is added, nothing is taken out, no part changes its number. With it and the desk all 46 aisles are open to everybody.

![High, before and after: the classrooms, the stalls, three washrooms, the steps to the pool](pictures/36-openings-high.jpg)

![Low, before and after: the same places](pictures/37-openings-low.jpg)

High and Low at 15:00, looked at. In the first two rows "after" has the campus session's desk and my rows. **What I don't like:** in Wexcombe the larger shower hides half the second mirror when one comes in, and
its post stands close to the window's sill. The outer partition of the two stalls is dark on its shaded side on High. In the classrooms the last row stands 46 cm nearer to the door.

## What looked open and wasn't

| What | Where | Width | Between | Who stays out | With the draft |
|---|---|---|---|---|---|
| **Aisles between the pupils' desks,** 46 in 23 rooms | Brennock, all three floors | 0.80 m | `classroom_bay` #13, #14, #15 and #20, #21, #22; `classroom_entry_bay` #13, #14, #15 | standard and large | 1.03 m, everybody gets in |
| **The strip before the board,** 23 rooms | the same rooms | 0.59 m, 3.3 m² behind it | the first row and the teacher's desk: #13 and #16, #20 and #23; `classroom_entry_bay` #13 and #16 | everybody; whoever keeps pushing climbs over the chairs | open with the campus session's patch: the desk stands across the corner by the hall |
| **Showers,** 11 of 18 | Harlan Pryce, three floors, the outer one (−111.3, −69.2) | 0.92 m | the partition `barracks_centre` #164, #166, #168 and the wall #18, #28, #38 | large | 1.02 m |
| | Wexcombe, second and third floor, both (19.0, −91.0) and (19.0, −90.1) | 0.93, 0.86 m | the partitions of list 221, the wall `dorm_bay_end` #0 | large | 1.10, 1.00 m |
| | Aldergrove, ground and second floor, both (46.3, 28.5) and (47.2, 28.5) | 0.87, 0.85 m | the partitions of list 222 | large | 1.02 m |
| **The corner between showers and sinks,** 0.5 m² | Aldergrove, two floors (45.5, 29.1) | 0.63 m | a sink and a partition of list 222 | everybody on foot | gone, the sinks close up |
| **The corner behind the washroom's door,** 0.3 m² | Aldergrove, two floors (45.2, 33.1) | 0.60 m | the third sink of list 222 and the door's leaf, `dorm_corner_bay` #74 | everybody on foot. The small body gets in crouched, and once it didn't get out again | gone |
| **Two toilet stalls** | the piece `dorm_bay_end`, room "washroom"; Wexcombe's two washroom floors until list 221 is on | 0.65 m | front posts #30 and #31 | standard and large; the small one stops 18 cm before the toilet | 1.03 m, everybody gets in |
| | | 0.70 m | front posts #34 and #35 | large; the standard one only stands in the doorway | 1.02 m, everybody gets in |

What one can use, before and with the draft, tried with the game's own movement, each body in and out again:

| | On the map | Small | Standard | Large | With the draft |
|---|---|---|---|---|---|
| Showers | 18 | 18 | 18 | 7 | 18, 18, 18 |
| Classroom aisles | 46 | 46 | 0 | 0 | 46, 46, 46 (with the desk alone still 46, 0, 0) |
| Toilets | 20 | 9 | 9 | 9 | the same: eight stand in stalls with a shut door, three behind the open leaf of a stall one can walk into |
| Lockers | 32 | 14 | 14 | 14 | the same: before the other 18 stands a bench, 31 cm off. That doesn't look open, so I left it |
| Sinks | 142 | 142 | 141 | 141 | the same: one has a bench right before it (−40.0, −128.8), in `local.building_10` |

## The draft

### In my own lists, for the same landing

- **221, 222, 223, the washrooms:** the showers' frames are a size larger, 1.15 in Wexcombe and 1.17 in the other two, their backs still on the tile, and the solid partitions stand
  exactly where the frames draw them. In Harlan Pryce the piece's own pair on each floor (#163 to #168) is hidden and placed anew, one prop and one block for one prop and one block.
  In Aldergrove the sinks stand 1.10 m apart instead of 1.30 m, and the tile behind them ends with them. In Wexcombe the two washstands stand side by side as one.
- **212, the gym:** the fourth step from the girls' lockers up to the pool was the wall's bare brick. The capacity session saw it. It has the stair's terrazzo now, and it and the fifth step
  their red edges. **Three blocks more,** the only ones in this draft. If you'd rather not have them, take out the last five steps of the list.
- **Counts of the finished map:** 2,869 blocks of 3,000 (three more), 1,448 props of 1,500, 118 kinds of 120, 229 lights of 256, an estimate of 129 draws of 136.
- **The pictures of the washrooms the owner may have seen** differ from this: the showers are 30 to 35 cm higher and stand up to 17 cm elsewhere, Aldergrove's sinks up to 64 cm.

### For lane A: three pieces in `academy.json`

**On top of `teacher-desk.patch`,** not instead of it: that patch moves the teachers' desks, these numbers move the pupils' rows and the stalls. No line is in both.
Only positions change, so a map that hides or paints a part by its number still finds the same one. Two maps use these pieces: St. Jasper's and the coverage map.

| Piece | Part | What it is | Old | New |
|---|---|---|---|---|
| `classroom_bay`, lessons | #14, #21 | second row of desks | x −0.465 | x −0.235 |
| | #15, #22 | third row | x 0.835 | x 1.295 |
| maps | #47, #73 | second row | x 0.835 | x 1.065 |
| science | #42, #68 | second row | x 0.835 | x 1.165 |
| `classroom_entry_bay` | #14 | second row | x −0.465 | x −0.235 |
| | #15 | third row | x 0.835 | x 1.295 |
| `dorm_bay_end`, washroom | #29 | partition between the stalls | z −2.6 | z −2.35 |
| | #33 | outer partition | z −1.4 | z −1.18 |
| | #32, #36 | toilets | z −3.2, −2.0 | z −2.94, −1.765 |
| | #31 | front post | z −2.725 | z −2.35 |
| | #34 | front post, right behind #31 | x −2.7, z −2.475 | x −2.75, z −2.35 |
| | #35 | front post, right behind #34 | x −2.7, z −1.525 | x −2.8, z −2.35 |

- **Which rooms.** On the finished map every classroom is for lessons. Brennock's own list (`draft-brennock.json`) sets some up for maps and science later; their second row stands 80 and 70 cm from the first, so it
  gets the same mend. The other four kinds of room need none.
- **The three posts** stand one behind the other as one post, 25 cm wide and 15 cm deep. At the outer partition a post would close the way past it to the window for the large body.
- **One test to change with it:** `setPieceRooms.test.ts` holds the lessons' rows by position, four numbers in the two lines beside the ones `teacher-desk.patch` changes. With the desk patch and these numbers in a throwaway checkout all 279 tests in the eleven files that read these pieces pass.
- **When:** the classrooms go best together with `teacher-desk.patch`, after the front and Harlan Pryce. They wait for nothing in my lists. The stall changes nothing on St. Jasper's once list 221 is on.

## Left as it is

**Eleven places where furniture closes a corner of a room,** none of them on my ground. Each would be one move of 10 to 25 cm. I can make one list of them if you want it.

| Where | Between | Width | Room behind it | Who stays out |
|---|---|---|---|---|
| the health centre (−58.3, −144.9) | bed and desk | 0.92 m | 2.7 m² | large |
| the gable house (104.7, 105.7) | fridge and table | 0.80 m | 2.4 m² | large |
| the cottage (54.9, 124.8) | wall and round table | 0.75 m | 1.4 m² | everybody |
| Lantern Hall, ground floor (−48.6, −45.2) and (−48.6, −49.2) | two tall bookcases, `library_faceted_end` #138, #139 | 0.88 m | 1.0 m² each | large |
| the chapel (5.2, 39.9) | two tall bookcases | 0.88 m | 0.6 m² | large |
| the chapel (6.2, 44.9) | wall and table | 0.82 m | 0.6 m² | large; the standard one steps over a chair |
| the east house in the hollow (191.2, −83.1) | wall and table | 0.82 m | 0.5 m² | the same |
| the same house (193.3, −76.8) | wall and bed | 0.67 m | 0.35 m² | standard and large |
| the farmhouse (−147.1, 116.9) | wall and sofa | 0.89 m | 0.4 m² | large, unless it climbs over the sofa |
| Harlan Pryce, second floor (−110.3, −61.6) | fireplace and sofa, `barracks_centre` #118, #119 | 0.94 m | 0.4 m² | the same |

"Stays out" means on foot, standing or crouching. A jump over the furniture gets everybody into all of them, and out again.

**Not counted as a fault:** the gap between two desks of one row (70 cm; every aisle is reached from the door's side), and corners under 0.35 m², such as behind an open door's leaf, beside a stair's
post or in the dorm bays' recesses. Those are 266 of the 310 places in the survey. Another 53 spots only close a
short cut: one gets there another way.

**When DeVarne's rooms come,** the same tables show up there: three desks stand 71 and 74 cm from the panelling (`admin_bay` #66 and #37, `admin_entry_bay` #32 and #7, 1.9 m² behind each; only the small body walks
round them), and the chairs behind the desks 51 cm from the wall. That is the Architecture session's ground; the desks there would need 25 to 30 cm.

**In the rooms for maps and the cleared ones** `teacher-desk.patch` leaves 78 cm between the desk and the wall, 0.4 m², open to the small body only. I'd leave it: it is the teacher's own place.

## How I looked

1. **Every floor on a grid of 2.5 cm.** A thin body, 50 cm across and 1.4 m tall, stands for the eye. Where it gets to from the bots' floor and a real one doesn't, a place looks open and isn't.
   The list holds the widest way in, its width and the two things that make it.
2. **Then with the game's own movement:** each body goes at each of these openings, walking, running, jumping and crouching, straight and from both sides, and out again.
3. **Every toilet, shower, locker, sink and classroom aisle by itself:** a way in is searched on the grid, then walked in and out.

**A control:** a doorway of 0.85 m that I put into a wall was found at once, for the standard and the large body. The grid is a little stricter than the game: the large body still walks through 0.985 m,
and the grid calls that closed. So a place that is missing here is open, but one at 0.93 to 0.99 m may be passable. That is what the second step is for; three such places turned out open, the desks of DeVarne's reception rooms (0.97 m) among them.

The scripts are in `scripts/`: `openings.mts` (1), `openings-try.mts` (2), `fixtures.mts` (3), and `openings.tsv` holds all places of the finished map, one line each.

## Checked with the draft

The capacity session's `check.sh` (901f4b5b), twice: my lists against the map without them ([the table](INDOORS.md#on-the-chain-that-lands)), then the desk patch and the draft on top against my lists alone, in
Brennock's two halves. **Nothing failed.**

| | My lists | Desk patch and draft on top |
|---|---|---|
| Gaps that could hold a body fast | none new | **18 of the aisles go from that list.** They are as wide as the standard body to the millimetre, 80.0 cm, and it sticks in them at nine of nine places across, today too |
| Bodies let loose for 20 s, 144 at a time, each size | none caught, none shut in (44 runs) | the same (6 runs) |
| Bots | 1,888 ways, none more than 3.3 m longer; no trap | the same ways to the centimetre; no trap, no floor newly out of reach |
| Double partitions, old packs, map check | 93 of 93 asked for, 26, OK | the same |
| Counts | three blocks more than yesterday's lists | the same: only positions change |

The script's own counting stumbles over a map that carries drafted pieces in itself, as mine does for the trial; I counted that one with the game's loader instead.

## Not proven

- Pictures and times come from this container's software renderer, not from a graphics card.
- No match was played with the wider classrooms. The bots' ways past them are the same, but how they use the aisles in a fight I haven't seen.
- Outdoors I didn't look: only what lies under a roof.
