# The first count: what the common copy of 24 December holds and costs

**Older than [finished-copy.md](finished-copy.md), which counts today's finished copy.** Kept for where the extra draws come from and for the wash basin that saved nothing.

Capacity and validation, 24 December 2026. Counted and measured with the scripts in this folder, on `wip/stj-baseline` 7dede70d. Nothing
here is on the map. Times and pictures are this container's (4 cores, drawn in software): they compare two copies, they don't say
how fast a phone is.

## In short

- **The counters on the team's page are right**, all of them, on all five stages.
- **Of the 96 double partitions 93 stand from Harlan Pryce's new middle on, and 93 is right.** The other three would cut its wide offices in
  two; the owner chose the offices (24 December). On the common copy of 7dede70d it was 81: I found 15 missing, and twelve are back
  since `wip/campus-pieces` de656d9c. Before that hall it is 96.
- **The counters fall, the cost doesn't.** 250 solid blocks fewer, but 855 solid boxes more in the physics, and about a quarter more
  draws on Low. The bots' floor and a tick of the match take the same time within the spread.
- **Why it draws more: colours nobody counts.** Every colour of a piece is a model file of its own. The map goes from 154 files to 206 while
  the counter "kinds" falls from 120 to 116, and furniture that can break is never merged with its neighbours. **45 of the 65 extra draws
  at 8 places are theirs.** They are to join the merged meshes (BREAK-MERGED, the performance session): "Getting draws back" below.
- **The wash basin inside the room set: 108 props fewer on the counter, nothing cheaper.** It counts as no saving. Built, played and
  drawn on Low and High: one draw more, the same triangles, the same picture, 2 MB of 266 less on the graphics card.
- **Would it pass the game's own tests?** Not as things stand, and not for a fault in the map: [own-tests.md](own-tests.md) says what refuses it
  and what to do, on the common copy of 4281fda61.
- **The content number now confirms a copy.** Export stamps a new version id and date on every run, so it never came out the same.
  `counts.ts` leaves those two out (ecd57694, for the lead to take over): the common copy is 9f7b0a5cbda7.

## The counts

| Copy | Solid blocks | Props | Kinds | Lights | Draws, MapMaker's estimate | Tiles | File | Content, stamps left out |
|---|---|---|---|---|---|---|---|---|
| `0-today` | 2,995 | 1,494 | 120 | 191 | 131 | 255 | 631 KB | 090c69b3b688 |
| `1-front` | 2,838 | 1,415 | 120 | 210 | 131 | 255 | 834 KB | dc0a712a2645 |
| `2-chapel` | 2,814 | 1,414 | 119 | 210 | 130 | 255 | 814 KB | a117822da50c |
| `3-pryce` | 2,803 | 1,444 | 119 | 216 | 130 | 250 | 827 KB | 1ab45616541b |
| **`4-base`** | **2,745** | **1,491** | **116** | **216** | **127** | **250** | **828 KB** | **9f7b0a5cbda7** |

**Since then** main holds the first set of pieces (5b25bd824b) and the campus session's lists have moved on. The finished copy of the evening of 24 December has 2,760
blocks, the other counters the same, content 7775aae0c995; with the chapel's outside and the grounds 2,777 blocks and 117 kinds
([handover 1](handover-1-outside-and-grounds.md)). The measurements below are of the copy above.

## What it costs, today's map beside the common copy

| | Today | Common copy | |
|---|---|---|---|
| Solid boxes before the physics joins them | 15,013 | 16,033 | +1,020 |
| after | 13,441 | 14,296 | **+855, 6 % more** |
| Colliders, with trees, rocks and ground | 14,471 | 15,324 | +853 |
| Bots' floor, 7 rounds in turns | 2.75 s (2.17 to 3.58) | 2.76 s (2.42 to 3.20) | no difference to tell |
| Opening the file | 304 ms (239 to 403) | 341 ms (317 to 405) | about 40 ms more |
| Building the physics | 118 ms (101 to 141) | 131 ms (118 to 160) | about 13 ms more |
| All of it | 3.16 s (2.56 to 4.09) | 3.22 s (2.95 to 3.66) | within the spread |
| Held in memory: objects; physics and floor (one run each) | 25.6; 64.5 MB | 28.9; 67.2 MB | +6 MB |
| The floor's data | 915 KB | 998 KB | +9 % |
| Ways found, of 1,888 | 1,888 | 1,888 | |
| Places a bot can't leave | 0 | 0 | |
| A tick of the match with 32 bots, four seeds of 40 s, in turns | 3.90 ms | 4.15 ms | none to tell: faster on two seeds, slower on two |
| Bots getting stuck, a bot and minute, four seeds of 90 s | 0.45 (0.37 to 0.60) | 0.26 (0.19 to 0.32) | less |
| Kills a minute in the same matches | 21.7 (14.0 to 24.7) | 18.7 (16.7 to 20.0) | within the spread |
| Map check | nothing | 3 warnings | below |

