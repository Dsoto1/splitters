# The lawn meets the floors: a shared repair, ready for the next map format step (request 34)

For lane A, who own `packages/shared/src/map/settle.ts`; from the campus session, 2026-12-22.

- **The owner has decided (22 Dec 2026, 17:42 UTC): it waits for the next map format change that is approved for its own reasons.**
  No step of its own, no number reserved. Lane A builds it in then.
- **This is the mended patch. Don't take the first one** (`27b8725ae`): it made the ground at the foot of Iron Coast's bluffs too
  steep for bots, drew dirt roads over floors on Iron Maw, and left start points and pickups under the raised ground.
- Beside this page: `lawn-edges.patch`, made on main `7518fb984`; it applies to `f2d779bb1` and to lane A's next round `6311a378f` as
  well (its first line says so). **No game code is changed on this branch, and no map.**
- **Held against that round, which lands before any format step: every number here stands** ("On lane A's next round", below). The
  browser flows that show or walk the ground were run there too.
- The pictures: `pictures/lawn-edges.jpg`, before and after on four maps. Iron Coast's stair looks the same; the last pair got a
  little worse ("What gets a little worse", below; its two places on St. Jasper's from near: `pictures/lawn-edges-two-places.jpg`).

## What is wrong today

The ground bends only at its own points, 1.25 to 3 m apart. A point under a floor goes down under the slab, 52 cm for most
floors. A floor's edge seldom lies on a row of points, so the ground outside already runs down towards the point inside:

- **a ditch along the wall,** up to 50 cm deep, with the slab's raw side showing;
- or, where the ground is higher than the floor, **grass or sand over the floor's edge,** indoors.

19 of the 49 maps with their own ground have such ditches.

## What the repair does

It moves the points under a slab, which nobody sees, until the ground outside meets the floor's edge.

- **The ground outside a building stays as it was made.** What changes is the last stretch up to a wall.
- **It never makes a slope steeper than players and bots both walk.** Where today's ground is steeper already, it stays.
- **On a hillside no edge gets a bank of more than 10 cm for the sake of another,** nor a ditch deeper than its slab.
- **A walk ends at the floor's edge** instead of being drawn over it, 3 cm under the floor's top. Walks are drawn pulled towards the
  camera (`zOffset` -2 in `pathMeshes.ts`), so one just under a floor shows through it: 1 cm under from 5 m on, 3 cm from 14.
- **Start points, pickups and vehicles that stand on the ground go up or down with it,** as props do already.
- Floors that touch count as one. Rooms, pits, cellars and the air under bridges are left alone.
- No map file changes. MapMaker shows it at once, as it shows all ground as played.

## Today, with the withdrawn patch, and now

All three measured the same way on main `7518fb984`, over all maps.

| | Today | Withdrawn | **Now** |
|---|---:|---:|---:|
| Ditches of 12 cm or more along floors | 2,448 m | 465 m | **476 m** |
| the same as one sees them, with the walks drawn over the ground | 2,443 m | 463 m | **458 m** |
| Ditches where players get to | 1,504 m | - | **445 m** |
| Ground over floors, up to 20 cm high | 124.7 m² | 97.0 m² | **110.5 m²** |
| Walks and dirt roads over floors | 11.1 m² | 29.1 m² | **4.0 m²** |
| the same with those that show through from 14 m | 28.8 m² | 54.6 m² | **15.4 m²** |
| New patches of ground or walk on a floor | - | 2 | **0** |
| Bots' ways lost, of 44,701 | - | 0 | **0** |
| Bots' ways more than 5 % longer | - | 1,086 | **126** |
| Bots' ways more than 5 % shorter | - | 1,167 | **1,168** |
| The longest detour | - | 271 m | **30 m** |
| Start points and pickups under the ground, of 1,645 | 12 | 19 | **10** |
| St. Jasper's: wall feet that newly stand 3 cm or more over the lawn | - | 47 m | **4.5 m** |
| Loading the longest map, St. Jasper's | 198 ms | - | **224 ms** |

| Ditches by map, and the deepest | Today | Withdrawn | **Now** |
|---|---:|---:|---:|
| Iron Maw | 710 m, 34 cm | 0 | **14 m**, 13 cm, 12 of it under a drawn road |
| Rail Stockyard, all outside the outer wall | 294 m, 33 cm | 0 | **0** |
| Bunker Cross, all outside the outer wall | 288 m, 58 cm | 14 m | **14 m** |
| St. Jasper's | 255 m, 52 cm | 38 m | **37 m**, 6 of it under drawn walks |
| Cinder Foundry, 32 m of it in play | 243 m, 230 cm | 0 | **0** |
| Norman Shores | 197 m, 205 cm | 198 m | **197 m** |
| Reactor, 28 m of it in play | 162 m, 58 cm | 7 m | **7 m** |
| Iron Coast | 85 m, 37 cm | 8 m | **6 m** |
| Primeval Park | 51 m, 105 cm | 35 m | **35 m** |

Ten more maps have 2 to 68 m each and stay as they are: Coldwater Gulch 68, Canyon 26, Backwoods 17, Eagle Spires 15, Test
Coverage 11, Fernwood Moon 9, Whiteout Station 8, Sunken Kingdom 7, Step Temple 5, Dustwater 2. What is left is ground made 15 cm
under its floors, the water's edge (Norman Shores), or the corner of a floor that a fold of the ground crosses: one point can't
suit both sides of a corner.

## The largest single patch on a floor

A total can hide one bad spot, so here is the worst one on each map, on a grid of 10 cm. **On all 49 maps no patch is new, and the
road that lay over Iron Maw's shed floors with the withdrawn patch is gone.** The maps left out have none, or the same as today.

| | Today | Withdrawn | **Now** |
|---|---|---|---|
| **Ground, 1 cm to 1 m over the floor** | | | |
| Iron Coast | 11.5 m², 98 cm, (68, -3) | 8.9 m², 99 cm, (-85, -3) | **10.0 m², 99 cm, (75, -3)** |
| Sandfall Colosseum | 7.3 m², 100 cm, (50, 11) | 7.2 m², 99 cm, (43, 11) | **the same** |
| Norman Shores | 5.0 m², 54 cm, (15, -24) | 3.5 m², 16 cm, (66, -59) | **the same** |
| St. Jasper's | 4.4 m², 26 cm, (52, -20) | 1.5 m², 11 cm, (29, -68) | **1.6 m², 11 cm, (29, -68)** |
| **Walks, from 3 cm under the floor's top up** | | | |
| Iron Maw | 2.1 m², 3 cm under, (-36, -81) | 16.9 m², 4 cm over, (132, 116) | **2.1 m², 3 cm under, (-36, -81)** |
| St. Jasper's | 4.8 m², 11 cm over, (18, -68) | 4.5 m², 1 cm over, (-114, -60) | **2.4 m², 1 cm under, (-112, -62)** |
| Backwoods | 5.3 m², 2 cm over, (11, 21) | 5.3 m², 2 cm over | **4.5 m², 2 cm over** |

The withdrawn patch made two new ones on St. Jasper's: 1.8 m² at (-36, -48) and 0.2 m² at (-31, 52). Two of today's patches on Iron
Maw grow a little, both of a road that ends under the corner of the north-east shed, level with the floor's top at most: 0.7 to
1.3 m² at (131, 116) and 0.1 to 0.4 m² at (132, 124).

## What gets a little worse

A point that serves one edge can leave another a little free. Over all maps 1,105 m of floor edge stop showing 5.5 cm or more, and
**26 m begin to,** 6 to 13 cm high (23 m with the withdrawn patch): 10.3 on St. Jasper's, 8.3 on Apex Ring (5 cm today, 6 to 8 now),
5.0 on Norman Shores, 2.3 on Iron Maw. Looked at from near:

- **the gym's west window on St. Jasper's:** a strip of dark brick under the stone, 3 to 9 cm high, over 3 m;
- **the gate tower's corner and DeVarne's porch, also there:** the cobbles and the lawn no longer lie on the floor, and about a metre
  of the slab's dark side shows instead, up to 8 cm;
- **Iron Maw's north-east shed, from outside:** a line one pixel thin runs over the dark floor. It is the road's own crest, 3 to 8 cm
  under the floor, pulled forward by the drawing. A walk that isn't drawn where a floor lies over it would end that everywhere.

## What the slope limit leaves

**No ditch anywhere.** On six maps some sand or lawn stays over a floor that the rule without the limit would clear, counted here
up to 60 cm high:

| Map | What stays | The places (x, z) |
|---|---|---|
| Iron Coast | 43.1 m² in 35 places | (-64, -48) 6.3 m², 59 cm high; (-86.3, -44.5) 6.3, 53; (76.1, -44.4) 4.8, 53; (56, -47.1) 4.7, 60; (152.2, -49.5) 3.6, 59; (-155.8, -57) 2.3, 57; (145.5, -45.3) 2.2, 55; (55.7, -51.9) 1.7, 30; (-148.3, -57.1) 1.4, 41; (125.4, -47.9) 1.1, 59; the other 25 under 0.9 m² each |
| Norman Shores | 1.7 m² in 2 | (17, -23.2) 1.5 m², 42 cm, today 51; (15.5, -20.9) 0.2, 15, today 19 |
| St. Jasper's | 0.7 m² in 2 | (51.9, -23.7) 0.5 m², 5 cm, today 22; (51.6, -20.3) 0.2, 17, today 23 |
| Whiteout Station | 0.2 m² | (-16.4, -8.9), 59 cm |
| Rail Stockyard | four spots of 200 cm² | 1 cm high |
| Sandfall Colosseum | nothing that shows | |

All of it is there today, as high or higher, **but for five small spots indoors on Iron Coast** that come up 5 to 12 cm, 0.3 to
0.5 m² each, because a ditch on the building's other side closes: (-85.4, -2.8) and (-85.2, 2.8) 51 to 60 cm, (69.3, 2.8) 45 to
52, (69.1, -2.9) 36 to 41, (-155.3, -12.9) 40 to 52.

## How steep is walkable

**Players walk up to 50 degrees, the bots' net ends at 37.** The net drops a cell when its neighbours on either side lie more than
a step apart: 0.3 m over two cells of 0.2 m, so 0.75 m a metre. Tried on hillsides: at 37.2 degrees there is a way, at 38.0 there
is none. The limit is worked out from the game's own numbers, for players and bots at once:

```ts
export const WALK_SLOPE = Math.min(Math.tan((PLAYER.maxSlopeDegrees * Math.PI) / 180), PLAYER.maxStepHeight / (2 * NAV_CELL));
```

A test builds a hillside just under it and one just over: bots must have a way up the first and none up the second. So it fails as
soon as the net or the player changes and the number doesn't.

## The bots' ways

Every way from every start point to every flag, hill, bomb site, objective, pickup and vehicle, on the 21 maps whose ground the
withdrawn patch changes: 44,701 ways.

| | Ways | Lost | Over 5 % longer, withdrawn | **now** | Over 5 % shorter, now | The longest detour, now |
|---|---:|---:|---:|---:|---:|---|
| Iron Coast | 3,936 | 0 | 1,051 | **91** | 12 | 281 to 312 m, `spawn_vwbr8gj36b` to `mount_wh9rpxh3x3` |
| Iron Maw | 8,635 | 0 | 23 | **24** | 27 | 391 to 412 m, `spawn_ffa_011` to `pickup_003` |
| Diamond Park | 3,674 | 0 | 10 | **10** | 774 | 10 m on 228 |
| Cinder Foundry | 2,338 | 0 | 1 | **1** | 347 | 5 m on 70 |
| Norman Shores | 3,725 | 0 | 1 | **0** | 0 | none |
| Primeval Park, Backwoods | 2,633 | 0 | 0 | **0** | 8 | 4 m on 120 |
| St. Jasper's | 1,888 | 0 | 0 | **0** | 0 | 9 m on 206 |
| the other 13 | 17,872 | 0 | 0 | **0** | 0 | none |
| **All** | **44,701** | **0** | **1,086** | **126** | **1,168** | |

- **Which maps change now, 21 of the 49 with their own ground:** Apex Ring, Backwoods, Bunker Cross, Cinder Foundry, Citadel, Diamond
  Park, Eagle Spires, Fernwood Moon, Glacier Line, Iron Coast, Iron Maw, Norman Shores, Primeval Park, Rail Stockyard, Reactor,
  Sandfall Colosseum, Shingle Point, St. Jasper's, Step Temple, Sunstone Crag and The Spillway. **The other 28, and the 41 maps
  without ground of their own, are the same byte for byte** (the whole loaded map as text). Whiteout Station is one of them again.
- **Apex Ring is new in that list:** two points under a road go down 2 and 4 cm. Its 2,195 ways: none lost, one longer (14 m on 307),
  five shorter.
- **The last step, walks ending 3 cm under a floor, changed four maps:** Iron Maw (17 points, up to 3 cm), St. Jasper's (44, up to
  10), Backwoods (1, 2 cm) and Apex Ring. Their ways, start points, pickups and cover were measured again after it.
