# Stalls, doors and gaps a player can't get into

25 December 2026, Athletics session, for lane B's lead. You asked at 08:42 UTC which stalls, cubicles, locker rows and doorways look open but keep one of
the three bodies out, and for a draft with the fewest changes. **Nothing is on the map yet.** What you decided at 12:34 UTC is done: the pieces' numbers are
[one patch for lane A](#for-lane-a-one-patch), DeVarne's three desks are in it, and the steps to the pool keep their three blocks. The three largest corners are the campus session's.

Looked at: every indoor floor of all the buildings on the finished map, that is the gym's map with the thirteen lists as they stood this morning
(`cd008bce22f3`). The bodies are 62, 80 and 94 cm wide.

## In short

- **Every doorway lets all three bodies through.** What keeps them out is furniture that stands too close.
- **The worst are Brennock's 23 classrooms.** The aisles between the desks are 80 cm wide, so only the small body fits. The strip before the board is 59 cm wide: nobody walks in.
  The campus session's `teacher-desk.patch`, which lane A said yes to at 07:03 UTC, opens that strip, but not the aisles. My draft builds on it and moves only the rows.
- **Only 7 of the 18 showers let the large body in.** Eight of the other eleven are from my own lists 221 and 222, three from Harlan Pryce's middle. My lists mend all of them: everybody gets into
  all 18 now, and out again.
- **Your 70 cm stall** goes from Wexcombe with my list 221. It is still in the piece Dorm Bay End, for every other map that takes it.
- **For lane A, one patch:** 26 parts of five pieces move, by 28 numbers. Nothing is added, nothing is taken out, no part changes its number, and no list of steps needs a new number.
  With it and the teacher's desk all 46 aisles are open to everybody, and so is the place behind the registrar's second desk in DeVarne.
- **How it plays:** a standard body that runs at the aisles as a player does got into none of them and was squeezed up onto the desks in 57 of 156 goes. With the patch all three bodies walk and run into every aisle
  and out again, and nobody is squeezed up. For the bots nothing changes: they go round the rows, before and after. [Both trials](#how-it-plays)

![High, before and after: the classrooms, the stalls, three washrooms, the steps to the pool](pictures/36-openings-high.jpg)

![Low, before and after: the same places](pictures/37-openings-low.jpg)

High and Low at 15:00, looked at. In the first two rows "after" has the campus session's desk and my rows. **What I don't like:** in Wexcombe the larger shower hides half the second mirror when one comes in, and
its post stands close to the window's sill. The outer partition of the two stalls is dark on its shaded side on High. In the classrooms the last row stands 46 cm nearer to the door.

## What looked open and wasn't

| What | Where | Width | Between | Who stays out | With the draft |
|---|---|---|---|---|---|
| **Aisles between the pupils' desks,** 46 in 23 rooms | Brennock, all three floors | 0.80 m | `classroom_bay` #13, #14, #15 and #20, #21, #22; `classroom_entry_bay` #13, #14, #15 | standard and large | 1.03 m, everybody gets in |
| **The strip before the board,** 23 rooms | the same rooms | 0.59 m, 3.3 m² behind it | the first row and the teacher's desk: #13 and #16, #20 and #23; `classroom_entry_bay` #13 and #16 | everybody on foot. A standard body that keeps pushing into an aisle is squeezed up onto the desks and comes over them | open with the campus session's patch: the desk stands across the corner by the hall |
| **Showers,** 11 of 18 | Harlan Pryce, three floors, the outer one (−111.3, −69.2) | 0.92 m | the partition `barracks_centre` #164, #166, #168 and the wall #18, #28, #38 | large | 1.02 m |
| | Wexcombe, second and third floor, both (19.0, −91.0) and (19.0, −90.1) | 0.93, 0.86 m | the partitions of list 221, the wall `dorm_bay_end` #0 | large | 1.10, 1.00 m |
| | Aldergrove, ground and second floor, both (46.3, 28.5) and (47.2, 28.5) | 0.87, 0.85 m | the partitions of list 222 | large | 1.02 m |
| **The corner between showers and sinks,** 0.5 m² | Aldergrove, two floors (45.5, 29.1) | 0.63 m | a sink and a partition of list 222 | everybody on foot | gone, the sinks close up |
| **The corner behind the washroom's door,** 0.3 m² | Aldergrove, two floors (45.2, 33.1) | 0.60 m | the third sink of list 222 and the door's leaf, `dorm_corner_bay` #74 | everybody on foot. The small body gets in crouched, and once it didn't get out again | gone |
| **Behind the registrar's second desk,** 1.9 m² in three rooms | DeVarne with its furnished rooms, one on the ground floor and two above | 0.71 to 0.74 m | the desk and the hall's panelling: `admin_bay` #66 and #37, `admin_entry_bay` #32 and #7 | standard and large | 1.01 to 1.04 m, everybody gets in |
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
  their red edges. **Three blocks more,** the only ones in this draft; you said to keep them.
- **Counts of the finished map:** 2,869 blocks of 3,000 (three more), 1,448 props of 1,500, 118 kinds of 120, 229 lights of 256, an estimate of 129 draws of 136.
- **The pictures of the washrooms the owner may have seen** differ from this: the showers are 30 to 35 cm higher and stand up to 17 cm elsewhere, Aldergrove's sinks up to 64 cm.

### For lane A: one patch

**[`patches/room-ways.patch`](patches/room-ways.patch), on top of `teacher-desk.patch`,** not instead of it: that patch moves the teachers' desks, this one the pupils' rows, the stalls and the registrar's second desk.
Only positions change, so a map that hides or paints a part by its number still finds the same one. Three files: `academy.json`, `campus.json` and `setPieceRooms.test.ts`.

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
| `admin_bay`, registrar in the south room | #66, #67 | second desk and its chair | z 1.0 | z 0.7 |
| | #72 | the bin between the desks | z −0.15 | z −0.3 |
| the same in the north room, on no map yet | #119, #120 | second desk and its chair | z 7.0 | z 7.3 |
| | #125 | the bin | z 8.15 | z 8.3 |
| `admin_entry_bay`, registrar | #32, #33 | second desk and its chair | z 7.0 | z 7.3 |
| | #38 | the bin | z 8.15 | z 8.3 |

- **Which classrooms.** On the finished map every classroom is for lessons. Brennock's own list (`draft-brennock.json`) sets some up for maps and science later; their second row stands 80 and 70 cm from the first, so it
  gets the same mend. The other four kinds of room need none.
- **The three posts** stand one behind the other as one post, 25 cm wide and 15 cm deep. At the outer partition a post would close the way past it to the window for the large body.
- **The registrar's two desks** stand 47 cm apart instead of 77, with the bin between them. The strip behind their chairs is 51 cm wide as before. It is the chairs' own place: nobody walks into it, a jump gets
  everybody over a desk and out again.
- **Its test.** Four numbers in the lines that hold the lessons' rows, and seven new cases: from the door each of the three bodies gets between the rows, behind both of the registrar's desks and up to both toilets.
  On the pieces without the patch all seven fail. With it 463 tests pass in the 21 files that read these pieces, in a checkout of tomorrow's main, and the check for flickering surfaces is clean.
- **No list wants a new number.** With the patch in the checkout the landing numbers of DeVarne, Brennock, Aldergrove and Wexcombe are the campus session's, and those of my own two landings stay as they are.

![The registrar's room before and after, High and Low, ground floor and second floor](pictures/39-registrar.jpg)

Looked at, on the map with DeVarne's furnished rooms, at 15:00. **What I don't like:** the bin is half hidden between the desks now, and the portrait hangs 15 cm off the middle between the two chairs.

**For the campus session's `pieces.sh`:**

- The order is `headstones corridor-paint teacher-desk room-ways stall-gaps chapel-bulbs`. The patch goes on today's main (`933d43d4`) with the other five, and comes off again.
- With `room-ways` in a checkout the script no longer sees that `teacher-desk` is there already, since the lines beside it have changed, and a second run would stop there. This line before its check mends that:
  `[ $p = teacher-desk ] && git apply --check --reverse "$HERE/patches/room-ways.patch" 2> /dev/null && { echo "In this checkout already: patches/teacher-desk.patch, under room-ways.patch"; continue; }`
- For the changelog: "St. Jasper's Military Academy: the desks in Brennock's classrooms stand further apart, so nobody gets stuck between them, and Wexcombe's toilet stalls are wide enough for everyone."
  The registrar's room isn't on the map yet, so it needs no line.

## Left as it is

**Eleven places where furniture closes a corner of a room,** none of them on my ground. Each would be one move of 10 to 25 cm. The first three are the campus session's now, for its small landing after Harlan Pryce;
the other eight stay.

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

**DeVarne with its furnished rooms,** all four floors looked through again with the patch: the three places behind the registrar's desks are gone from the list. Two small corners are left, for the large body only:
between the waiting room's two sofas (0.90 m, 0.8 m²), and in the commandant's office between bench and desk (0.75 m, 0.4 m²) and behind the armchair (0.61 m, 0.5 m²). I'd leave them like the eight.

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

## How it plays

Two checkouts of today's main with the third set of pieces, one without and one with `room-ways.patch`, both with the teacher's desk in its corner.

**Run at as a player does** (`rooms-run.mts`). From 13 spots before each gap a body walks, runs, or runs and hops to the window end and back, by the game's own movement. Who got in on foot:

| | Width | Small | Standard | Large |
|---|---|---|---|---|
| Lessons, without the patch | 0.80 m | 104 of 104 | 0 of 104 | 0 of 104 |
| with it | 1.03 m | 104 | 104 | 104 |
| Maps, without | 0.80 m | 52 of 52 | 0 of 52 | 0 of 52 |
| with it | 1.03 m | 52 | 52 | 52 |
| Science, without | 0.70 m | 52 of 52 | 0 of 52 | 0 of 52 |
| with it | 1.03 m | 52 | 52 | 52 |

Everybody who got in came out again. **Squeezed up onto the desks:** the standard body, in 57 of 156 goes in Lessons and 24 of 78 in Maps; with the patch nobody. My first page said it climbs over the chairs. That was wrong:
the chairs aren't solid. The body is as wide as the gap, wedges between two desks, and the game lifts it out on top. Hopping, one can still land on a desk; that is a jump of 74 cm, as anywhere.

**Bots in Brennock** (`rooms-match.mts`). The finished map `810557a59d93`, all 23 rooms for lessons, 24 bots with their characters' own bodies, their starts in these rooms and halls, 3 minutes, the same eight seeds in both:

| Sums of eight matches (least to most of one) | Without | With the patch |
|---|---|---|
| Minutes in the classrooms, all bots together | 188 (20 to 27) | 193 (22 to 27) |
| Seconds held there, for each hour in the rooms | 36 (13 to 103) | 23 (8 to 38) |
| Came between two rows | 5 times, 2 s | 9 times, 8 s |
| Came before the board | never | never |
| Squeezed up onto the desks | never | never |
| Killed in a classroom, a match | 49 | 50 |

Held means: it pushed for a second and walked less than 60 cm in it. **For bots the patch changes nothing one would see.** Their floor keeps 80 cm off everything solid, so it goes into no gap narrower than 1.6 m: not between the rows
and not before the board, before or after. They fight round the rows. The wider aisles are for players.

**And if a bot does get in there?** (`rooms-out.mts`) Set down in the middle of a gap, how many were in there longer than 5 seconds:

| | Without | With the patch |
|---|---|---|
| Between two rows, standard body | **37 of 70,** some the whole 40 s | 2 of 98 |
| Between two rows, small and large | 2 of 184 | 1 of 198 |
| Before the board, all three | nobody gets there on foot without the teacher's desk in its corner | 32 of 108 |
| Behind the open door of a north room, small body only | 33 of 41 | 35 of 40 |

- **Before the board** the campus session's desk opens a strip the bots' floor doesn't reach. In 16 matches no bot went there by itself.
- **Behind the north rooms' doors** one does, and today too: 72 cm between the open leaf and the back wall, so only a small body fits in. In 4 of the 16 matches a small bot
  ran at the door from there, one of them for 25 seconds. That isn't the patch's doing. It comes from how a bot finds its way back to its floor: [measured on a page of its own](BOTS-HELD.md).

## Not proven

- Pictures and times come from this container's software renderer, not from a graphics card.
- How players fight in the wider aisles. The bots can't show it, since they don't go in there; I tried only whether a body gets in and out again.
- Outdoors I didn't look: only what lies under a roof.
