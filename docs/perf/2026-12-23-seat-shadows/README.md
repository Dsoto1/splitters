# The second view's shadows in split screen on High: a caster only where it can show

Perf session, 23 Dec 2026, last added to 12:56 UTC. Branch `wip/fix-seat-cascade-rule` 3ccb683f1, from main 10138c591.
**Software drawing:** pictures and counts, nothing about frame rate.

## In short

- Each view has a shadow map of three parts (near, middle, far). The first view's map leaves a caster out of a part where its
  shadow can't show. The second view's had no such rule and drew every caster into all three. Now it asks the same rule.
- **Sunstone Crag: no shadow is missing with the rule.** Far trees look different, and there the rule is right: they now match
  the first view's own picture.
- **St. Jasper's and Market Town, as far as drawn: the same.** What changes most is the edges of trees' shadows (below).
- **The second map draws 45 to 74 % less:** 63 % fewer draws on Sunstone Crag, 74 % on St. Jasper's, 45 % on Market Town.

## The pictures, Sunstone Crag

The very same frame on a made clock: with the rule, without, and with it again as the control. Pixels of the second view (of
518,400) that change by more than 8 of 255.

| Place of the second player (x, z) | Day: rule / control | Second sun: rule / control |
|---|---:|---:|
| 1: -112, -12 | 385 / 4 | 359 / 0 |
| 1 and 2 swapped: 112, 12 | 4 / 1 | 15 / 6 |
| 2: 112, 12, the first player elsewhere | 4 / 0 | 8 / 0 |
| 2, swapped: 20, 0 | 0 / 0 | 0 / 0 |
| 3: 20, 0 | 0 / 0 | 0 / 0 |
| 4: 108.7, -12.1 | 65 / 10 | 79 / 4 |

The map's own sun stands about 9 degrees up, the second one about 12: the day is the harder case here.

- `sunstone-day.jpg`: place 1. Top: without, with. Middle: the first view's own picture of that place, and the difference made
  six times brighter. Bottom: place 4 with the rule, and its difference.
- `sunstone-trees.jpg`: the row of far trees at place 1, enlarged: without, with, the first view. Without the rule two shadow
  sets of each tree are drawn over each other and its crown is too dark.
- `sunstone-low-sun.jpg`: place 1 under the second sun, laid out as the first two rows of the day sheet.

## St. Jasper's and Market Town

The run ended at its time limit: 9 of 12 frames on St. Jasper's, 3 of 12 on Market Town. Control 0 to 6 pixels everywhere.

- **Market Town by day:** 0, 3,902 and 4,186 pixels. The 3,902 are the edge of a tree's shadow on the cobbles
  (`market-town-day.jpg`: without, with, the first view, the difference). There 270 pixels differ from the first view's own
  picture with the rule, 2,501 without it.
- **St. Jasper's by day:** 47 to 197 pixels in each of six frames; not looked at one by one.
- **St. Jasper's, the sun lowered:** 60, 3,260 and 3,259 pixels. The larger ones are a strip of road and a spot by a door
  (`st-jaspers-strip.jpg`, enlarged: without left, with right). Letting the left-out shapes back in by halves named them:
  five, each a tree's shadow set for another part of the map (maple, oak, pine). No building or prop among them.

## A fault the pictures caught

The first version (2ae6ca98d) lost a crate's shadow near the second player: 23,522 pixels at place 1. A prop placed many times
draws its copies through a low-detail shape parked far under the map; only its source says it has copies, so the rule judged it
by its parked place. Cured in 3ccb683f1, with a test that failed first. Whether the first view's own rule loses such shadows on
main is the next part.

## LOD-SHADOW: the first view's own rule, on main

Main 04b5b43ac, Sunstone Crag, High, one player, looked at only; nothing is changed. The view stands 4 m beyond the distance where
such a prop goes to its lower level; the same frame as it is, with the parked shapes let in, and as it is again.

| Prop | Distance | Pixels that change | Control |
|---|---:|---:|---:|
| Red steel drum | 24 m | 352 | 1 |
| Pine crate | 24 m | 136 | 0 |
| Long pine crate | 38 m | 65 | 1 |

**So main loses these shadows, for one player too.** They are small in the picture (`lod-shadow-sunstone.jpg`: drum above, crate
below; today left, let in right). On this map 8 placed props in 3 kinds can have it. Letting them in cost 3 more shadow draws
in the frame. Market Town and St. Jasper's: to come.

## How much it saves

The same 30 s of walking on a made clock, High, two players, one build (3ccb683f1) with `?perfoff=seatcasters` and without. The
second view's shadow map, a frame's average:

| | Draws: rule off | on | Saved | Million triangles: off | on | Saved |
|---|---:|---:|---:|---:|---:|---:|
| Sunstone Crag | 1,185 | 444 | 63 % | 2.84 | 1.08 | 62 % |
| St. Jasper's | 1,157 | 300 | 74 % | 4.29 | 1.49 | 65 % |
| Market Town | 636 | 349 | 45 % | 1.62 | 1.24 | 23 % |