- **The stair on Iron Coast is as today.** The withdrawn patch sent bots round it: 121 m became 392 m, from `spawn_t6ne1d02gi` to
  `objective_s69u3r9s0o`.
- **None of today's own ways is closed.** For each of the 126 it is still open on the new ground, step by step; the search picks
  another. It goes by the middles of the net's pieces, and a small change of the ground cuts the pieces differently.
- **A trifle does as much.** With today's code, moving one ground point in a hundred by a centimetre makes 121 ways longer on Iron
  Coast and 150 shorter; on Iron Maw 25 and 40.
- The sum of all ways: Iron Coast +0.4 %, Iron Maw and St. Jasper's no change, Diamond Park -4.3 %, Cinder Foundry -2.9 %.
- 867 ways on Norman Shores don't exist, today or with it.
- **St. Jasper's:** every way to a flag is there; the longest change is 2.6 m on 299.

## Start points and pickups

All 828 start points and 817 pickups on the 21 maps of the first table were looked at, and Apex Ring's 43 and 46, where none moves.
**The ground changes at 20 and 20 of them; 16 of the 40 change their own height, by 20 cm at most. None ends under the ground or in
a wall because of it,** and two that lie under the ground today come up (St. Jasper's `spawn_2898`, Glacier Line `pickup_392`). In a
real match a body was put on each of the 20 start points and walked off it in eight directions, and each of the 20 pickups was taken
from every side it can be reached: **each stands and is taken as today,** two shotguns on Cinder Foundry from one side more, **but
for one run:** from Rail Stockyard's `252`, S and D at once, a body now stops dead after half a metre on the open floor. The ground
isn't the cause but a fault every floor has today, with its cure already built (`DEAD_STOPS.md`); from the same start point W and A
do it in today's game. On all the floors of the 21 maps it happens as often with the repair as without: 646 of 18,832 runs, and 646
of 18,813.

The 16: ten on Iron Maw, two on Eagle Spires (1 cm), one each on St. Jasper's, Backwoods, Glacier Line and Iron Coast. For the
other 24 only the ground under their floor moves.

| Map | Start points | Pickups |
|---|---|---|
| Iron Maw | `embers_002`, `003`, `018`, `019`: 20 cm up with the ground; `006`: +3 under its floor; `ffa_009`: 1 cm down, onto its ground | `005`, `014`: 20 cm up with the ground; `026` +31 under its floor; `004`, `013`, `025` -1 to -3 |
| Cinder Foundry | `417`, `418`: +250, deep under their floor | `457`, `458`, `461`, `462` +250, `486`, `487` +25, all under floors |
| Rail Stockyard | `247`, `252`: +25, under their floor | `278`, `279`: +38, under their floor |
| St. Jasper's | `2898`: 8 cm up, onto its ground; `2926`: +18, under its floor | `2865` +28, `2863` -8, `2864` -16, `2888` -4, all under floors |
| Primeval Park | `186`: +9, under its floor | |
| Step Temple | three, +1 to +2, under their floors | |
| Eagle Spires | `401`, `402`: +2, under their floor | |
| Backwoods | `129`: 14 cm down, onto its ground | |
| Iron Coast | `4d07mr4gjm`: 2 cm down, onto its ground | |
| Bunker Cross | | `216`: +13, under its floor |
| Glacier Line | | `392`: 13 cm up, onto its ground |

No flag, hill, bomb site or objective moves. One vehicle does, 31 cm up with its ground: Iron Maw's hover bike.

**The four and the two that stand in a ditch on Iron Maw today** (beside the brick sheds, heights in metres):

| | The ground there, today | with the withdrawn patch | **now** | The point itself, today | with the withdrawn patch | **now** |
|---|---:|---:|---:|---:|---:|---:|
| `spawn_embers_002`, `003`, `018`, `019` | -0.22 | -0.03 | **-0.02** | -0.17 | -0.17, buried 14 cm | **0.03** |
| `pickup_005`, `pickup_014` (submachine guns) | -0.22 | -0.03 | **-0.02** | -0.17 | -0.17, buried 14 cm | **0.03** |

A player starts 3 cm over the ground there, as today. The weapon hangs half a metre over its yellow disc, and the disc lies on the
sand in plain sight. Each is taken from as many sides as today: 6 of 6, and 2 of 2 (the other sides are a container's walls).

**Seen by another player in third person** (`embers_002`, today's game and the repaired build in the browser, frame by frame, 60 a
second): the figure stands with its feet on the ground, and is neither lifted nor stutters in the second after its start. For two
frames after it drops onto the ground it is drawn 8 cm too low; today's game does the same, 5 cm.

## Cover

18 maps, 720 places where the ground changes in play, about 11,500 lines of sight each for standing, crouched and lying, both ways
round.

- **Newly hidden:** 5 standing, 8 crouched, 20 lying. They showed 17 % of themselves at most before, but for one spot: whoever lies
  on The Spillway's hilltop at (100.8, 17) showed up to 29 % to someone below.
- **Newly seen:** 10 standing, 29 crouched, 55 lying. They show 24 % of themselves at most.
- **Nobody can hide in one of Iron Maw's ditches today,** not even lying, from 10, 20 or 40 m. Lying in one is some cover: 62 % of the
  body shows, with the repair 69 %. On St. Jasper's 58 and 64 %.
- Rail Stockyard's ditches can't be seen from any place a player can stand.

## The foot of St. Jasper's walls

Where the ground stood higher than the floor, a wall's foot can now stand free of it. The withdrawn patch left 47 m of such feet
3 cm or more over the lawn, 32 m of them along the gym's south front, 4 to 5 cm high. **Now it is 4.5 m,** and none on the south
front:

| Where | How much | The lawn against the wall's foot, today and with it |
|---|---:|---|
| The gym's west front, x 108, z 8 to 24 | 3 m | 10 cm over to 2 under; 3 to 9 cm under |
| The stair bay, south, (20.9, 57.9) | 0.75 m | 9 cm over to 2 under; 4 to 16 under |
| The stair bay, north, (20.4, 68) | 0.25 m | 1 cm over; 4 under |
| DeVarne Hall's porch, east side, (52, -27.5) | 0.5 m | 7 to 8 cm over; 6 to 8 under |

The gym's west front is the last pair in `pictures/lawn-edges.jpg`: a strip of dark brick under the window's stone.

**All feet that stand 3 cm or more over the lawn:** 246 m today, 290 m with the withdrawn patch, **121 m** now. Those of 12 cm or
more go from 155 m to 41.

## On lane A's next round

Everything above was measured on main `7518fb984`. Lane A's round (`wip/lane-a-next-3`, `6311a378f`) lands before any format step and
changes campus pieces, so it was all held against that round on 22 December, 20:31 to 20:55 UTC. **The numbers stand:**

- The patch applies as it is. No map file differs between the two, and nothing in the ground, the walks or the bots' net.
- **The ground as played is the same byte for byte on all 90 maps,** without the patch and with it. The repair changes the same 21.
- The loaded map as text and its solid boxes are the same on 88 maps. St. Jasper's and Test Coverage hold two pieces that the round
  changes: the roof slabs over the chapel narthex's stairs lie 10 cm higher (7.8 m), and some leaded windows are a little larger.
- **St. Jasper's was measured again all the same,** without and with the patch: its 1,888 ways, 41 start points and 35 pickups, the
  patches on its floors, the feet of its walls. Every number is the one on this page.
- The gym's west window and the gate tower's corner were looked at again at full size. They look as they did on `7518fb984`:
  `pictures/lawn-edges-two-places.jpg`.
- **It holds for the round as it is in its check too, `76defa2bd`** (21:49 UTC). Between the two no map differs, no set piece, no shared
  and no server code, and none of the patch's eight files. Only the cliffs, the skyline and the coast outside the maps are drawn a
  little differently, so pictures from the two don't compare. Should the round change once more, the same look at those folders tells.
- One unit test was red on `6311a378f`, without the patch as well: `terrainGrid.test.ts`, where a test helper still had the old order of a
  map file's sections. Lane A mended it, and on `76defa2bd` it passes: 12 of 12, and with the patch on it 102 of 102 together with the
  patch's own three test files.

## At the format step: two versions of the page

**A page and a host each work the ground out for themselves.** On one version they agree to the last digit. On two they don't, so
the step has to keep them apart. What happens if it doesn't was tried on Iron Maw, the browser's own prediction on one ground and
the host's match on the other, 50 ms each way:

| | Along a wall, corrections a minute | Usual size, biggest | The view trembles by at most | Up to a wall and back |
|---|---:|---:|---:|---:|
| Same version on both sides | 8, all by one wall | - | 1 cm | 0 |
| Page older, host newer | 1,023 | 8 cm, 18 cm | 11 cm | 90 |
| Page newer, host older | 750 | 4 to 8 cm, 22 cm | 10 cm | 125 |

Nobody falls through or gets stuck. But the view trembles beside such walls, so:

**An older page at a newer host is refused already,** without new code, as soon as the format number goes up: "This game runs a newer
map format (v80; yours reads up to v79). Reload the page to update, or pick another game." (`mapFormatRefusal`, `protocol.ts`.)

**A newer page at an older host still gets in, and needs something new.** `mapFormatRefusal(79, 80)` lets it in, the page loads the
map itself and lays the new ground. **Reloading that page doesn't help:** it is the host who has to reload. Two places can tell:

- the page at the welcome, where it knows the map's format: below the step's number it leaves with a line that says whose version is
  old, for instance "This game's host runs an older version. Ask them to reload their page, or pick another game.";
- the list of games, where `needsNewerGame` (`net/lobby.ts`) marks newer hosts today; the same mark for older ones.

How to test it then (nothing to build now):

1. **Matching versions move the same.** One unit test over all maps: the ground as played, made twice from the same file and once
   more from its own result, is the same to the last digit. And the walk along eight walls of Iron Maw above, host and page on the
   step's build: no more corrections than today's 8 a minute, none up to a wall and back.
2. **Older page, newer host.** Cases beside the ones there are: `packages/shared/test/mapFormatRefusal.test.ts` (the line names both
   numbers), `packages/server/test/admission.test.ts` and `packages/client/test/admission.test.ts` (refused with code 4013 before it
   takes a place, displaces a bot or gets the map).
3. **Newer page, older host.** Like MV03 in `packages/client/test/rejoinPolicy.test.ts`, the other way round: a welcome whose map is
   below the step's number ends in the menu at once, isn't tried again, and the menu keeps the line about the host. Also when the
   host goes on to its next map, and after a dropped link.
4. **Two real builds,** the step's and the one before it, each hosting for the other's page, by code, by link and from the list: both
   lines are read off the screen. And each hosting for itself: the game starts.

## Checked

- **Ten new tests.** Seven of them fail with the withdrawn patch:
  - *the lawn beside a floor meets it, wherever its edge runs between the ground's points: no ditch, no grass over it;*
  - *a walk that runs up to a floor ends at its edge: it is never drawn over the floor, nor far under it;*
  - *a walk that runs across a floor's corner stays under the floor there too* (Iron Maw's sheds, the fault the pictures showed);
  - *where walks overlap along one edge, neither that edge nor the next one round the corner gets a ditch for them;*
  - *bots go straight up a stair that starts at a floor's edge, under a lawn 60 cm higher* (withdrawn: 26 m instead of 18);
  - *the lawn beside a floor stays walkable;*
  - *start points, pickups and mounts on the ground go with it too; off the ground, on a floor, or a flag: they stay;*
  - and three more: the hillside without banks, how high a walk is drawn, and where the bots' net ends.
- The 27 test files that touch the ground pass (482 tests), and the eight all-maps files (90). Shared, client, server and host
  typecheck. A second pass over the ground moves nothing, on any map.
- **Loading** (both versions by turns, the middle of nine): the longest map, St. Jasper's, takes 224 ms instead of 198. Iron Coast 212
  instead of 197, Sandfall Colosseum 120 instead of 97, Iron Maw 116 instead of 97. All maps one after the other: 3.4 s instead of 3.2.
- The same tests on lane A's round `6311a378f`: 481 of 482, the one being `terrainGrid` above (mended since), and 90 of 90; all four
  packages typecheck there too.
- **Not run:** anything on a real graphics card.

## The browser flows, with the patch on `6311a378f`

Played on 22 December, 20:43 to 22:26 UTC, one after the other. The patch's shared files make `e2e/flowMap.mjs` choose the whole
suite, so GitHub plays all of it at the format step anyway; these are the flows that show or walk the ground.

**All of them pass, 910 checks, and no screenshot baseline has to be made again.**

| Flow | What it has to do with the ground | Checks passed |
|---|---|---:|
| `visual` | the five screenshot baselines: menu, MapMaker, arena, env lab, canyon | 5 of 5 |
| `editorpieces` | a room dragged over raised ground in MapMaker: the ground goes down under it and comes back where it was; Test plays the ground MapMaker showed | 87 of 87 |
| `maps` | the 20 changed maps other than Citadel: a match on each, the player starts on solid ground; each opens in MapMaker with no error and nothing lost | 40 of 40 |
| `citadel` | the 21st changed map, a match | 3 of 3 |
| `canyon` | hills, lakes, rivers, ramps and plateaus made in MapMaker; a match on Canyon | 25 of 25 |
| `coverage` | the map with one of everything, played and opened in MapMaker | 12 of 12 |
| `traffic` | a track laid with the path tool; Apex Ring's cars drive theirs | 15 of 15 |
| `ctf` | Capture the Flag on Bunker Cross, flags fetched and carried home over the ground | 18 of 18 |
| `editorstructure` | buildings on a hillside: Fit, Cut and Snap, a basement | 78 of 78 |
| `editorux` | MapMaker's tools and what it says about the ground | 252 of 252 |
| `editorbuild` | the Build tool, storey by storey | 79 of 79 |
| `editorenv` | the ground theme painted, tunnels | 69 of 69 |
| `scenery` | plateau, ramp and Create terrain with scenery on them | 18 of 18 |
| `editortools` | the ground painted and its grid changed, tunnels and levels below it | 209 of 209 |

- **The five baselines show none of the 21 maps the repair changes.** With the patch they differ from the committed pictures by
  2.60 % (menu), 0.52 (MapMaker), 0.91 (arena), 0.49 (env lab) and 1.55 (canyon); 8, 6, 8, 10 and 10 are allowed.
- **The same five scenes without and with the patch, against each other:** MapMaker and the env lab are the same to the pixel. The
  menu differs by 0.07 %, the arena by 0.29 and the canyon by 2.8, all of it things that move by themselves: a figure and a hand that
  breathe, a turning pickup, idling cars.
- **One run was red on the way, and it was this machine:** Bunker Cross didn't load within a minute in `ctf`. With the three minutes
  GitHub gives it passes, with the patch and without it.
- **What to expect at the step:** nothing of the ground's in the baselines. The maps' cards in the menu aren't tied to the ground
  either; they show the old one until they are taken again, and no check turns red for it.
- **Not run:** the flows that neither show nor walk the ground (weapons, menus, sound, network and so on). Three near ones were left
  out because they had nothing new to tell: `horde` plays Sandgate and `testrange` the Training Range, two maps the repair doesn't
  change; `splitbeds` listens to St. Jasper's rooms, and the ground at its outdoor stand is the same.

## In the patch

`settle.ts` (`meetFloors`, called by `terrainUnderFloors`; `walkRoom` and `WALK_UNDER`, how far under a floor a walk ends;
`rebeddedEntityY`), `paths.ts` (`pathLiftNear`), `sim/constants.ts` (`NAV_CELL`, `WALK_SLOPE`), `nav/index.ts` (reads `NAV_CELL`, same
value as before), the editor's `editorView.ts` (start points, pickups and vehicles shown where they will stand), and the tests.

```bash
git apply docs/map-briefs/st_johns/patches/lawn-edges.patch
```

## Seen on the way, in today's code

None of this is in the patch, and none of it needs the format step.

- **Walks show through floors from a distance,** because they are drawn pulled towards the camera (`zOffset` -2 in `pathMeshes.ts` and
  `roadMeshes.ts`). Not drawing them where a floor lies over them would end it, and the thin line on Iron Maw's shed with it.
- **A player can stop dead on open floor,** running exactly along its corner-to-corner line: `DEAD_STOPS.md`, with a count. Its cure
  is built (`wip/fix-diagonal-stop`, def7bb005) and not on main yet. (This line named a tile seam on Rail Stockyard before. That was
  wrong: a lamp post stands there.)
- **MapMaker's ramp says "players and bots can walk it" up to 50 degrees** (`rampInfo` in `editor/groundFit.ts`). Bots find a way up to
  37 and none from 38.
- **Ten things lie under solid ground today** and stay there: pickups on Cinder Foundry (`500`, `506`, `510`, 12 to 33 cm), Iron Coast
  (`n7qcl0z07b`, 34) and Norman Shores (`478`, 38), all still within reach but with their disc buried; start points on Iron Coast
  (`16qtgjv4nn`, `7mzl29pqsg`, `6xhkw30wyj`, 6 to 10), Citadel (`w9sdjfv9q9`, 11) and Primeval Park (`192`, 16). A line in MapMaker's
  check would find them (request 35).
- **Two targets are a centimetre away from being lost to bots:** Iron Coast's `objective_s69u3r9s0o`, if the ground point at
  (86.25, -152.5) goes down 1 cm, and Iron Maw's `mount_gun_jeep_006`, if the one at (-18, -51) does.
