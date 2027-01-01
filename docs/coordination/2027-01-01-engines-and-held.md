# Our locomotive on the maps, and cover for the ten held kinds (1 January 2027)

## The four locomotives

| map | piece | was | is | place, facing |
|---|---|---|---|---|
| Rail Stockyard | `prop_179`, solid | `prop.locomotive` | `kit.train.locomotive#2` (black) | as it was, turned half round |
| Undergate Transit | `prop_750`, solid | `prop.locomotive` | `kit.train.locomotive#2` (black) | as it was, turned half round |
| Dustwater | `train_loco`, on the mover `train` | `prop.locomotive_red` | `kit.train.locomotive` (red) | as it was, turned half round |
| Coverage Test | `prop_ziczi5hifs` | `prop.locomotive_red` | `kit.train.locomotive` (red) | as it was, turned half round |

Made with MapMaker's own **Replace all**, which `tools/maps/apply-steps.ts` now runs as the step `replace` (lists: `docs/map-briefs/engines/`). Ids, places,
names and "solid" are kept, and so are the steel blocks in Dustwater's train. Our engine was in v0.13.0. The half turn: the old engines' chimney is at +z, ours at −z.

The engine's cab reaches 24 cm further forward, which closes the gap between it and the steam dome. Turned as it stands on the maps:

| | shots that fly past | worst side | outline that shots strike | a submachine gun goes through | a rifle | a precision rifle |
|---|---|---|---|---|---|---|
| dark engine | 10.4 → 9.8 % | 14.6 → 13.4 % | 20.2 → 19.3 m² | 0.14 → 0.08 | 0.47 → 0.43 | 1.51 → 1.01 |
| red engine | 10.0 → 9.6 % | 13.5 → 12.8 % | 20.1 → 19.2 m² | 0.14 → 0.07 | 0.40 → 0.42 | 1.35 → 1.01 |

(First two columns: before and after the change to the cab. The others: the old engine, then ours, the mean over 16 sides, m².) The material is metal where it was concrete, so sound,
sparks and marks are metal's. Rounds go through about as little of our engine as of the old one, a precision rifle's through a third less.
On Dustwater and the Coverage Test the engine isn't solid, as before: rounds on Dustwater meet the train's own blocks, which are unchanged.

### Bots before and after

Every way between starts, goals and pickups, and between places within 9 m of the engine, on the map before and after (`findPath`), then matches of the bots (team deathmatch, 3 seeds of 3 minutes).

| map | ways between starts, goals, pickups | lost | longer, worst | mean | near the engine: ways lost, mean | looks near it: opened, shut | no route found | stuck recoveries | within 7 m of the engine | kills |
|---|---|---|---|---|---|---|---|---|---|---|
| Rail Stockyard | 2,756 | 0 | 7, 9.9 m | 59.06 → 59.08 m | 0, 12.65 → 12.75 m | 1.4 %, 0.8 % | 0 → 0 | 104 → 110 | 2 → 2 | 152 → 154 |
| Undergate Transit | 6,320 | 0 | 1, 5.5 m | 98.38 → 98.38 m | 0, 9.46 → 9.47 m | 4.5 %, 0.9 % | 1 → 0 | 99 → 89 | 0 → 0 | 138 → 130 |
| Dustwater | 2,352 | 0 | 0 | same | same | none | the same match, tick for tick | | 0 → 0 | 228 |
| Coverage Test | 1,056 | 0 | 0 | same | same | none | the same match, tick for tick | | 0 → 0 | 421 |

The navigation audit finds the same on all four: no trap, no error.

Dustwater's train over a whole run, out and back (120 m each way, 16 s a leg at most): the engine keeps its 1.5 m from the boiler block at every tick, never turns, and moves as far in a tick as the old one.

![The four places, old and ours, High and Low](2027-01-01-engines-and-held/places.jpg)