In brackets the least and the most. The ways: 997 changed by over a centimetre, in the mean 0.3 m shorter. The large changes (up to 69 m)
belong to three pickups the lists move (the large health kit, the explosive ammunition, a small health kit), not to a blocked way.

**Draws on Low at 844 × 390**, one build with each map in it, weapon in the picture. Counts, not times.

| Place | Draws today | Common copy | Triangles today | Common copy |
|---|---|---|---|---|
| west front | 315 | 370 | 1.10 M | 1.16 M |
| nave from the door | 252 | 316 | 0.89 M | 0.93 M |
| church nave | 154 | 178 | 0.52 M | 0.56 M |
| houses from above | 107 | 158 | 0.42 M | 0.46 M |
| hall street | 119 | 135 | 0.58 M | 0.63 M |
| hall inside | 105 | 122 | 0.47 M | 0.56 M |
| dv out-court-far | 226 | 287 | 1.06 M | 1.16 M |
| dv hall-long | 161 | 187 | 0.81 M | 0.92 M |
| dv z0y-7-south-door | 260 | 341 | 1.12 M | 1.22 M |
| hp way | 130 | 166 | 0.64 M | 0.76 M |
| hp corridor | 332 | 424 | 1.28 M | 1.42 M |
| hp cadet | 123 | 148 | 0.66 M | 0.74 M |
| dorm room, basin | 200 | 244 | 0.91 M | 0.96 M |
| dorm corridor | 160 | 221 | 0.75 M | 0.77 M |
| dorm outside | 269 | 318 | 1.13 M | 1.26 M |
| **Mean of 15** | **194** | **241** | **0.82 M** | **0.90 M** |

Every place draws more, 13 to 48 %. Materials go from 717 to 768. The measuring tool's own four views are left out: it picks them from the
map, and one of them isn't the same place on both. MapMaker's estimate says 131 and 127: **it falls while the real draws rise**, because it
counts kinds of prop and nothing else.

## What makes the extra draws

The game merges still props of one square into one mesh per material, but only pieces that can't break (`propBatches.ts:399`) and only
while a model's vertices times its copies stay within 120,000. Everything else costs draws of its own: from 8 copies on a batch per
level of detail and 128 m square, below that one draw per model file in view. `kinds.ts` sorts a copy's files that way:

| Copy | Kinds, as counted | Model files | merged | in batches | one by one |
|---|---|---|---|---|---|
| `0-today` | 120 | **154** | 136 (1,274 props) | 5 (200) | 13 (20) |
| `1-front` | 120 | 201 | 147 (1,126) | 7 (203) | 47 (86) |
| `2-chapel` | 119 | 200 | 146 (1,125) | 7 (203) | 47 (86) |
| `3-pryce` | 119 | 206 | 150 (1,122) | 8 (225) | 48 (97) |
| **`4-base`** | **116** | **206** | 149 (1,140) | 12 (258) | 45 (93) |

Breakable props go from 102 in 16 files to 254 in 55. Most come with the first buildings: sofas, armchairs, fridges and desks in five
colours each, beds, stoves, kitchen cabinets and office chairs in four.

**Stage by stage**, at the 15 places above, weapon hidden:

| Mean of 15 places, Low | Draws | Props one by one | in batches | merged | Doors, fixtures | Walls | Triangles | Materials |
|---|---|---|---|---|---|---|---|---|
| `0-today` | 192 | 6.9 | 4.5 | 26.9 | 27.9 | 13.1 | 0.81 M | 718 |
| `1-front`, the first buildings | **232.5** | 26.5 | 9.9 | 38.3 | 30.7 | 14.5 | 0.87 M | 765 |
| `2-chapel`, the chapel's new layout | 232.7 | 26.5 | 9.9 | 38.3 | 30.7 | 14.5 | 0.87 M | 764 |
| `3-pryce`, Harlan Pryce | 236.2 | 27.2 | 12.6 | 38.4 | 30.7 | 14.5 | 0.88 M | 770 |
| **`4-base`**, DeVarne | **239** | 27.5 | 14.7 | 38.9 | 30.7 | 14.5 | 0.89 M | 770 |

