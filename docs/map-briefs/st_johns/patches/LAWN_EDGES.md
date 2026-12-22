# The lawn meets the floors: a shared cure, ready to take (request 34)

For lane A, who own `packages/shared/src/map/settle.ts`, from the campus session, 2026-12-22. Tried on throwaway copies;
**no game code is changed on this branch,** and no branch is offered for landing. Beside this page: `lawn-edges.patch`.

## What is wrong

The ground bends only at its own points, 1.25 to 3 m apart. A point under a floor goes down under the slab, 52 cm for most
floors. A floor's edge seldom lies on a row of points, so the lawn outside runs down towards the point inside:

- **a ditch along the wall,** up to 50 cm deep, with the slab's raw side showing;
- or, where the lawn is higher than the floor, **grass over the floor's edge,** indoors.

`pictures/lawn-edges.jpg` shows it on Iron Maw, `pictures/floor-repair.jpg` and `pictures/ground-steps-tried.jpg` on St.
Jasper's. It is on 19 of the 49 maps with their own ground.

## Take it

```bash
git apply docs/map-briefs/st_johns/patches/lawn-edges.patch
```

It applies to main (`104c7b02d`) and to lane A's `587b97e1e`. One new function, `meetFloors`, called by
`terrainUnderFloors`:

- **Only points right under a slab move, and nobody sees them.** They come up until the lawn along the edge is level with
  the lawn outside, or go down until it is 5 cm under the floor's top. The lawn outside a building stays as it was made.
- **On a hillside no edge gets a bank of more than 10 cm for the sake of another,** nor a ditch deeper than its slab.
- **Floors that touch count as one floor.** A seam between two is no edge.
- **Rooms, pits, cellars and the air under bridges are left alone.**
- **No map file changes.** It works on the ground as played, so MapMaker shows it at once.

## What it does

| | Today | With it |
|---|---|---|
| Ditches of 12 cm or more along floors, all 49 maps | 2,448 m | **465 m** |
| Lawn over floors, all 49 maps | 124.7 m², 113 places | **97.0 m², 97 places** |
| Iron Maw, ditches | 710 m | 0 |
| Rail Stockyard | 294 m | 0 |
| Bunker Cross | 288 m | 14 m |
| St. Jasper's | 255 m | 38 m |
| Cinder Foundry | 243 m | 0 |
| Reactor | 162 m | 7 m |
| Iron Coast | 85 m | 8 m |
| St. Jasper's, lawn over floors | 13.7 m² | 4.0 m² |

**What stays.** Norman Shores' 198 m are lawns 15 cm under their floors, or the water's edge. Elsewhere it is mostly the
corner of a floor that the ground's fold crosses: one point can't suit both sides of a corner.

**A small price.** Where the lawn stood higher than the floor, a wall's foot can now stand 3 to 5 cm over it: 30 m on St.
Jasper's, nearly all along the gym's south front. On the same map the foot of 395 m of wall comes closer to the lawn.

## Checked

- **Two new tests** in `packages/shared/test/terrainFloors.test.ts`. The first fails without the cure ("lawn at 0: expected
  -38.74 to be greater than -6.5"): *the lawn beside a floor meets it, wherever its edge runs between the ground's points: no
  ditch, no grass over it.* The second guards the cure itself, an earlier version failed it: *on a hillside below a floor the
  lawn along its walls stays where it was: no edge gets a bank for the sake of another.*
- That file and six others that touch the ground pass (234 tests), and so do the eight all-maps files (90 tests). The shared
  package typechecks. A second pass over the ground changes nothing, on any map.
- **St. Jasper's:** all 208 ways from the 41 spawns arrive, the longest change is 2.5 m; solid blocks as before.
- **Pictures** of St. Jasper's (29 views) and Iron Maw (two) on High, today and with it, looked at one by one.
- **The cost:** 2 to 3 ms more when a map loads (St. Jasper's 5.3 to 7.9 ms). Nothing while playing.
- **Not run:** the browser flows, the client's typecheck, and nothing on a real graphics card. Screenshot baselines that show
  a floor's edge may need making again.

## An older page with a newer host

**Joining does not need the same build.** A host compares two numbers with the page: the protocol (5) and the map format (79).
The cure changes neither, so a page left open since before it lands joins a host that has it, and the other way round. Each works
the ground out for itself.

Tried on Iron Maw: the browser's own prediction on one ground, the host's match on the other, 50 ms each way. Eight walls, half a
metre off them, at a run and at a sprint (330 m), and eight times up to a wall and back, three times over (128 m).

| | Along a wall: corrections a minute | Usual size, biggest | The view trembles, usually, at most | Up to a wall and back: a minute |
|---|---:|---:|---:|---:|
| Same version on both sides | 8, all by one wall | - | 1 cm, 4 cm | 0 |
| **Page older, host newer** | **1,015** | 8 cm, 24 cm | 3 cm, 12 cm | 101 |
| Page newer, host older | 751 | 7 cm, 22 cm | 5 cm, 9 cm | 123 |

**So the view trembles beside such a wall,** as long as you stay within about two metres of it. Nobody falls through or gets
stuck: every walk ends where it ends with one version. No correction is a jump, the game eases them all. Other players there
are drawn up to 23 cm above the grass, or in it. Away from the walls nothing changes, and a reload ends it.

For whoever lands it, two ways:

- **Let it be,** as with every change of this rule so far. The mix lasts as long as pages stay open across the landing.
- **Land it with the next map format number.** A host then turns an older page away before it takes a place: "This game runs a
  newer map format (...). Reload the page to update, or pick another game." No new code. A newer page at an older host still
  gets in.

## What changes in play

- **Nobody can hide in a ditch today.** Iron Maw's are up to 34 cm deep at the wall, 17 to 23 cm where a body fits. From 150
  places in them, seen by eyes 1.6 m up at 10, 20 and 40 m all round (9,063 lines of sight), nobody was hidden: not standing, not
  crouched, not lying. **Lying there is some cover:** at 40 m 47 % of the body shows instead of 72 %, at the least 24 %. With
  the cure it is plain lawn.
- **On Bunker Cross and Rail Stockyard the ditches are out of bounds:** 283 of 288 m and 260 of 294 m run outside the outer
  wall, where the game puts a player back inside after six seconds.
- **What stands in one, on all 49 maps: four spawns and two weapon pickups, all on Iron Maw** (`spawn_embers_002`, `_003`,
  `_018`, `_019`, `pickup_005`, `pickup_014`). No flag, no hill, no bomb site, on any map.
- **Those four spawns** were bedded on the low lawn. With the cure a new player starts 14 cm in the grass, is lifted out within
  half a second and walks off as today (tried on all four). Bedding the six again in MapMaker would tidy it: a change to Iron
  Maw, not made here.
- **Else** nine props and one door rest on ground that moves, by 6 to 16 cm.
