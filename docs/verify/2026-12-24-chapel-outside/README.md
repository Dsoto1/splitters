# The Sentinel Chapel: the outside at the rear, after the approved picture (24 December 2026)

The owner decided on the chapel's outside after playing the map (oversight list, 24 December, 14:12 UTC) and approved a
picture of it: the side door goes, red tiles, pale trim and stepped buttresses run round both rear corners, a low
eight-sided turret stands at each, and the rose window sits in a pointed arch over the one rear door. This is that outside,
built with MapMaker's own steps on the copy that holds the [new layout inside](../2026-12-24-chapel-layout/README.md)
([`draft-chapel-outside.json`](../../map-briefs/st_johns/draft-chapel-outside.json), 25 steps). **Nothing is placed yet: it
waits for the owner's word on the pictures.**

![The approved picture, the map today and the new outside](1-approved-angle.jpg)

The brick house behind looks different because this copy also holds the refresh of the map's first buildings, which waits
for a yes of its own.

## The pictures

Same places, same light on both maps. Each was looked at.

| Sheet | What it shows |
|---|---|
| [1-approved-angle.jpg](1-approved-angle.jpg) | the approved picture, the map today and the new outside, from the picture's angle, at 9:30 in the morning |
| [2-eye-level.jpg](2-eye-level.jpg) | from the walk, straight before the rear door, from the road, from the lawn and from above, today and new |
| [3-side-door.jpg](3-side-door.jpg) | the closed side door from both sides, and along the right aisle toward it |
| [4-details.jpg](4-details.jpg) | from near: a turret, the rear door under its hood, the rose window in its arch, the roof round the corner, the gable where two roofs meet, the altar inside |
| [5-low.jpg](5-low.jpg) | the same on Low, as a phone draws it |
| [6-morning.jpg](6-morning.jpg) | the rear at 9:30 in the morning; at 3 pm it lies in its own shade |

## Where it differs from the picture

1. **The low part behind the altar is 8 m deep, not about 4,** because the hall, the stair and the rooms behind the altar stay
   as they were just approved.
2. **Its eaves stand 0.9 m higher than the side aisles',** because those rooms keep their ceilings; where the two roofs
   meet, a sloping gable with a pale stone coping divides them.

Small ones: the buttresses' slopes sit lower and the turrets' slits higher than in the picture, so that nobody can climb onto
the roof by them. The windows are the chapel's own, as everywhere on its ground floor.

## What was built

| | |
|---|---|
| Corner turrets | two, eight-sided, 6.4 m high (the front towers stand 14.4 m), the same battlements, solid, no way in |
| Roof | red tiles over the whole low part, folded round both corners, over the ends of both aisles; pale eaves |
| Buttresses | six stepped ones round the low part, two on the end wall that climb to its battlements |
| Rose window | the same window over the altar; outside a wheel 5 m wide in a pointed arch of pale stone, 8.7 m wide and 8.9 m high |
| Rear door | the one door in the middle, now with a pointed hood and a step level with the walk |
| Side door | gone: the aisle's own stonework, and a window like its neighbours |

Everything is our own: three tiles, one window and two set pieces any map can use, and three new choices on the chapel's altar
bay. Four patches hold them with their tests:
[`chapel-roof-tiles`](../../map-briefs/st_johns/patches/chapel-roof-tiles.patch),
[`chapel-rose-arch`](../../map-briefs/st_johns/patches/chapel-rose-arch.patch),
[`chapel-bay-ends`](../../map-briefs/st_johns/patches/chapel-bay-ends.patch) and
[`chapel-rear`](../../map-briefs/st_johns/patches/chapel-rear.patch), in this order.

## The side door

- Today it is an open archway without a leaf, a trigger or a path: only lawn lies before it. In its place stands a wall with
  a window; no opening, trigger, path or way of the bots leads to it any more.
- The new window has a frame and no glass, like every ground-floor window of the chapel today. A player can climb through
  it, as through the others. If it should keep people out, glass is one choice in MapMaker.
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
- The 25 steps have run without a refusal through MapMaker's own step tool, not yet in the browser. That comes before a landing.
- The new pieces have no pictures in MapMaker's palette yet, and the test that compares every map's faces (`paintLooks.test.ts`)
  needs its numbers written anew; both happen when the pieces land, together with their three steps on the coverage map
  ([`steps-chapel-outside-coverage.json`](../../map-briefs/st_johns/steps-chapel-outside-coverage.json)).