**40 of the 47 come with the first buildings.** The chapel's new layout costs nothing on Low: the same draws, no more triangles. Trees, plants,
paths and glass stay the same all the way (113 draws). Materials follow the model files one for one at every step (+47, -1, +6, 0).

**Who draws more**, over 8 of the places, weapon hidden, each draw put down to its mesh (`draws-by.ts`). The third copy is the common copy
with nothing on it that breaks (`merge-copy.ts`, for this measurement only):

| Draws in the mean of 8 places, Low | Today | Common copy | Nothing breaks |
|---|---|---|---|
| **All** | **238** | **303** | **258** |
| Props one by one, a draw a model file | 11.1 | **42.5** | 3.9 |
| Props in batches | 6.6 | **19.8** | 2.4 |
| Props merged by square and material | 37.1 | 53.9 | 64.6 |
| Walls, floors, roofs | 17.3 | 19.4 | 19.4 |
| Doors, fixtures, vehicles, pickups | 36.3 | 37.9 | 37.9 |
| Trees and plants; paths and glass; the rest | 129.3 | 129.4 | 129.4 |

- **61 of the 65 are props**, and 45 of them come back as soon as nothing breaks. Then the colours cost next to nothing: pieces of one
  material share a mesh, whatever their colour.
- **Lights cost no draws on Low**: 25 more of them, and nothing moves in the rows they could be in.
- **Materials** count what is loaded, not draws: every model file brings one of its own.
- **The two parked cars cost 6.1 draws** in the mean: the model has seven materials, and a draw for each. Merging doesn't help it, nothing
  else shares them.

## Getting draws back

| | Gain on Low, mean of 8 places | Changes | Whose |
|---|---|---|---|
| **1. Breakable pieces join the merged squares** | **45 of 303 draws, measured** on the third copy above | nothing to see, nothing in play; 0.20 M vertices more beside the 1.51 M merged now | the performance session, `propBatches.ts` |
| 2. The parked car in one material instead of seven | about 5, reckoned: seven rows of 0.9 become one | nothing to see if roughness and metal go into a small texture | our own model, `tools/content/build-style-props.mjs` |
| 3. Hand-set flowers and tufts in wide squares | 8 of 246 on St. Jasper's with its new beds, 82 of 208 on The Spillway, [measured](wide-squares.md) | nothing to see; at most 0.3 % and 7 % more triangles | a finished commit for core-feel's `environmentVisuals.ts`, `wide-squares.patch` |
| 4. The last pieces of the two old packs in our own (38 then: 14 lantern posts, 12 showers, 6 lamp posts, 4 banners, 2 cannons; 26 since the showers are ours) | up to 11: what their materials cost now | their look; they are to go anyway | kit |

**The first is taken** (BREAK-MERGED in the queue; the performance session builds it, whose file it is). Its measure: at most 262 draws at
these 8 places on Low, and today's map no more than now. What the third copy says it can bring, and what it costs:

| | Now | Nothing breaks | |
|---|---|---|---|
| Common copy, Low | 303 | 258 | -45 |
| Common copy, High | 435 | 381 | -54; a piece that breaks needs a shadow that goes with it, so less than that |
| Today's map, Low | 238 | 227 | -11 |
| Vertices and indices on the graphics card | 266 MB | 276 MB | +10 MB |
| Script memory of the page | 419 MB | 417 MB | the same |

On High the rows' middle reading counts (the shadow map isn't drawn in every frame), not the breakdown of one frame. A merged square
already holds every copy at every level of detail and only changes its index list when one comes nearer (`showLevels`); a broken piece can
leave that list the same way.

**Until then, for everybody who furnishes:** a colour that isn't on the map yet costs a model file and a draw of its own in every view if
the piece breaks (sofas, chairs, desks, shelves, fridges, stoves, cabinets, beds, bins, benches). MapMaker's counter doesn't show it. Take a
colour that is there already; `check.sh` lists new files under "kinds".

## The wash basin inside the room set

