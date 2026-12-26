# Room on the campus, every room furnished

24 December 2026, campus session. **DRAFT, NOT APPLIED; everything here was tried on copies.** The owner's decision of that
day (oversight list, 00:50 UTC): keep the campus fully furnished; every room one can walk into must look equipped for its
purpose, with clear paths and each building's own details; repeated pieces may be combined only if they keep their detail and
their play; only what players can neither reach nor see and what has no effect on play may go; today's limits and map format
stay. DeVarne changes only in one piece, with all its furnishings, never as an empty shell.

## The result, and in which order they land

**The chapel goes first** (the owner's wish; lane B's lead, 24 December, 23:45 UTC). Counted on copies after every landing (24 December, 23:55 UTC, with the second set of campus pieces, `wip/campus-pieces-2`: the
chapel's rounded corners, Harlan Pryce's furnished offices, and Architecture's lighter Round Corner Turret, which takes 60 blocks less on the campus; main's own map holds 2,997 until that set lands),
**every room furnished at every step and nothing hidden anywhere**. The 96 double partitions (A8) all stand up to landing 2; from Harlan
Pryce on it is 93, because three stood where the layout the owner approved has one wide office on each floor ([one
picture](../../verify/2026-12-24-pryce-middle/7-three-walls.jpg)). The owner keeps the wide offices (24 December, about 19:17 UTC, through lane B's lead): an
exception for this hall alone, everywhere else all pairs stay. *An earlier version of this page said
that every partition stands at every step; that was wrong by fifteen from Harlan Pryce on. The Capacity session found it, and twelve are back.*

| After the landing of | Solid blocks | Props | Kinds of prop | Lights | Double partitions of the 96 | Tiles | Solid boxes once the physics has joined them | Draws, MapMaker's estimate | Size of the file |
|---|---|---|---|---|---|---|---|---|---|
| *today's map* | 2,939 | 1,494 | 120 | 191 | 96 | 255 | 13,654 | 131 | 631 KB |
| **1.** the chapel, inside and outside | **2,919** | **1,493** | **119** | 191 | 96 | 263 | 13,736 | 130 | 604 KB |
| **2.** the first buildings, furnished, with the lighter cadet rooms | **2,763** | **1,414** | **120** | 210 | 96 | 263 | 14,557 | 131 | 801 KB |
| **3.** Harlan Pryce, with the pool's old showers changed too | **2,780** | **1,443** | **120** | 221 | 93 | 258 | 14,676 | 131 | 822 KB |
| **4.** DeVarne: its rooms, its north porch and the windows by its stairs | **2,741** | **1,490** | **117** | 223 | 93 | 258 | 14,754 | 128 | 823 KB |
| **5.** the gym, the lockers and the pool, those showers out again first | **2,779** | **1,490** | **117** | 225 | 93 | 258 | 14,826 | 128 | 823 KB |
| **6.** Brennock, Aldergrove, Wexcombe with the clock tower, Lantern Hall | **2,799** | **1,492** | **118** | 225 | 93 | 258 | 14,747 | 129 | 829 KB |
| **7.** the grounds | **2,824** | **1,492** | **118** | 225 | 93 | 258 | 14,772 | 131 | 976 KB |
| Limit | 3,000 | 1,500 | 120 | 256 | 96, 93 from Harlan Pryce on | 1,500 | | 136 | 3 MB |

Tried in this order on 25 December, 00:32 UTC, with the lists of the common copy `1ee9ff6fb` and my newest: nothing is refused, no landing goes over a limit, and MapMaker's audit finds no trap after any of the seven (00:34 UTC). Built once more at 02:01 UTC with the one block that closes the slot behind the cottage's front door (`OLD_BUILDINGS.md`): these are the counts with it. And at 02:41 UTC with two partitions in Wexcombe's showers 3 cm thicker (`HALL_PIECES.md`): the counts are the same.

**Gaps that could hold a player fast** (the Capacity session's search over every floor indoors, 25 December, 02:28 and 02:37 UTC): against today's map the third landing has nine new narrow places, the finished copy none more. Bodies were let loose at each of the nine,
144 at a time, three to four rounds: in two pairs of shower stalls a large one got stuck, and both are mended; at the other places (the chapel's room below, two spots in the rectory, beside a sofa in Harlan Pryce) nobody did.
All 1,888 ways are there after each. **The way between the two flags,** 257.7 m today, stays as long until the gym's landing. There Tide's flag goes into the court (the owner's word), and it is 265.3 m from Embers' flag
to Tide's and 258.4 m back; the grounds' walks make it 263.3. The restoration plan asks for 258 m give or take 5, so that landing says it openly; how the two sides fare is in the Athletics session's matches.

**Harlan Pryce's landing needs the pool's showers with it.** Without `draft-old-showers-pool.json` the map would stand at 121 kinds of prop (2,774 blocks, 1,445 props): the last old showers are in the pool's
locker rooms. With its ten steps it is 120. The gym's landing begins with `draft-old-showers-pool-off.json`, one step that takes those stalls out again (2,741 to 2,735 blocks, 1,490 to 1,488 props), because the
new locker wing brings its own.

| Landing | Lists, in this order | What they do |
|---|---|---|
| **1** | `draft-old-pieces-out.json` (52 steps, `SEED=111`) | the last old plants, rugs, toilets, couches and armchairs from another pack leave five halls: the furniture for our own, the toilets for those of LowPolyAssets, which the campus has already; five kinds fewer ([sheet](../../verify/2026-12-24-front-rooms/15-old-pieces-out-high.jpg)). It comes with the chapel because the chapel alone would bring the map to 121 kinds |
| | `draft-chapel-layout.json` (162, `SEED=8`) | the chapel after the owner's playtest: pews one can walk between, the rear half as deep with its stair on the left ([page](../../verify/2026-12-24-chapel-layout/README.md)) |
| | `draft-chapel-outside.json` (41, `SEED=9`) | its outside after the picture the owner approved: rounded corners that belong to the building, tiled roofs, the rose window over the rear door, bars in the window where the side door was ([page](../../verify/2026-12-24-chapel-outside/README.md)); 4 blocks, one kind, no prop |
| **2** | `draft-old-buildings.json` (602, `SEED=31`) | the map's first buildings (`OLD_BUILDINGS.md`) |
| | `draft-capacity.json` (32, `SEED=61`) | the dorm copies in Aldergrove, Wexcombe and Harlan Pryce take the furniture of a room as one piece |
| | `draft-room-pair.json` (30, `SEED=101`) | the same copies take the walls between two rooms as part of the floor's tile. **It can be left out by itself:** this landing then stands at 3,047 blocks, so it is wanted here (section 3) |
| | `draft-front-rooms.json` (178, `SEED=91`) | the rooms of the first buildings, each equipped for what it is: 153 pieces of furniture. Its last eight steps: old trees, lamps and a fence beside the new buildings on their ground again (2 to 4 cm), and a landscape over the hearths of Aldergrove's two lounges in place of a nearly black portrait; then the corner behind the cottage's front door |
| | `draft-rectory-windows.json` (3, `SEED=32`; made by the Architecture session) | the rectory: a window on either side of the wall that divides the house, instead of a pair the wall cut in two |
| **3** | `draft-pryce-hall.json` (32, `SEED=11`) | Harlan Pryce's new middle with furnished offices of two doors each, its low wing, its windows (`HALL_PIECES.md`) |
| | `draft-old-showers.json` (19, `SEED=121`) and `draft-old-showers-pool.json` (10, `SEED=122`; left out if the pool's rebuild lands first) | the campus's last twelve old showers make room for six pairs of our own stalls; the kind that goes pays for the kind the offices bring, and six props come free, which the landings and the entrance use |
| **4** | `draft-devarne-rooms.json` (18, `SEED=71`) | DeVarne's 14 hall bays in one change: thirteen rooms furnished for their work, paintings in six halls' frames, its cadet rooms in their lighter pieces. The last four steps are the tile's, and can be left out like the list above |
| | `steps-devarne-porch.json` (72), `steps-devarne-stair-head.json` (73), `steps-devarne-after-patches.json` (74), the Architecture session's | its north porch, the windows by its stairs |
| **5** | `draft-old-showers-pool-off.json` (1, `SEED=123`) | the pool's showers of landing 3 out again |
| | `steps-ways.json` (131), `steps-gym-front.json` (132), `gym-starts-six.steps.json` (133), the Athletics session's | the gym, the locker rooms and the pool as one building; Tide's flag on the court with six starts |
| **6** | `draft-brennock.json` (51), `draft-aldergrove.json` (81), `draft-wexcombe.json` (41), `draft-lantern-hall.json` (42), then `steps-clock-door.json` (43) and `steps-lantern-timber.json` (44), the Architecture session's | the other halls |
| **7** | the Architecture session's nine lists for the grounds (141 to 149) | walks, beds, mulch, plants, flowers |

**Either order of landings 1 and 2 gives the same map:** tried both ways with the step tool (lane B's lead at 23:45 UTC, this session at 23:54 UTC), block by block and prop by prop.
Then only the old pieces' list runs with whichever comes first, before the first buildings' furniture.

**Why the second landing is several lists.** The first buildings alone hold too many blocks (3,047) and one prop too many (1,501); the lighter cadet rooms free both. Their furniture brings five kinds the
map doesn't have yet, which would make 125 of 120: that came to light on 24 December, 13:50 UTC, when the lists were first run in this order instead of with the furniture
last. The five old kinds whose swap stood in later lists (Harlan Pryce's and Aldergrove's) come forward and free them. No room stands half empty at any step, and four
kinds of the Quaternius packs and more leave the map earlier. **Until DeVarne lands at most one kind of prop is free:** 119 of 120 after the chapel, 120 after landings 2 and 3. DeVarne alone doesn't fit
(1,541 props, 126 kinds); it comes after the others.

The pieces are on main, or in lane B's second set (section 6).

## 1. The cadet rooms: the same rooms, fewer things

136 of the campus's 148 cadet rooms hold the same things in the same places. Two choices are new on the four dorm bays, each a
**third** value of an option they have already (the first two stay as they are, so no map changes by itself):

- **`furniture: set`**: the bunk with its chests, the pair of desks and the closet fronts of a room are one prop,
  `kit.room.cadet`. It is not a new, plainer room: the model is put together from the finished models of those pieces, each where
  it stood, at each of their own levels of detail, each with its own grain of wood, and its collision is their own boxes. The sink
  stays a prop of its own (enamel, another surface). A mirrored bay needs the mirrored room, `kit.room.cadet_mirrored`. The bunk by
  itself is a piece that can be shot apart, but every bunk standing in the dorm bays is marked unbreakable; the set says the same of
  itself, in words the generator asks for (`"unbreakable": true`), so that no set loses that trait without anybody noticing.
- **`roomDoors: slim_room`**: the thin walls of two rooms side by side are part of the floor's tile (`core.room_pair`) instead of
  ten blocks a bay, in the same places and of the same plaster and wood. They are walls there too (`"kind": "wall"`), so the plan, the
  minimap and the ground treat them as walls. They keep their white plaster; the blocks of the choice Slim can be painted, and the
  choice's text says so. (The third set, 25 December, gives their side to the hall a paint of its own, white until somebody paints it: `patches/corridor-paint.patch`, section 6.) Section 3 measures it apart from the furniture, because it is only worth having if more than the counter falls.

### What stays exactly as it was

| Asked | Result |
|---|---|
| The solid boxes a match is played on (walls, floors, furniture; size, place, material) | 14,864 before and after with the chapel, 15,768 with the first buildings too: every one the same, the furthest corner off by 0.00 mm |
| 200,000 shots from random places at random points in and round every dorm bay: what they strike, what it is made of, where they come out | 199,969 the same with both lists. 13 more were too short (under 30 cm from muzzle to point): fired again with their full 40 m, **13 of 13 the same**. 18 differ, looked at one by one: 17 strike a face that two walls of an older piece share and that reads as either of the two materials, in five stair ends and DeVarne's middle, none in a piece changed here; one strikes the edge between two facets of a wooden arm. The shots 2 mm beside each do the same as before |
| Ways from every start to every flag, hill, pickup and turret | 1,888 of 1,888, the largest difference 0.0 m |
| The same match twice, tick by tick, 24 bots | the same in every tick: two free-for-alls of 3,600 ticks, one capture the flag of 5,400. The test can fail: with every set taken away the matches part at the first tick |
| Does anything in play read the furniture piece by piece? | no: none of it breaks, hides a player, opens or carries a prompt. Breakable things, sandbags and bushes are read by kind, and none of them is in the set |
| Indoor light on the furniture | the same: every piece and every set counts as indoors |
| Size of a set's file, against this kind's limit of 200,000 bytes | 163 KB, 139 KB the empty one. Its three pieces weigh 169 KB by themselves |
| What it shows near, at middle distance and far away | 1,416, 654 and 216 triangles: exactly the bunk's, the desks' and the closets' own together, at each distance (360 + 860 + 196, 210 + 348 + 96, 84 + 104 + 28) |

### What one sees

The same nine places before and after, same light, on High: how many of a picture's points differ by more than 8 of 255. A second
picture of an unchanged map differs by about as much, because leaves, clouds and the film grain move.

| Seen from | Points that differ |
|---|---|
| the room's door · its window · across the hall · along the hall | 0.09 % · 0.03 % · 0.03 % · 0.0 % |
| outside, close to a window · through the road door and its window | 0.05 % · 0.04 % |
| outside, 26 m away | 1.9 % (0.6 % by more than 24) |
| the lawn | a cloud's shade over the whole wall; by more than 24 only 0.05 % |

**On Low** the same nine places are the same picture: 0.00 % of the points differ at the door, the window, across and along the hall,
close to the window and through the road door; 0.03 % from 26 m, 0.01 % from the lawn.

One thing changes from far away, and it goes the other way than feared: a prop takes a simpler model only when it is small on the
screen, and one big piece stays large on it longer than its small ones did. So a room seen through its window keeps its full
detail from further off than today.

## 2. DeVarne, furnished

The hall's 14 bays hold 342 solid blocks and 150 props on the map today (and 32 breakable panes, which the map's count leaves
out). Furnished they hold **284 and 197**: 58 blocks fewer, 47 props more. On the finished map that is a net saving of 58 blocks,
and the props come out of what the cadet rooms free.

Today the thirteen offices one can walk into are the same room: a desk, a chair and a bookcase in 8 × 6 m. Each now has a
purpose, from pieces of our own, most of which the campus has already. (The two receptions with the crest in the floor stay as
they are; the five offices whose doors are shut stay shut.)

| Room | Where | What stands in it |
|---|---|---|
| Registrar's office | ground floor, and twice on the second floor | two walnut desks with their chairs, a wide bookcase, a filing cabinet, a chair for visitors, an officer's portrait, a bin |
| Commandant's office | second floor | a dark desk on a red carpet, a leather armchair, two chairs for visitors, a bookcase, a trophy case, a portrait, the honours board with an officer's portrait of its own, the academy's flag |
| Meeting room | basement, ground floor, second floor | the long table on a blue carpet, a screen, a lectern, a bookcase, two portraits, the flag |
| Waiting room | ground floor, beside the reception | two leather sofas and an armchair round a blue carpet, a trophy case, a portrait, three paintings, a chair, a bin |
| Records office | twice in the basement, once on the second floor | three filing cabinets, one of them free in the room, an archive's bookcase, a clerk's desk with its chair, the honours board, a bin |
| Duty office | basement and ground floor | a desk with its chair, the key board, a filing cabinet, a rack of drill rifles, a wall map over two chairs, a bin |

**The paintings.** The halls' frames held a plain coloured canvas. `kit.school.pictures` puts three painted ones in their places:
officers of the academy, or a lake, a ship and a lighthouse. Painted by our own generator; nobody real. The walnut frames stay as
they are, and each painting is as large and as deep as the canvas it replaces, and canvas to a bullet too: 5,588 rounds from the
hall through them lose what they lose today, every one of them. (A first version took the frames into the piece; bullets then
lost a fifth less there, so it was changed.) The maps, keys, portraits and the flag on the offices' walls count as canvas as well,
so a wall stops as much with them as without.

**Clear paths.** From every door to the windows a lane two metres wide stays free, and nothing solid stands within 1.5 m of a door.
The rooms are tested on the floor a match gives the bots, with the furniture standing (`mapNavigation`; an earlier form of the test
left out what can be shot apart). The rule, in every turn of the piece and mirrored: **every open spot is one a bot walks to, or one it
sees from where it walks**, and it walks to at least three quarters of them. A player can stand on all of them; a bot keeps 0.8 m off
walls and furniture, so some corners behind a desk or a sofa are too narrow for it:

| Room | Admin Bay: open spots, half a metre apart | of these a bot doesn't walk to | nor sees | Admin Entry Bay: open | not walked to | nor sees |
|---|---|---|---|---|---|---|
| Office, as today | 194 | 6 | **0** | 97 | 3 | **0** |
| Registrar | 127 | 7 | **0** | 62 | 2 | **0** |
| Commandant | 150 | 18 | **0** | 75 | 9 | **0** |
| Records | 157 | 0 | **0** | 78 | 0 | **0** |
| Meeting room | 160 | 26 | **0** | 80 | 13 | **0** |
| Waiting room | 172 | 8 | **0** | 86 | 4 | **0** |
| Duty office | 158 | 20 | **0** | 80 | 10 | **0** |

(The Admin Bay's counts are for its two rooms together. Lane A counted the Classroom Bay the same way: at most 26 of 147, none out of
sight.)

The matched pictures (from the road and the court, through the windows, in the halls and in every room), on High and on Low, are taken and
looked at ([the sheets](../../verify/2026-12-24-devarne-rooms/README.md)); the owner sees them before DeVarne changes on the map.

What changes in play there, as with any new furniture: there is something to stand behind in rooms that were nearly empty. Desks,
chairs, sofas and bookcases break as they do elsewhere; cabinets and tables don't.


## 3. What gets cheaper, and what doesn't

The number of solid blocks is a counter. What it stands for is mostly the time the bots' floor takes to build, so a saving counts
only where a measurement falls. **Measured anew on 24 December, 11:45 UTC, all on one build** (main `ff4c4b8e1`, lane A's tools batch with the closed
gables, the campus pieces). One machine, nothing else running, each map in a process of its own, three runs, the middle one:

| | Today, with the chapel | + the first buildings | + lighter cadet rooms | + Harlan Pryce | + DeVarne | **Finished:** + the first buildings' rooms | Finished, without the room tile | And Brennock, Aldergrove, Wexcombe, Lantern Hall |
|---|---|---|---|---|---|---|---|---|
| Things in the map | 5,087 | 5,249 | 4,724 | 4,761 | 4,750 | **4,903** | 5,228 | 4,920 |
| Solid boxes, blocks and tiles and furniture together | 14,816 | 15,687 | 15,687 | 15,787 | 15,814 | **15,951** | 15,951 | 15,846 |
| the same after the physics has joined them | 14,471 | 15,240 | 15,164 | 15,255 | 15,298 | **15,435** | 15,435 | 15,330 |
| Time for the bots' floor, by the clock | 3.6 s | 3.3 s | 3.2 s | 3.1 s | 3.6 s | **3.2 s** | 4.8 s | 3.9 s |
| Size as played (zipped) | 1,431 (104) KB | 1,617 (117) KB | 1,498 (112) KB | 1,506 (114) KB | 1,499 (114) KB | **1,521 (118) KB** | 1,608 (121) KB | 1,526 (119) KB |
| Memory of the loaded map | 17.7 MB | 19.6 MB | 19.2 MB | 19.4 MB | 19.4 MB | **19.6 MB** | 19.8 MB | 19.5 MB |

Single times of the floor lie up to a second and a half apart on the same map, so the ones that matter were measured once more with the maps taking
turns, five rounds, processor time, the middle one and the smallest and largest in brackets:

| | Today, with the chapel | + the first buildings | Finished | Finished, without the room tile | And the four halls |
|---|---|---|---|---|---|
| The bots' floor | 4.2 s (3.7 to 5.4) | 4.2 s (3.9 to 4.7) | **4.4 s (3.7 to 5.3)** | 4.8 s (3.7 to 5.2) | 4.0 s (3.8 to 4.7) |
| Loading the map | 0.8 s (0.6 to 1.0) | 1.0 s (0.8 to 1.1) | **1.2 s (0.9 to 1.2)** | 1.0 s (0.9 to 1.2) | 1.0 s (0.9 to 1.0) |

**From MapMaker's Test button to a match that is ready** (25 December, 05:07 UTC; `tools/perf/test-start.mjs` with lane A's faster start, 1280 × 720, the graphics level the page picks itself, drawn in software, the two maps in turns, four starts each): today **2.56 s** (2.35 to 2.79),
the finished copy **2.77 s** (2.71 to 3.16). The check that runs in the background before it takes 9.9 s (8.5 to 10.6) and 11.2 s (9.8 to 13.1).

**On a phone** (Low, 844 × 390, the same build, 34 views, drawn in software; the counts are exact, a real phone's speed isn't in them):

| Mean of 34 views | Today, with the chapel | + the first buildings | Finished |
|---|---|---|---|
| Draws | 215 | 231 | **266** |
| Triangles | 0.90 M | 0.95 M | **0.99 M** |
| Materials | 717 | 731 | **771** |
| Pictures in memory | 444 MB | 443 MB | **443 MB** |
| The page's own memory | 717 to 836 MB | 764 to 897 MB | **782 to 888 MB** |

The views by building are in `OLD_BUILDINGS.md`, "On a phone".

Said plainly:

- **What the limit stands for isn't exceeded:** with everything on the map the bots' floor takes as long as with the chapel alone, as far as one can
  tell from the spread.
- **The finished map loads two to four tenths of a second longer than today's,** takes 2 MB more memory once loaded and is 14 KB larger to send.
- **A phone draws about a quarter more on the finished campus than on today's** (266 against 215 draws in the mean), and a tenth more triangles: more buildings to look
  into, more things in the rooms. Nothing of it gets cheaper to draw.
- **The furniture sets and the walls in the tile make the map smaller, not faster.** A tenth fewer things and seven in a hundred less to send; no
  difference in the floor's time or the load that one can tell from the spread. The sets also leave the physics 76 boxes less.
- **The tile by itself** (`core.room_pair`) brings 325 things and 87 KB, and it is what keeps the counter under 3,000: without it the
  finished map stands at 3,094 solid blocks. **It stays** (lane B's lead, 24 December): it is the grouping the owner asks for before
  anything else, nothing one sees or plays changes, and what the limit stands for doesn't grow. It is a patch, a commit and a list of
  its own, so that it can be left out, and nobody calls it faster. MapMaker doesn't offer the tile by itself: alone its rooms have
  doorways of 1.5 m, too narrow for bots without the slim doors that belong to them. A small mark on a tile, `"unlisted": true`, keeps it out
  of the palette, the picture list and a placed tile's list of types; any tile can carry it, and maps that hold one open as always.

## 4. Tried and left out

- **Hiding what nobody sees.** I had counted 13 such blocks. Tried from every place a body fits within 45 m, with every door, window
  and piece of furniture taken away: six can't be seen from anywhere (two steps under the lawn at the Gable Annex, four footings
  under the chapel's floor), **seven can** (three pieces of DeVarne's green basement floor, four ceiling boards in the chapel's
  aisles). None is hidden now; six blocks are not worth a list. `draft-old-buildings-room.json` is gone.
- **The 96 double partitions (A8).** None is taken out for room; taking one half away changes what a bullet through the wall does. (Three of the pairs
  give way to Harlan Pryce's offices, as the owner approved them; the table above.)
- **Longer boxes in place of neighbours in one line.** 516 pairs of blocks could be one longer box. Nearly all are neighbours in
  two copies of a bay, or lie in buildings of the Build tool; and the game's physics joins such boxes by itself already. Nothing to win.
- **The Admin Bay's walls in a tile.** Its door stands to one side, and a tile in a piece that can be mirrored must be its own mirror
  image.
- **Harlan Pryce's shut rooms upstairs** keep their furniture and walls. An earlier list hid them for room; it isn't needed.

## 5. How much the next halls need

**Newest counts, on main itself** (25 December, 10:02 UTC, with the churchyard, DeVarne's porch and the clock tower's door): `BUILDINGS.md`, "The other halls, each in one command". The table below is older; its differences from hall to hall still hold.

222 blocks, 10 props, 3 kinds and 31 lights are free once the gym stands (landing 5 above). **The other halls fit,
drafted and counted one after the other on one copy** (25 December, 00:32 UTC), as long as Brennock, which gives 17 props back, comes before Aldergrove. (An earlier version of this page counted Ravelstone as a hall of its own. It
is one long hall that carries both names, Ravelstone and Harlan Pryce; `draft-pryce-hall.json` covers it whole, middle, west wing and both ends.)

| Hall | Blocks | Props | Kinds | Left over after it: blocks, props, kinds |
|---|---|---|---|---|
| Brennock: windows on both blank ends, 13 of its 23 classrooms by purpose, none left bare (`draft-brennock.json`, 15 steps) | 0 | −17 | +1 | 222, 27, 2 |
| Aldergrove: the long front's three upper bays as large rooms behind arched windows, its main doors (`draft-aldergrove.json`, 4 steps; its lounges' old sofas and armchairs go with the first landing) | +12 | +14 | 0 | 210, 13, 2 |
| Wexcombe and the clock tower: windows in pairs in the blank end, the tower's stair in dressed stone, its landings in the hall's floor, a bell in the belfry, the third floor's duty desk (`draft-wexcombe.json`, 9 steps) | +1 | +5 | 0 | 209, 8, 2 |
| Lantern Hall: a blind arch on its annex's blank wall (`draft-lantern-hall.json`, 1 step), then the clock tower's door and Lantern Hall's boards (the Architecture session's two lists) | +7 | 0 | 0 | 202, 8, 2 |

### Everything together, tried once more, with lists that are held or not chosen yet

On one scratch copy, 24 December, 23:05 UTC, on the newest state of lane B's second set of pieces (`0a36e498cb`): the nine landings of this page, then the Athletics session's three lists for the gym
and the pool, then thirteen lists of the Architecture session (DeVarne's entrance and court doors, the clock tower's door, Lantern Hall's boards, the walks, the beds, the oak, the cairn). **No step is refused,
and it fits:**

| | Blocks | Props | Kinds | Lights | Draws | Plants | File |
|---|---|---|---|---|---|---|---|
| The nine landings | 2,740 | 1,492 | 118 | 221 | 129 | 244 | 827 KB |
| with the gym and the pool, Tide's flag and six starts | 2,778 | 1,492 | 118 | 223 | 129 | 244 | 827 KB |
| with Architecture's thirteen | **2,822** | **1,494** | **118** | **225** | **131** | 780 | 974 KB |
| Limit | 3,000 | 1,500 | 120 | 256 | 136 | 4,000 | 3 MB |

(The clock tower's list has become simpler since: four blocks fewer in each row.) No trap for bots, all 1,888 ways found, and no room is
shut to bots that isn't shut on main. Order and seeds: 123 the pool's stand-in stalls off, 200 to 202 Athletics, 301 to 313 Architecture. Two lists paint the clock tower's stair, `draft-wexcombe.json` and `steps-clock-door.json`:
both say the same since 23:57 UTC (dressed stone, `core.stone_trim` `#b9b4a6`; lane B's lead chose it), so their order doesn't matter. **Every unit test that reads this map was run on this copy as well** (23:22 UTC): all green with two small changes to tests, `patches/pool-ladder-test.patch`
(the Athletics session's, with the pool's rebuild) and `patches/bot-stairs-test.patch` (any time before Harlan Pryce lands). This is a rehearsal; what lands, and when, are decisions of their own.

**Props are the tight one now.** The four kinds of the Kenney and Quaternius packs still on the finished copy (26 things: 20 lamps, four of the
mess hall's banners, two cannon) leave it as their in-house pieces come, one for one, so they free nothing; a new kind should replace an old one.

**The next grouping, an idea and not built:** 142 cadet sets stand on the finished map and 123 wash basins. A set with its basin in it would
be one prop instead of two, with every room as it looks today. **The halls above fit without it;** it would be a reserve for whatever comes later. Counted, how
each basin stands seen from its room's set:

| Arrangement | Basins |
|---|---|
| 1.61 m left, 1.41 m towards the door, a quarter turn, beside a room that is lived in | **108**, every one to the centimetre |
| the same beside an empty room, in two places 5 cm apart | 3 and 3 |
| in washrooms and changing rooms, where no set stands | 9 |

**One arrangement does for all 142 rooms.** The 28 empty rooms that have no basin today (the closed dorm bays) could take one at the same place: in
every one of them nothing stands there, the wall is right behind it, and 3.2 m of floor are free before it, as in the rooms that have one. The six in
Harlan Pryce's new middle fit too; in three of them the set moves 5 cm with it. Then every cadet's room has its basin, the two sets of today leave
the map, two with a basin come in their place, **no kind of prop more and 114 props fewer** (1,354 of 1,500 with Brennock). The nine in washrooms and
changing rooms stay as they are. Two things it needs: a family of its own, because the variants of one family share their solid boxes; and
an answer for the basin's surface: it is wood to a bullet like the rest, but its picture is the glazed one, and a set has one
picture for all its pieces. So the generator would have to let a set carry two materials (then a room is two draws where one looks closely, as it
is today), or the basin would show wood's grain, which is out of the question. Lane A says yes in
principle (24 December); the two materials are their question. Counted, not built.

## 6. For lane A

Sources and tests only. Where they are on 24 December, 23:05 UTC:

- **On main** since 19:54 UTC (`5b25bd824b`): everything down to `porch-slots.patch`, read by lane A, with the coverage map's steps and the Athletics session's solid roof for the gym.
- **In lane B's second set** (`wip/campus-pieces-2`, `0a36e498cb`): the five below it, `pryce-offices.patch` and `office-portraits.patch` (two painted officers for the offices; `HALL_PIECES.md`), with the Athletics session's gym and pool and the Architecture session's lighter
  round turret.
- **New since then:** `pool-ladder-test.patch`, two points of `botPoolLadder.test.ts`. It goes with the landing that puts the rebuilt pool on the map, not before (tried on the joined copy: 2 of 2).
- **And `bot-stairs-test.patch`,** for `botStairsFacing.test.ts`. That test walks bots down the stair in Harlan Pryce's old middle; the new middle has one straight flight a floor
  there, so the test would go red with that landing. It now uses the stair at the hall's west end, the same switchback, which stays. It passes on today's map and on
  everything together, so it can land at any time before Harlan Pryce's step.

| Patch | What it brings | Coverage map's steps, in the same commit |
|---|---|---|
| `hall-pieces.patch` | Harlan Pryce's middle | `steps-pryce-coverage.json` (`SEED=22`) |
| `building-steps.patch` | **falls away:** the four step kinds are in lane A's tools batch | |
| `capacity-pieces.patch`, 15 files (**changed since lane A read them, 24 December 07:18 UTC:** `kitprops.mjs`, `kitprops/room.json`, `kitprops.test.mjs`, `setPieceRooms.test.ts`; the other eleven as lane A read them. **Cut again for the tools batch:** two lines of `kitprops.mjs` beside lane A's `pictured`, nothing else; onto a main without that batch it goes with `git apply --3way`) | a cadet room's furniture as one prop, the offices, the paintings, the generator | `steps-capacity-coverage.json` (`SEED=23`) |
| `room-pair.patch`, 12 files (**changed since then, too:** the walls' kind, the choice's text, the mark `unlisted` in the palette's files and `catalog.ts`, their tests) | the tile `core.room_pair` and its third door choice. **A commit of its own**, so that it can be left out | `steps-room-pair-coverage.json` (`SEED=24`) |
| `office-pictures.patch`, 5 files | two small mends on top, asked for by lane B's lead after looking at DeVarne's pictures: the painted pieces (`kit.school.pictures`, `kit.school.wall`) read the cloth's picture instead of the wood's, so no grain runs over a face; and the Honours Board has a second look, `officer`, with a portrait one can make out on a white wall. The offices' boards take it; the first look, its file and every board that hangs elsewhere stay as they are | |
| `hall-rooms.patch`, 2 files | Harlan Pryce's middle mended: its doors in their walls, bots into every room, every room furnished; the tests count the furniture (`HALL_PIECES.md`, "Found on 24 December"). It belongs with `hall-pieces.patch` | |
| `showers.patch`, 3 files (**new, 24 December**) | two shower stalls of our own, a new variant at the end of the Gym and Pool Fittings (`sport.json` index 12, `campus.mjs`), and one pair with its solid partition at the end of Harlan Pryce's middle on each floor (parts 163 to 168). It belongs with `hall-rooms.patch` | |
| `pew-pairs.patch`, 4 files (**new, 24 December, 13:45 UTC; not read yet**) | the Pew Pair and the Long Pew Pair, two rows 1.8 m apart as one prop, 3.6 and 7.2 m long (`kitprops/seat.json`, `campus.mjs`, the kit's list of ids, one line of `CONTENT_PIPELINE.md`). The old pews' files stay the same to the last byte. The first buildings' church and the chapel's new layout both need it, so it goes with the other pieces | |
| `aldergrove-rooms.patch` | Aldergrove's large rooms behind arched windows; its own landing. It also lets `setPieceLighter.test.ts` accept a later choice's parts behind the lighter ones: with these rooms on the tree the test failed twice on its own wording, not on a box | |
| `porch-slots.patch` | two blocks close the slots beside the chapel's porch arch, where a large body got stuck | |
| `chapel-roof-tiles.patch`, `chapel-rose-arch.patch`, `chapel-bay-ends.patch`, `chapel-rear.patch` (**the first and the last new, 24 December, 19:41 UTC**), in this order | the chapel's approved outside: seven tiles in `core.json`, among them the rounded building corner and its two tops, the rose window in its arch in `window.json`, choices on the Great Chapel Bay, the rear roof and the rear building ([page](../../verify/2026-12-24-chapel-outside/README.md)) | `steps-chapel-outside-coverage.json` (`SEED=25`) |
| `barracks-end-walls.patch` (**new, 24 December, 17:05 UTC**), two files, with or without the four above | twelve end walls at the end of Harlan Pryce's middle, three wash basins 5 cm further in, a test (`HALL_PIECES.md`, "Its double walls") | |
| `corridor-paint.patch` and `teacher-desk.patch` (**new, 25 December, 04:47 UTC; the third set, on `wip/campus-pieces-2`, `abf130824e`; each alone or both, in either order**) | a paint of its own for the corridor's side of `core.room_pair`, white by default; the teacher's desk across the corner in `setpiece.classroom_bay` and `classroom_entry_bay` ([page](../../verify/2026-12-25-third-set/README.md)). Sixteen lines of `academy.json`, which is lane A's | |

After them `node tools/content/kitprops.mjs` once, until lane A's repair of `rebuild.mjs` is on main, then `pnpm content:rebuild` and the tiles' test fixture (`UPDATE_TILE_FIXTURE=1`, `tilesData.test.ts`). They apply without a conflict to main
`a47108d2d1` and to `adf661a1fe`, which holds the chapel and the solid rooftop walls. Both states are tested by themselves, without the tile and with it:
330 of 330 tests in the twelve files that read these pieces, each time; on `adf661a1fe` with the first five 347 of 347, and the coverage map with its three lists 14 of 14.

**On the joined build** (24 December, 12:16 UTC: lane A's `wip/tools-batch` and all seven patches): 556 of 557 in the files that read tiles, pieces, props, rooms, roofs and
the coverage map with its three lists. `setPieceLighter.test.ts`, the stricter box test, is among them: 24 of 24 on exactly this combination. The one that fails is the palette's
picture sheet: it misses the ten new pieces until `pnpm content:rebuild` runs at the landing. The shared and the client type checks are clean; `aldergrove-rooms.patch` got one
type mended for that, no value changed.

Tested on the tree with all of them: nearly every test file reads the content tables, so the change touches 888 of 1,095. The 236 that read content,
pieces, props, tiles or maps ran here: 3,738 tests green. Three failed: the palette's picture sheet (made by `content:rebuild`), and
two that were right to fail and are mended: `slimDoors.test.ts` pinned the exact list of door choices and now allows `slim_room` as a
third one after them; and `kit.test.ts` found Harlan Pryce's front tile standing 14 to 32 cm past its own two cells, so its ends were
drawn in. After that the 74 files that read tiles or pieces again: 1,685 green, only the picture sheet left. The rest is for the
check on GitHub.

- **Third values on two options** (`roomDoors: slim_room`, `furniture: set`) of `setpiece.dorm_bay`, `dorm_bay_closed`,
  `dorm_corner_bay`, `dorm_entry_bay` and of the new `barracks_centre`; parts only added at their ends.
- **One new tile,** `core.room_pair`, its own mirror image.
- **A general generator,** `tools/content/kit/set.mjs`: several finished kit pieces as one prop, for any room that repeats.
- **`kit.room.cadet` and its mirrored twin,** two variants each (lived in, empty), 138 to 163 KB a file; the size limit is raised
  for this kind only (`maxBytesByKind`). Your conditions of 24 December 01:13: *one material for bullets*: every piece in the set is
  wood today (the enamel sink stays a prop of its own); *the same rounds from several sides*: 1,600 a piece, plain and mirrored, from
  sixteen sides, in the tests, and the 200,000 above; *the same boxes and the same bots' map*: above; *names any map can use*: yes;
  *in `farLooks`*: the set's far levels are its pieces' own far looks, already baked, so it isn't baked a second time; *the tile only
  if what is measured falls*: section 3.
- **The offices** as choices of the Admin Bay and of the Admin Entry Bay's north room; the first choice stays today's room to the last
  block. **One of your conditions is not kept, on purpose:** a choice may hold more props than today's room (eight to ten things
  instead of three), because the owner wants every room equipped (lane B's lead agrees: the owner's word goes before it). None holds a
  solid block more.
- **The Admin Bay's eighth option,** `pictures`; eight is the most a piece may have. The frames stay blocks, the paintings are one prop
  of canvas (`fabric`); the reception's two frames keep their plain canvases whatever is chosen.
- Tests: `setPieceLighter.test.ts` (the same boxes, the same rounds), `setPieceRooms.test.ts` (every choice of every room), `stairTreads.test.ts`
  (treads of 0.42 m and more, the stair on whole cells of a map), `kitprops.test.mjs`.

## 7. The order

1. The chapel's map step (its pieces are on main).
2. Lane A's reading of these pieces, of the four step kinds and of Harlan Pryce's middle; then the pieces, on their own.
3. The map: the first buildings together with the lighter cadet rooms; Harlan Pryce; DeVarne's 14 steps as one change. Each with
   its pictures to the owner first, its steps in the browser's MapMaker, the ways, and a phone's cost.
