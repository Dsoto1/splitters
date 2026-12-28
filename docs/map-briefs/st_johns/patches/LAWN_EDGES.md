# The lawn meets the floors: a shared cure, ready to take (request 34)

For lane A, who own `packages/shared/src/map/settle.ts`, from the campus session, 2026-12-22. Tried on throwaway copies;
**no game code is changed on this branch,** and no branch is offered for landing. Beside this page: `lawn-edges.patch`.

**Taken** with map format 80 (27 December 2026, lawn-edges-main.patch). Tried again there, on all 50 maps with ground of their
own: the ground made a second time is the same; of 7,675 ways between starts, on the bots' mesh, none is lost before or after.
202 are more than a metre longer or shorter (152 shorter, 50 longer). Two equal builds with it, on Iron Maw, six walks: host and
guest agree to the millimetre, no correction (docs/verify/2026-12-27-only-this-copy says how that was tried). Two different
versions don't play together any more.

**Three maps play otherwise with it,** should their rows move in the bots' scorecard.

| Map | Ways more than 5 m longer or shorter | What changes |
|---|---|---|
| Diamond Park | 77 of 270: 76 shorter, by up to 62 m; one longer, 6.5 m | a ditch along a floor's edge closed the sunken paths in the middle; they are ways now |
| Cinder Foundry | 18 of 160, all shorter, by up to 19 m | a nearer way across the yard |
| Iron Coast | 22 of 480: 3 shorter, by up to 28 m; 19 longer, by up to 16 m | nothing is closed: at two places (44.5, -41 and 33.6, -34) bots jump down the edge about 5 m further along; otherwise the search picks another way |

On Diamond Park a person walking in from x 16, z -21 towards 15, -11.6 stuck in the ditch before the first step (15.1, -16.9)
and had to jump; with it they walk through. St. Jasper's ways change by at most 2.8 m.

**Bots on those three** (lane A's lead, 27 December): matches of 180 s, the same seeds without it and with it.

| Map, mode | Pairs | Seconds stuck | Kills | Falls |
|---|---|---|---|---|
| Diamond Park, Team Deathmatch | 4 | 341 → 311 | 383 → 434 | 0 → 2 |
| Diamond Park, Capture the Flag | 4 | 334 → 251 | 656 → 804 | 4 → 2 |
| Cinder Foundry, Team Deathmatch | 4 | 210 → 151 | 166 → 177 | 20 → 20 |
| Iron Coast, Capture the Flag | 4 | 273 → 241 | 1,004 → 1,090 | 14 → 8 |
| Iron Coast, Team Deathmatch | 12 | 794 → 800 | 1,704 → 1,653 | 30 → 14 |

Iron Coast's deathmatch had 510 → 400 kills over its first four pairs, so eight more were played: 1,194 → 1,253. Over twelve
the difference is chance. Deaths from falls: 2 without it, 1 with it, both on Cinder Foundry.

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