`kit.room.cadet_basin` is the room's set with the wash basin in it, in two materials, so the basin keeps its glaze. On a copy, 108 of the 114
rooms that could take it have it (`basin-copy.ts`).

| | Common copy | With the set | |
|---|---|---|---|
| Props on the counter | 1,491 | 1,383 | 108 fewer |
| Kinds; MapMaker's estimate | 116; 127 | 117; 128 | one more each |
| Model files | 206 | 206 | one new, one gone |
| Solid boxes, colliders, bots' floor, memory of the match | | | the same |
| Draws on Low, mean of 11 places | 303 | 304 | one more |
| Draws on High, the same places | 450 | 451 | one more |
| Triangles on Low; on High | 1.058; 1.880 M | 1.058; 1.882 M | the same |
| Vertices and indices on the graphics card | 266.5 MB | 264.5 MB | 2 MB less |
| Script memory of the page | 418.6 MB | 418.7 MB | the same |
| Opening the page to playing, three rounds in turns | 80 to 90 s | 80 to 81 s | nothing to tell: one copy alone varies by 10 s |

**Play is the same:** boxes to 2 mm, all 1,888 ways, 49,168 rounds fired at both without one difference, and two matches alike in every one
of 1,800 ticks. **So is the picture on Low:** at most 0.03 % of the pixels differ, and where I looked closer (the end of Harlan Pryce's
corridor) it was a rifle turning on its pickup. On High leaves and grass move in the wind and the shading carries a faint noise; the basin,
the shelves and the rooms look the same. I looked at six of the eleven pairs on Low and at four on High, near and far.

**It isn't fit to use as it is.** The game keeps levels of detail only for models of one material (`models.ts:343`), so today the set would
draw all its 1,560 triangles at any distance, 0.06 M more in the mean. The numbers above are from a build of mine that mends that. The
code stands in this branch's history (99958070b), no longer on the common copy; it also needs changes in four files that aren't this role's.

**Counted as: nothing.** The cheap counter falls by 108, the dear one rises by one, and all that gets better is 2 MB of 266 on the graphics
card. That isn't worth those changes. Closed at zero, as the lead decided.

## The 96 double partitions

`pairs.ts` finds the pairs from where the walls stand, without anybody's list, and then sets the held list beside them. Today's map has 99
pairs; the list names one wall each of 96. The three it leaves out: (-12, -80.5) as its text says, and two at (20, -88.7), first and
second floor.

| Copy | Pairs that stand | One wall left | None |
|---|---|---|---|
| `0-today`, `1-front`, `2-chapel` | **96** | 0 | 0 |
| `3-pryce`, `4-base` | **81** | 12 | 3 |
| the same two with the pieces of `wip/campus-pieces` de656d9c, counted on 93b5b577 | **93** | 0 | 3 |

All 15 were Harlan Pryce's: the old middle (`setpiece.hall_centre`) goes out as a whole, and its 18 walls with it.

- **Twelve** stood against the bays that stay: x -100 and -116, z -80.7 and -71.3, on three floors. One 6 cm wall is left of the two, so a
  bullet loses less there than today. They are back: same place, thickness and plaster.
- **Three** stood inside the old middle, at (-108, -80.7) on three floors, both walls its own. Nothing stands there now, and nothing will: it is
  one wide office a floor. The owner took that recommendation on 24 December, for this hall alone.

`pairs.ts` and `check.sh` ask for just that: 96 on a copy without the new middle, and with it every pair but these three. One half of any other
pair missing is a fault: tried on the finished copy with one wall hidden (92, says 1 MISSING).

**Hiding the 96 would save nothing.** Tried on a copy: 96 fewer on the counter, and the same 13,441 boxes in the physics, which joins each
pair already.

## Beside CAPACITY.md

| CAPACITY.md | Counted here |
|---|---|
| "every partition standing" at every step | not from Harlan Pryce on: 81 of 96 then. That page now says 93, and so do I |
| file 826, 839, 840 KB from stage 2 on | 814, 827, 828 KB. The other counts are the same; its table is older than the last lists |
| 14,471 boxes joined on today's map | the same, but that number is the colliders, trees and rocks included; joined boxes are 13,441 |
| 14,816 boxes before joining | 15,013. I don't know what it left out |
| finished map 15,435 joined | 15,324. It was counted before the chapel's new layout |
| memory of the loaded map 17.7 and 19.6 MB | 25.6 and 28.9 MB of objects: mine holds the physics' and the floor's own objects as well |
| a quarter more draws on a phone (215 to 266, 34 views) | the same finding: 194 to 241 over 15 places |
| the bots' floor as long as before | the same finding |

