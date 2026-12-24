# The Sentinel Chapel: the outside at the rear, after the approved picture (24 December 2026)

The owner decided on the chapel's outside after playing the map (oversight list, 24 December, 14:12 UTC) and approved a
picture of it: the side door goes, red tiles, pale trim and stepped buttresses run round both rear corners, a low
eight-sided turret stands at each, and the rose window sits in a pointed arch over the one rear door. This is that outside,
built with MapMaker's own steps on the copy that holds the [new layout inside](../2026-12-24-chapel-layout/README.md)
([`draft-chapel-outside.json`](../../map-briefs/st_johns/draft-chapel-outside.json), 25 steps). **Nothing is placed yet: it
waits for the owner's word on the pictures.**

**A choice is open since 24 December, 18:50 UTC:** the owner found the two corner turrets "just thrown on the corner" and wants a
tile that is the building's own rounded corner, with its roof and battlements. It is built in two versions: see
[The rear corners, two versions](#the-rear-corners-two-versions). Sheets 1 to 6 are still those of 16:50 UTC, with the old turrets.
Three things are built and not in them yet: the rose window hangs higher in its arch, as in the approved picture; the rear door
has a pointed stone front instead of a little gable; and the window in the side door's place lets nobody through any more (the
owner's word, oversight list, 17:11 UTC). Sheet 7 shows the first of them. All six are taken again with the version the owner picks.

![The approved picture, the map today and the new outside](1-approved-angle.jpg)

The brick house behind looks different because this copy also holds the refresh of the map's first buildings, which waits
for a yes of its own.

## The pictures

Same places, same light on both maps. Each was looked at.

| Sheet | What it shows |
|---|---|
| [1-approved-angle.jpg](1-approved-angle.jpg) | the approved picture, the map today and the new outside, from the picture's angle, at 9:30 in the morning |
| [2-eye-level.jpg](2-eye-level.jpg) | from the walk, straight before the rear door, from the road, from the lawn and from above, today and new |
| [3-side-door.jpg](3-side-door.jpg) | the closed side door and the barred window in its place, from both sides, and along the right aisle toward it |
| [4-details.jpg](4-details.jpg) | from near: a turret, the rear door in its pointed front, the rose window in its arch, the roof round the corner, the gable where two roofs meet, the altar inside |
| [5-low.jpg](5-low.jpg) | the same on Low, as a phone draws it |
| [6-morning.jpg](6-morning.jpg) | the rear at 9:30 in the morning; at 3 pm it lies in its own shade |
| [7-corner-two-versions.jpg](7-corner-two-versions.jpg) | the rear corner: the approved picture, the turret as it was, version A and version B; from over the garden, at eye level, from above, and on Low |
| [8-corner-elsewhere-and-inside.jpg](8-corner-elsewhere-and-inside.jpg) | A's tiles on two plain houses, and the two rooms behind the corners with A and with B |

## The rear corners, two versions

![The corner: approved picture, as it was, A and B](7-corner-two-versions.jpg)

| | A: the wall itself turns the corner | B: a turret grown into the corner |
|---|---|---|
| What it is | one tile in the place of the building's corner cell: its two walls run into one curve of 2 m radius, as thick as the walls beside it | one tile set over the building's square corner: an eight-sided turret, its middle inside the corner, 0.8 m proud of both walls |
| Foot, eaves and roof | run on round the curve without a break; the wall has no band at the foot, as in the rest of the range | a pale band at the foot in line with the buttresses' steps, the eaves in line with the roof's, both running into the walls |
| The accent on top | a low battlement ring that rises out of the roof, the red tiles closing round it and over it | the same ring as the turret's own top, with its own small tiled roof |
| Top | 5.6 m (the front towers stand 14.4 m, the old turrets 6.5 m) | 5.6 m |
| Wall between the corner and the next window | 1.8 m | 2.3 m |
| Inside | both corners are round: the office's and the stair landing's; nothing stands in either | both corners stay square |
| Any other building | takes the corner cell of rooms in all four directions, one storey or more: the tile once a storey, then its top (one for a flat roof, one for a lean-to roof) | goes on a one-storey square corner only |
| Solid blocks for the whole outside (share: 70) | **4** | **14** |
| Solid boxes after physics has joined them | 189 more | 163 more |

Both stand on copies of the campus
([`draft-chapel-corner-a.json`](../../map-briefs/st_johns/draft-chapel-corner-a.json), 41 steps, and
[`draft-chapel-corner-b.json`](../../map-briefs/st_johns/draft-chapel-corner-b.json), 27 steps; the tiles of both in
[`chapel-corner-trial.patch`](../../map-briefs/st_johns/patches/chapel-corner-trial.patch), on top of the four patches below). The
chosen one becomes the outside's list and the other goes. We recommend A: there the corner is the building itself, which is what
the owner asked for, any building can use it, and it costs less. B is nearer to the approved picture's eight sides.

![A's tiles on plain houses, and the rooms inside](8-corner-elsewhere-and-inside.jpg)

Checked on both copies (the scripts, with the arithmetic behind the tiles, are in [scripts/](../../map-briefs/st_johns/scripts/README.md)):

- **Walks** round the corners, along the walls and through the rear door, 16 places, every pair, both ways: 480 of 480 for small,
  standard and large players. In A also the rooms behind the corners and the stair from the basement: 144 of 144 for each size.
- **Bots:** 1,888 of 1,888 ways, no traps, no errors, the average way within 2 cm of the old turrets'. Flag to flag stays 257.73 m.
- **Nobody gets onto the roof:** 1,440 aimed tries for each of the three sizes at eight places round the corners. The highest
  foothold outside is 1.4 m, the eaves begin at 3.8 m.
- **The roof and the curve close:** more than 62,000 shots straight down over each version's two corners and 16,704 from the side
  at the turning walls: none got through.
- **The tiles** pass the test every tile has to pass, in all four directions. It also found that the pointed door front had no
  floor to stand on; its doorstep now belongs to it.

Not done until the choice: the pieces' final texts and tests, sheets 1 to 6 again, the whole round of checks on the finished
copy, and the steps in the browser's MapMaker.

## Where it differs from the picture

1. **The low part behind the altar is 8 m deep, not about 4,** because the hall, the stair and the rooms behind the altar stay
   as they were just approved.
2. **Its eaves stand 0.9 m higher than the side aisles',** because those rooms keep their ceilings; where the two roofs
   meet, a sloping gable with a pale stone coping divides them.

Small ones: the buttresses' slopes sit lower and the turrets' slits higher than in the picture, so that nobody can climb onto
the roof by them. The windows are the chapel's own, as everywhere on its ground floor; the one in the side door's place has bars.

## What was built

| | |
|---|---|
| Corner turrets (until the choice above) | two, eight-sided, 6.5 m high (the front towers stand 14.4 m), the same battlements, solid, no way in |
| Roof | red tiles over the whole low part, folded round both corners, over the ends of both aisles; pale eaves |
| Buttresses | six stepped ones round the low part, two on the end wall that climb to its battlements |
| Rose window | the same window over the altar; outside a wheel 5 m wide that hangs clear in a pointed arch of pale stone, 8.7 m wide: its middle at 43 % of the arch's height over the roof, 0.6 m of wall under it |
| Rear door | the one door in the middle, in a pointed stone front of two steps, 2.3 m wide, its tip under the eaves, and a doorstep level with the walk. From inside it is the round door it was |
| Side door | gone: the aisle's own stonework, and a window like its neighbours with four iron bars |

Everything is our own: four tiles, one window and two set pieces any map can use, and three new choices on the chapel's altar
bay. Four patches hold them with their tests:
[`chapel-roof-tiles`](../../map-briefs/st_johns/patches/chapel-roof-tiles.patch),
[`chapel-rose-arch`](../../map-briefs/st_johns/patches/chapel-rose-arch.patch),
[`chapel-bay-ends`](../../map-briefs/st_johns/patches/chapel-bay-ends.patch) and
[`chapel-rear`](../../map-briefs/st_johns/patches/chapel-rear.patch), in this order.

## The side door

- Today it is an open archway without a leaf, a trigger or a path: only lawn lies before it. In its place stands a wall with
  a window; no opening, trigger, path or way of the bots leads to it any more.
- The new window looks like every ground-floor window of the chapel: the same frame, no glass. Four iron bars stand in it, the
  widest gap 57 cm; the smallest player is 62 cm wide. **Nobody gets through, from either side:** 0 of 1,782 tries for each of the
  three body sizes (walking, sprinting, jumping, jumping with the legs tucked, crouching, crawling, rolling, dodging and sliding
  at it, from both sides, along its whole width, straight and on a slant). With everything gone that can break it is the same 0:
  there is no glass, and nothing breaks the bars. The same tries at the same window without bars let 420 small, 398 standard and
  201 large bodies through, so a gap would have shown. Shots pass between the bars. The chapel's other windows stay as they are.
- Closing it costs a little way: over all 1,888 ways from the starts to the flags, hills, pickups and mounted guns 0.8 m on
  average. 79 of them grow by more than 5 m; the rocket launcher in the middle aisle is 10 m farther away (176 to 186 m on
  average). Against the map of today the average way grows by 0.45 m. Flag to flag stays 257.73 m both ways.

## Checks on the finished copy

- **Walks** round the corners, along the buttresses and through the rear door, 16 places, every pair, both ways: small, standard
  and large players 480 of 480 each.
- **Headroom** over the body's whole width: outside and in the door at least 3.25 m, on the stair behind it 2.41 m for a large
  player (2.12 m tall).
- **Nobody gets onto the roof.** 8,040 aimed tries at the buttresses, windows and turrets, all three sizes at 15 places, and 610
  bodies that ran and jumped at the walls: none reached it. The roof begins at 4.1 m; the highest foothold outside is 1.4 m.
- **Nobody gets stuck.** 240 bodies let loose round the rear for 30 seconds each: none caught, none fell out of the world.
- **The roofs close.** 89,946 shots straight down over the low part and both aisle ends: none got through. Two flaws were
  found and mended on the way: a wedge open over the arches at both aisles' ends, and a dark hairline on the buttresses' slopes.
- **Bots:** 1,888 of 1,888 ways, no traps, no errors. The map check is OK, with the same three notes about shared walls as today's map.
- **Tests:** the pieces' own tests pass, with new ones for the walks, the roofs' planes round the corners, climbing, the closed
  side and the one door. The four patches were put on the pieces' newest state one after another and gave the same files.

The scripts are in [scripts/](../../map-briefs/st_johns/scripts/README.md).

## What it costs

| | Solid blocks | Props | Kinds of prop | Lights | Tiles |
|---|---|---|---|---|---|
| Limit | 3,000 | 1,500 | 120 | 256 | 1,500 |
| The outside's share | 70 | 0 | 1 | 0 | |
| **The outside takes** | **20** | **0** | **1** | **0** | **7** |
| The map with it, after the first buildings and the new layout | 2,836 | 1,414 | **120** | 210 | 262 |
| The same after Harlan Pryce | 2,825 | 1,444 | 120 | 216 | 257 |
| The same after DeVarne | 2,767 | 1,491 | 117 | 216 | 257 |

A tile's own boxes don't show in the block counter: counted as physics joins them, the outside adds 185 solid boxes to 14,156. The
kinds of prop stand exactly at the limit until DeVarne's rooms land.

## Not proven yet

- What it draws on a phone: that is measured on the joined copy, by the session that counts for all four.
- The 25 steps have run in the browser's MapMaker too and gave the same map as the step tool (17:42 UTC). The corner tiles come
  after that; they are run there again.
- The new pieces have no pictures in MapMaker's palette yet, and the test that compares every map's faces (`paintLooks.test.ts`)
  needs its numbers written anew; both happen when the pieces land, together with their three steps on the coverage map
  ([`steps-chapel-outside-coverage.json`](../../map-briefs/st_johns/steps-chapel-outside-coverage.json)).