The first view's map is the same with it off and on. The earlier numbers from main (62, 72 and 39 % of the draws) were written
off as too high; they were close, and a little low, because the rule also leaves near moving things out of the far parts.

**What is left, and what could go next** (nothing built). Still scenery left out by how far off it is, its reach taken from its
top down to the lowest ground, without the 16 m limit:

| With the rule on | Still scenery, draws | Would go: reach all round | Or along the light only | Scenery left then, million triangles |
|---|---:|---:|---:|---:|
| Sunstone Crag | 427 | 45 | 146 | 0.60 |
| St. Jasper's | 255 | 90 | 100 | 0.84 |
| Market Town | 189 | 55 | 64 | 0.19 |

So it needs no memory and takes 11 to 35 % of the remaining scenery's draws even the careful way, but it doesn't replace kept
shadows for the second view: on Sunstone Crag and St. Jasper's more than half of the triangles would still be scenery. On
Market Town they wouldn't gain much: four fifths of its triangles are not scenery the cache keeps.

The script also counts 420 to 646 draws a frame it can't give to either shadow map, the same off and on. Left out here.

## To repeat

From a worktree with a build of the branch, `CHROMIUM=<path>`:

    node seat-look.mjs <map> <site dir> <pictures prefix>
    SITE=<site dir> node seat-shadows.mjs <map> high <off|on> 2
    node lodshadow.mjs <map> <site dir> <pictures prefix>

### LOD-SHADOW on Market Town and St. Jasper's (18:09 UTC)

High, one player, software, `lodshadow2.mjs`: only props the sun reaches, from a place with a clear line to their top. (A first
try, `lodshadow.mjs`, had no prop in sight in any of its eight pictures and counts for nothing.)

| | such props | no sun on them | looked at | pixels lost (control) | more shadow draws with the cure, at most |
|---|---:|---:|---|---|---:|
| Market Town | 5 | 3 | a drum, 23 m, its foot hidden by a wall | 0 (0): shows nothing either way | 9 |
| St. Jasper's | 16 | 14 | notice board 45 m; bin 23 m | 5 (0); 0 (0) | 6 |

The smallest cure is one condition in `castsIn` (`atmosphere.ts`): the first map keeps a lower level of an instanced prop as the
second player's maps do. The draws are for every such shape in every part, without a test of its place, so they don't grow with
the number of copies.

## Still scenery too high above a far part (SEAT-DEPTH), finished (17:54 UTC)

`wip/fix-seat-depth` 812e8f4b4: a still caster is left out of a part of the second player's shadow when its shadow comes
down on the lowest ground before it reaches that part. High, two players, typical frame of the walk, software. Off is
`?perfoff=seatdepth`.

| | second player's shadow draws | triangles | gone |
|---|---:|---:|---|
| Sunstone Crag | 446 → 401 | 1.08 → 0.97 M | 45, exactly the group meant |
| Market Town | 349 → 294 | 1.24 → 1.19 M | 55, exactly the group meant |

Every other group has the same number of draws with and without. Pictures of one and the same frame with, without and
with again: Sunstone Crag 12 frames, Market Town 3 under a low sun (one down the long street, where the roofs' shade
reaches far: `depth-street.jpg`). With and without never differ more than the same picture taken twice (at most 12
pixels of 518,400 in the street, the same 12 in the control). `depth-look2.mjs`.

## The trees outside a map, for the second player (SCENERY-SECOND-EYE)

Found while asking why the two views had different shade on the road at St. Jasper's. The trees outside a map
(`EnvScatter`) took their level of detail from the first player's camera alone. With the first player far away, a second
player by the trees got the far stand-ins, and those cast no shadow. `wip/fix-scenery-second-eye` takes the nearest
player, as the map's own trees do. Off is `?perfoff=scatterseats`. High, two players, whole frame (both views and all
shadows), software; the low sun is turned by hand, not a real dusk:

| player 1 / player 2 | sun | draws, main → cure | triangles, main → cure | pixels changed in player 2's view (of 518,400) |
|---|---|---:|---:|---:|
| far / at the road's edge | noon | 1,149 → 1,234 | 4.26 → 4.47 M | 0 |
| far / at the road's edge | low | 1,277 → 1,387 | 4.74 → 5.00 M | 85,013 |
| both in the middle | noon | 666 → 666 | 3.02 → 3.02 M | 0 |
| at the edge / far | noon | 1,254 → 1,254 | 4.44 → 4.44 M | 0 |
| at the edge / far | low | 1,416 → 1,416 | 5.16 → 5.16 M | 0 |

So it costs 85 to 110 draws (7 to 9 %) when only the second player is by the trees, still no more than when only the
first is. Under the low sun, what player 2 sees at the road differs from what player 1 sees there in 103,614 pixels on main and in
20,352 with the cure; at noon it is 18,835 either way (not looked into).
`scenery-road.jpg`, `scenery-road.mjs`. The control (the same frame drawn again) is 0 everywhere.