## The map check's warnings on the common copy

- Two of the map's own pieces (`local.building_4`, `local.building_11`) have a port that faces their own cell.
- 13 props "float": eight paintings and boards and one honours board on walls, and four roof pieces of the church at (104 to 128, 4.6, -60).
  Things hung on a wall may be meant so. I haven't looked at the roof pieces.

## Checking a handover

`check.sh <sha> <folder> --places <places.json> <steps.json>` joins the list on the common copy in a checkout of its own and runs, in about
three minutes, everything that needs no browser: counts and limits, model files, the 96 partitions, the 1,888 ways, the map check, the bots'
traps, walks of a small, a usual and a large body, and bodies let loose. For the walks a handover brings a places file: a dozen named spots
(both sides of every new door, top and foot of every new stair) and the box the loose bodies start in:

    { "places": { "hall": [8, 0, 60], "landing": [9.5, 0, 74] }, "box": { "x0": 4, "x1": 12, "y0": -4, "y1": 3, "z0": 36, "z1": 76 }, "home": "hall" }

It ends with 1 if a part fails or the lists give no map, and its first lines name the commit, the lists, the candidate's content number and
its own partitions. Shown on three cases: lists that give no map (stops, 1); the common copy with the pieces of 7dede70d (81 of 96, 1); the 18
missing walls put back for the test (96 of 96, nothing failed, 0).

**Two mistakes of mine in it, mended on 24 December, about 21:00 UTC:**

- **Bodies let loose can't show a hole while the game's own rescue is on.** Who stands outside the play area for six seconds is put back into it
  (`stepOutOfBounds` in `sim/match.ts`), so a body that fell into a shut pit was home before I looked. `walks.ts` now switches the rescue off and
  names the places where it would have worked. On `controls.ts`' map 48 small and 45 usual bodies are now shut in in a pit 3 m deep, and 3 small ones caught
  in a hole 1.1 m wide; before it said 0. **Any test that lets bodies loose in a match needs `match.standsInPlay = () => true`.** The other sessions' scripts don't:
  they move their bodies without a match, or in the water, where the rescue doesn't work.
- **"Shut in" at (-98.2, 0.8, -83.2) in Harlan Pryce was none.** That ground-floor room is closed, on today's map just the same: its door stands ajar, but
  fills its doorway, and nobody gets in or out by door or window. My script had set bodies down inside. Now they start only on a floor with a way
  home; floors without one are named and are no fault.

`BUILDINGS="gym pool" check.sh …` (names out of `buildings.mts`, or `all`) lets bodies of each size loose in whole buildings too, and names the narrow gaps that today's
map hasn't.

**The floors without a way for the bots** are part of it since 21:45 UTC (`closed.mts`): a room a player gets into and the bots don't is a safe spot nobody
meant. The bots keep 0.8 m from everything: leave about 1.9 m between two solid pieces, or a second way round. One such place more than on the common copy is a fault.

**A gap up to 4 cm wider than a body can hold it fast** (25 December). A standing player is 0.80 m wide and the game keeps 2 cm to either side; in a gap of 0.80 to 0.84 m he can come to a
place where no step works any more, in no direction. For a small body that is 0.63 to 0.67 m, for a large one 0.95 to 0.99 m. In test pens (`gap-widths.mts`) 3 of 132 who
got into so narrow a gap were still held at the end; from 5 cm on nobody was, and into a gap narrower than the body hardly anybody came. **So leave 0.85 m or more, or less than 0.80 m.**
Found behind the open front door of the old cottage at (59.3, 1.0, 125.8): 0.826 m between the leaf and the wall. Of 432 bodies let loose in and round it, in three runs, 6 stayed for good; of 57 who
walked in from the room and moved about for ten seconds, none did. The campus session boxed the corner in, 0.56 m are left: 598 bodies of three sizes, nobody stuck. Moving the door
would not do: it is exactly as wide as its opening. `narrow.mts` names all such gaps of a map; `walks.ts` with a small box round one says whether bodies stay in it.

`headroom.mts` began as Athletics' own. A trunk beside a way read as a low ceiling; that is named apart now and is no fault. A 1.95 m doorway still
fails for the large body.

