# DeVarne's roof: a lookout before the Gate Tower

24 December 2026, Architecture session, for lane B's lead. A prototype on a furnished copy; **nothing here is on the map** or on the common copy.

**It works, and it costs one block.** Three low steps lead to a shallow platform before the Gate Tower's blank back, with three pointed arches
between stepped buttresses, a shield in the middle, sloped coping and low battlements. The roof, its parapet and the rooms under it stay as they
are, every bot way keeps its length, and whoever stands up there can be shot from practically everywhere they see.

**To decide:** whether the owner sees [the sheet](60-devarne-roof.jpg). I'd show it. It can't ride with the lists: it needs one new tile, a patch
for lane A (below).

Sheets: [roof and ground, before and after](60-devarne-roof.jpg), [from close by, and where nothing of it shows](61-devarne-roof-more.jpg),
[from where somebody up there can be hit](62-devarne-roof-sight.jpg).

## How I read the order

The plain wall is the tower's own back, 8.8 m of stone over DeVarne's roof. The lookout stands on the roof in front of it and faces east.

| Asked for | Built |
|---|---|
| A shallow lookout in three steps | Three steps of 20 cm, round the front and both ends. The platform is 60 cm up, 6.6 m wide and 2.95 m deep |
| Pointed arches set into the wall | Three, 35 cm deep, the middle one larger |
| Stepped buttresses | Four, each stepping back twice |
| A crest in the middle | A shield in the school's purple with a pale chevron, on a gable over the middle arch |
| Weathered coping, low battlements | A sloped coping and a battlement along the wall; 1.1 m high ones on the platform's two front corners, with 3 m open between them |
| The Gate Tower as the backdrop | The wall with its gable reaches 3.8 m up the tower's 8.8 m and is narrower than the tower |
| A way on either side | 10.8 m of open roof in front, 8 m to the stair head in the north, the whole roof to the south |
| No new floor, the skyline and the rooms as they are | No floor added, not one wall or roof piece of the hall gone; five battlements of the parapet stand hidden behind the lookout. The skyline: see below |
| Slits only if the other side can shoot back | None. Behind the wall is the tower, so a slit would look at its stones |

## What it costs

| | Common copy | With the lookout |
|---|---|---|
| Solid blocks | 2,745 | 2,746: it closes the 60 cm between the lookout's wall and the tower |
| Props, kinds, lights | 1,491, 116, 216 | the same |
| Tiles (limit 1,500) | 250 | 251 |
| Draws, Capacity's estimate | 127 | 127 |
| Drawn from the roof in front, High | 364 draws, 1,660,000 triangles | 364 draws, 1,677,000 |
| The same, Low | 264 draws, 1,137,000 triangles | 264 draws, 1,140,000 |

**The block comes out of the seven DeVarne's court doors hold** while they wait under A7; the rest of my 40 are spoken for. If those doors come, one block is
missing. It's free as soon as the walk to DeVarne's porch can do without its landing (LAWN-EDGES), or when my turret script lands.

Capacity's `check.sh` on `steps-devarne-roof.json`: content number `b06f00bd4476`. It ends with one failure, 81 of 96 partitions. That is the common copy's own,
explained on Capacity's page; the finding is the same, line for line, without my list.

## What somebody up there sees, and from where they can be hit

Counted over 2,664 places outdoors and on other roofs where bots can stand, for somebody standing at any of four places: the top of the steps, behind
either battlement, in the middle arch. "Today" is the same four places on the bare roof.

| | Today | With the lookout |
|---|---|---|
| They see | 323 places | 481 |
| They can be hit from | 365 | 487 |
| They see, and can't be hit from there | 7 | 10 |

- **The 60 cm look over the parapet:** they open more of the fields in the east and north-east, and of the green. The best single place is behind the north
  battlement: 367 places outdoors, 231 today. Beside the mounted gun it's 358 today, and on the stair head's roof, which anybody can climb today, 1,029.
- **On the roof itself** the battlement is cover for someone who crouches, from the front only. They can be hit from 581 (north end) and 654 (south end) of
  844 spots, a metre apart; on the bare roof from 811 and 818 of 850. The ends and the middle are open.
- **The mounted gun** beside it keeps all 358 places outdoors it sees today.

## Walking and climbing

- 660 walks with the small, the usual and the large body between eleven places, up from the ground too: all arrive, on the ways bots take. All 1,888 ways
  between the map's spawns, flags, hills, pickups and mounted guns keep their length.
- 288 bodies let loose at random for 20 seconds: none shut in or caught.
- A player can climb onto the gable, 3.6 m over the roof. They see 408 places outdoors from there, and stand in full view. The highest jump from it reaches
  4.81 m; the tower's first ledge is at 6.3 m, so nobody gets onto the tower. The highest place on this roof stays the stair head's pinnacles, 5.72 m, with the
  lookout and without it. (A search of 70 to 200 seconds per body, not every possible try.)

## The skyline

From the middle of the west front, the east lawn and the north-west lawn nothing of it shows. From 27 of 2,641 places on the ground a corner of it stands
against the sky or the far trees, beside the tower. All 27 lie west of the hall, 19 to 59 m off, and look past the tower's side; from 11 of them only
something low shows, up to 1.7 m over the roof. The worst, 39 m north-west, is on the sheet: the gable's top beside the tower, in the same stone. A lower
wall wouldn't cure it (at 2.3 m still 22 places): what shows is its depth in front of the tower.

## What I still fault

- **It faces east.** A match here starts at noon and, unless the host changes it, the sun moves on an hour a minute. At the start it lights the steps, the
  battlements and the copings, and the arches stand in their own shade; three minutes later the whole wall lies in the tower's shade and the shield is nearly black.
- **On Low at noon the sunlit copings and steps go nearly white,** as the map's other ledges of this stone do there.
- The three recesses end in the same smooth stone as their frames. From close by they look a little empty.
- From the sides you see that the wall's stones and the tower's don't run on into each other.
- The two pale stones low on the tower's corners belong to the parapet behind; they are there today, and the lookout makes one notice them.

## What lane A needs for it

`patches/roof-lookout.patch` brings the tile (`gothic.roof_lookout`), the piece (`setpiece.roof_lookout`, "Roof Lookout (three steps, pointed arches)", for any
map's roof edge), three tests and its line on the list of open-sided pieces. After it:

1. `node tools/content/setpieces.mjs` (the generated table; it isn't in the patch).
2. The three things every new piece needs: its row in `packages/shared/test/fixtures/tiles-resolved.json`, its picture in the palette's atlas, and one of it in
   `maps/test_coverage.json`. Until then three tests fail for want of them; in the 46 test files I ran that look at tiles and pieces, nothing else does.

The tile belongs to the storey above and reaches 4 m down from there, as the harbour's quays do. In the roof's own storey it would take the roof slab and the
parapet of the room below away; the first of the three tests watches that, and I checked that it notices.

## Not proven

- Nothing was timed on a real graphics card or a phone.
- How bots use it in a match: they can walk it, but no match was played.
- Pictures come from this container's software drawing. Rows 1, 2 and 6 of sheet 60 are at noon, as a match starts; the others are at 15:00, like my other sheets.