**Player 2 walks 120 m along the edge, 1 m a frame, player 1 far away** (18:31 UTC; a small window, 320 × 360, software). The
trees' levels change all along the way (at most 3 of 890 at full detail and 65 to 71 at the next at a time; on main none nearer than the third).
**No program is built, with or without the cure.** Picking the levels takes 34 ms over the whole walk, at most 5.7 ms in one
frame and more than 1 ms in 7 of 121 frames; without the cure 0.1 ms, since nothing changes. Whole frames on this machine:
median 48 ms with, 44 without; the longest 240 and 260. These times are this machine's, not a player's. (A first try had a
fault in the script, every tree at full detail, and counts for nothing.)

## A square of grass on St. Jasper's road (seen in the pictures above; 20:09 UTC)

`slab.jpg` (left two players, right one; main f97425a37, High, software), `slab.mjs`: looking west from `spawn_2910`, eye at 182.41, -0.61,
-15.73, pitch -0.05, a flat dark green square lies on the road at the lower left. It is there with one player and with two, on main
a749d4fb7 and on f97425a37 alike, so neither split screen nor the last two drawing rounds make or cure it. Hiding the merged level mesh
`map_merged_512_1:-1` takes it away and shows the road's grey. By its edges it is one cell of the ground, x 180 to 182.5, z -17.5 to -20. The lead stood there
with one player on a local build and saw none.

**Closed (22:05 UTC): nobody who plays sees it.** `slab-rise.mjs`, main f97425a37, one player. With the game's own camera the road is
whole standing (eye at -0.785) and at 27 heights up through the range of a jump (to +0.139; one of them -0.601). With the eye held
by the script it is whole at -0.785, -0.7, -0.65, -0.55, -0.45 and -0.3 and shows the square at -0.609 alone, which is the height every picture
above was taken from. Bots, seed and the made clock make no difference. It isn't ground above the road either: at that spot the road
lies 15 cm over the ground (-2.14 against -2.29). Why that one height does it isn't known; an oddity of the software renderer is likely, not shown.

## Both seat orders, each switch alone and together (01:05 UTC, 24 December; asked by GPT)

`seat-orders.mjs`, cce8d1741, High, two players far apart (A and B, then changed over), one frozen frame a case; noon and a low sun turned by hand;
software. Whole frame, draws. The distance rule (`seatdepth`) works inside the seat rule (`seatcasters`), so it can't be on alone.

| | all off | seat rule | + distance | trees alone | all on |
|---|---:|---:|---:|---:|---:|
| St. Jasper's, noon, A then B | 2,344 | 1,264 | 1,247 | 2,344 | 1,247 |
| noon, B then A | 2,129 | 1,167 | 1,141 | 2,284 | 1,226 |
| low sun, A then B | 2,341 | 1,401 | 1,401 | 2,341 | 1,401 |
| low sun, B then A | 2,134 | 1,269 | 1,269 | 2,311 | 1,379 |
| Sunstone Crag, noon, A then B | 2,047 | 1,188 | 1,168 | 2,091 | 1,191 |
| noon, B then A | 2,063 | 1,201 | 1,173 | 2,063 | 1,173 |
| low sun, A then B | 2,048 | 1,277 | 1,277 | 2,092 | 1,303 |
| low sun, B then A | 2,066 | 1,297 | 1,297 | 2,066 | 1,297 |
| Market Town, noon, A then B | 1,379 | 1,026 | 1,007 | 1,426 | 1,057 |
| noon, B then A | 1,325 | 981 | 961 | 1,391 | 1,021 |

(Sunstone's low sun from a second run: in the first the draws of the same state differed between two looks. Market Town's low sun was cut off by the time
limit and not made.) The same state drawn again: 0 pixels changed, everywhere.

**What changes in the picture** (pixels by more than 8 levels, of 518,400 a view). Player 1's view: nothing by the seat rule or the distance rule; up
to 93 by the trees. Player 2's view:
- **Distance rule: 0 in all ten cases.**
- **Trees:** 0 where player 2 isn't by them; 84,000 on St. Jasper's road under the low sun, 12,950 on Market Town at noon, about 600 on Sunstone Crag.
- **Seat rule: 0 to 290 at noon, 12 to 1,976 under the low sun. So it isn't without a trace, as the pages above say of their frames.** Looked at
  (`orders.jpg`, `seat-orders2.mjs`): edges of tree shadows, and a few places a shade lighter. The largest place on each map, traced by putting left-out casters
  back: a tree's ready-made shadow shape. Each kind of tree has two, full detail for the near parts and a light one for the far part (`envShadowSets`). Without the rule
  both were drawn into every part of player 2's shadow, one over the other; with it each goes only where it belongs, as in player 1's.
- **It brings player 2 to what player 1 sees.** Sunstone Crag, low sun, the same spot seen by each: of the 621 pixels the rule changes at B, 524 differed
  from player 1's picture without it and 24 with it; of the 330 at A, 304 and 90. Not every changed pixel was traced.