**Handovers checked:** [the chapel's outside and the grounds](handover-1-outside-and-grounds.md), 24 December.

**The office set `kit.room.office`, looked at before its landing** (`wip/campus-pieces-2` cc0d045ec, 24 December, 22:05 UTC; its models built here; again at
22:39 with the campus session's `office-portraits.patch`, which hangs painted officers in it): it holds.

- 176, 181 and 166 KB for its three variants with the painted officers, the limit for a set is 200,000 bytes; 1,377 to 1,574 triangles near, 686 to 699 from 12 m, about 200 from
  35 m. The officers change no box and no shot.
- One surface, and the same 14 boxes for bodies, bullets and bots in all three. The chalkboard and the board or crest on the wall have none, as everything hung.
- Of the shots that meet something 40 to 42 % stop within 12 cm of what one sees, 41 to 43 % before it (the table is solid down to the floor), 16 to 18 % go farther, most of
  them into the wall behind the boards. The game's own dining table: 33, 67 and 0 %, its chair 32, 68 and 0 %, the cadet set 66, 12 and 22 %.
- 2.1 m between the desk's chairs and the table's: room for the bots, who need 1.9 m.
- Not looked at yet: its counts and draws on the map. They come with the next join.

## Not proven

- A real phone, frame times, MapMaker's Test start.
- Whether the page opens faster or slower with any of these copies: this machine's own runs differ by more.
- Today's map on High.

## The scripts

| | |
|---|---|
| `weigh.ts` | counts, load times in turns, memory |
| `pairs.ts` | the 96 partitions on any copy |
| `ways.ts` | the 1,888 ways, and what changed between two copies |
| `draws.sh`, `views.json` | draws from fixed places |
| `same-boxes.ts`, `shots.ts`, `same-match.ts` | is play the same on two copies: boxes, rounds, a match tick by tick |
| `kinds.ts` | model files, and which of them merge |
| `draws-by.ts` | what makes the difference in draws between two logs of `draws.sh` |
| `ticks.ts` | the time of a tick of the match on two copies, in turns |
| `page.mjs` | what the page itself pays: opened to playing, script memory, bytes on the graphics card |
| `walks.ts`, `headroom.mts`, `controls.ts` | bodies walking inside a match, the room over them, and a map on which both must fail |
| `narrow.mts` | every gap indoors as wide as a body and hardly wider: the suspects, and which of them another map hasn't |
| `gap-widths.mts` | which widths of a gap hold a body, in test pens |
| `spot.mts` | one spot where `walks.ts` calls a body caught, looked at closely: every way of moving in 48 directions, then at random, and what stands round it |
| `buildings.mts` | a places file for every building, to let bodies loose in all of them |
| `closed.mts` | the floors indoors the bots have no way to, and whether a player has one |
| `matches.ts` | the bots' matches on two copies, the same modes and seeds: kills, stuck, put back, where the time goes |
| `roof.mts`, `corner.mts`, `bars.mts` | is a roof closed, a rounded wall, a barred window |
| `plant-draws.py` | what hand-set plants cost in draws on Low, worked out without a browser |
| `wide-squares.patch` | a finished commit for the client, not on any branch yet: flowers and tufts batched by squares of 256 m ([page](wide-squares.md)) |
| `old-packs.mts` | pieces of the two old asset packs on a copy: none may be new |
| `touched.mts` | where one copy differs from another, box for box and thing for thing: which buildings, and which squares outside them; `check.sh` with `BUILDINGS=touched` lets bodies loose just there |
| `before-the-map.patch` | a finished commit for the content check, which took a side's anchor for a style; it goes into the second set of pieces ([page](own-tests.md)) |
| `gate-starts.mjs`, `gate-who.mjs` | the night gate on this map's draws (`pnpm perf:stjaspers`) at the same starts on every map; what draws there, and what is new |
| `check.sh`, `stages.ts` | a handover checked in one go |
| `plants-by-map.py` | how many hand-set flowers, tufts, ferns and pebbles each map holds |
| `squares.mjs` | draws and triangles with narrow and wide squares, in one page, any map, Low or High |
| `set-shots.mjs` | does a shot at a piece of furniture stop where the eye sees something |
| `basin-copy.ts`, `merge-copy.ts`, `views-dorm.json`, `views-why.json` | the two trials' copies and the places they were drawn from |