(From 1.65 m. The hand or glove at the lower edge belongs to the picture's own camera, not to the map.)

### Open: which way Dustwater's engine faces

The train's steel blocks (`train_boiler`, `train_cab`) are drawn, and they stand out of the engine as black boxes, before and after. The reason: the old engine stood the wrong way round on
its blocks, its boiler against the coach, and the half turn keeps that. Without the half turn our engine faces the way the train first goes, its cab in the cab's block and its boiler in the
boiler's (right, below): better, but the blocks still show a little, being wider than our cab (2.9 m for 2.84) and boiler (2 m for 1.7). Play is the same either way. The step is ready and **not
applied**: `docs/map-briefs/engines/steps-dustwater-forward.json`. The Coverage Test's copy of the train is the same case.

![Dustwater: as it is on this branch, and facing forward](2027-01-01-engines-and-held/dustwater-forward.jpg)

Undergate Transit's engine stands in the dark, where black is hard to make out; the same engine in green (`#1`) is nearer to what stood there.

## The ten held kinds

Limits: 10 % of the shots in all, 25 % from the worst side. All ten are within them now; none had to be left out. Six were mended here; the banners, the fire basket and the planks
were mended with the last old pieces (`2027-01-01-last-old-pieces.md`). All numbers are `compare-pieces.mts`'s on this branch with main in it.

| old piece | placed | ours | shots past | worst side | rifle stopped on, old → ours before → now | what changed |
|---|---|---|---|---|---|---|
| Stone Bench | 26 | `kit.hall.bench_backed` | 17.0 → 7.8 % | 32.2 → 15.0 % | 0.42 → 0.49 → 0.49 | three boards in the back, a rail under the seat, a stone cheek that holds the back, an arch between the feet |
| Broken Column | 26 | `kit.hall.column_short#2` | 13.2 → 7.6 % | 16.4 → 11.4 % | 0.49 → 0.42 → 0.51 | a stouter shaft, fuller mouldings |
| Round Gravestone | 22 | `kit.hall.headstone_round` | 8.2 → 6.4 % | 25.6 → 19.0 % | 0.27 → 0.30 → 0.31 | one box round the stone as before; a base 2 cm higher |
| Stag Statue | 15 | `kit.garden.statue_stag` | 13.2 → 9.8 % | 19.7 → 12.0 % | 0.87 → 0.87 → 0.91 | a deeper body, fuller thighs and fore legs |
| Gnarled Tree | 12 | `kit.hall.bare_tree#1` | 15.3 → 6.5 % | 18.8 → 8.8 % | 1.34 → 1.24 → 1.42 | a box round the fork too, a trunk 2 cm thicker there |
| Canister Rack | 3 | `kit.oddments.canister_rack` | 13.1 → 8.7 % | 18.5 → 12.0 % | 2.29 → 1.92 → 2.06 | bottles 64 cm wide in place of 54, fuller shoulders |
| Fire Basket | 16 | `kit.hall.fire_bowl` | 24.3 → 7.8 % | 34.6 → 10.9 % | 2.43 → 1.87 → 2.32 | see that page |
| Red Banner | 14 | `kit.hall.banner_hung` | 4.7 → 0.5 % | 45 → 7.2 % | 0.90 → 0.77 → 0.85 | see that page |
| Plank Stack | 6 | `kit.supply.loose_planks` | 21.1 → 5.4 % | 40.8 → 16.3 % | 0.68 → 0.46 → 0.72 | see that page |
| Green Banner | 3 | `kit.hall.banner_hung#2` | 5.0 → 0.6 % | 45 → 7.8 % | 0.84 → 0.77 → 0.86 | see that page |

Left over the smaller flags: the fire basket's and the planks' ground for people differs by 0.6 and 0.3 m² (bots' by 0.7 and 1.2), with openings of 0.08 and 0.03 m²; the stag takes 0.36 m² more of the bots' ground (its old boxes stood 5 cm further back on one side), the tree and the canister rack have
openings of 0.01 m² that weren't there, and a precision rifle goes through more of the tree's trunk (stopped on 0.55 → 0.25 m²; before this it was 0.09).

Tried on copies of five maps (86 pieces of the six kinds swapped; Capitol Mall, Hollowmere Manor, Jade Sanctum, Serene City, Gallows Yard): no way lost between starts, goals and
pickups, 3 of 35,250 longer (5.4 m at most), no look opened, no new trap. No alias and no swap is made here.

![The ten kinds, the old piece labelled](2027-01-01-engines-and-held/ten-held.jpg)
