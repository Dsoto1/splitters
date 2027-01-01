# Our locomotive on the maps, and cover for the ten held kinds (1 January 2027)

## The four locomotives

| map | piece | was | is | place, facing |
|---|---|---|---|---|
| Rail Stockyard | `prop_179`, solid | `prop.locomotive` | `kit.train.locomotive#2` (black) | as it was, turned half round |
| Undergate Transit | `prop_750`, solid | `prop.locomotive` | `kit.train.locomotive#1` (green) | as it was, turned half round |
| Dustwater | `train_loco`, on the mover `train` | `prop.locomotive_red` | `kit.train.locomotive` (red) | as it was, faces forward (below) |
| Coverage Test | `prop_ziczi5hifs` | `prop.locomotive_red` | `kit.train.locomotive` (red) | as it was, faces forward (below) |

Made with MapMaker's own **Replace all**, which `tools/maps/apply-steps.ts` now runs as the step `replace` (lists: `docs/map-briefs/engines/`). Ids, places,
names and "solid" are kept; the steel blocks in Dustwater's train are fitted to the engine (below). Our engine was in v0.13.0. The half turn: the old engines' chimney is at +z, ours at −z.

The engine's cab reaches 24 cm further forward, which closes the gap between it and the steam dome. Turned as it stands on the maps:

| | shots that fly past | worst side | outline that shots strike | a submachine gun goes through | a rifle | a precision rifle |
|---|---|---|---|---|---|---|
| dark engine | 10.4 → 9.8 % | 14.6 → 13.4 % | 20.2 → 19.3 m² | 0.14 → 0.08 | 0.47 → 0.43 | 1.51 → 1.01 |
| red engine | 10.0 → 9.6 % | 13.5 → 12.8 % | 20.1 → 19.2 m² | 0.14 → 0.07 | 0.40 → 0.42 | 1.35 → 1.01 |

(First two columns: before and after the change to the cab. The others: the old engine, then ours, the mean over 16 sides, m².) The material is metal where it was concrete, so sound,
sparks and marks are metal's. Rounds go through about as little of our engine as of the old one, a precision rifle's through a third less.
On Dustwater and the Coverage Test the engine isn't solid, as before: rounds meet the train's own blocks.

### Bots before and after

Every way between starts, goals and pickups, and between places within 9 m of the engine, on the map before and after (`findPath`), then matches of the bots (team deathmatch, 3 seeds of 3 minutes).

| map | ways between starts, goals, pickups | lost | longer, worst | mean | near the engine: ways lost, mean | looks near it: opened, shut | no route found | stuck recoveries | within 7 m of the engine | kills |
|---|---|---|---|---|---|---|---|---|---|---|
| Rail Stockyard | 2,756 | 0 | 7, 9.9 m | 59.06 → 59.08 m | 0, 12.65 → 12.75 m | 1.4 %, 0.8 % | 0 → 0 | 104 → 110 | 2 → 2 | 152 → 154 |
| Undergate Transit | 6,320 | 0 | 1, 5.5 m | 98.38 → 98.38 m | 0, 9.46 → 9.47 m | 4.5 %, 0.9 % | 1 → 0 | 99 → 89 | 0 → 0 | 138 → 130 |
| Dustwater | 2,352 | 0 | 0 | same | same | none | the same match, tick for tick | | 0 → 0 | 228 |
| Coverage Test | 1,056 | 0 | 0 | same | same | none | the same match, tick for tick | | 0 → 0 | 421 |

(Dustwater and the Coverage Test were measured before their trains' blocks were fitted; the trains' moving blocks aren't ground for bots, so the ways stay the same. The matches weren't run again.)

The navigation audit finds the same on all four: no trap, no error.

![The four places, old and ours, High and Low](2027-01-01-engines-and-held/places.jpg)

(From 1.65 m, taken before the decisions below: Dustwater's and the Coverage Test's engine now face the other way, Undergate's is green. The hand or glove at the lower edge belongs to the picture's own camera, not to the map.)

### Dustwater's train: the engine faces forward, its blocks inside it

The train's steel blocks are what players stand on and what stops rounds, and they are drawn. They stood out of the engine as big black boxes, because the old engine stood the
wrong way round on them. By the lead's decision (1 January 2027) the engine faces the way the train first goes, and the blocks were given the engine's size and paint with MapMaker's own
edits (`docs/map-briefs/engines/steps-dustwater.json`, and `steps-coverage.json` for the Coverage Test's copy). Ids, material, behaviour and the mover are as they were.

| block | across, height, along: was → is | shade | where it is now |
|---|---|---|---|
| `train_boiler` | 2, 2, 3.6 → 1.2, 2.35, 5.32 m | iron | inside the boiler and the frame under it, from the smokebox into the cab |
| `train_cab` | 2.9, 3.1, 2.8 → 2.82, 3.1, 2.62 m | the cab's red | inside the walls and under the roof, back over the bunker |
| `train_coach_body` | 2.2, 2.2, 6.4 → 2.3, 2.75, 5.7 m | the coach's red | inside the walls, up to the roof, 0.4 m out on each end platform |

What a box can't hide: the boiler block's upper edges come 5 cm out of the round boiler and it fills the gap under it; the cab block closes the cab's open back, shows as a strip under the
footplate and as a red edge up to 11 cm high along both sides of the roof. Blocks wholly inside the engine would have cost 20 % and more of the shots, so these parts stay and wear the engine's paint.

Cover, blocks alone, 16 sides, level and 12 degrees down, rays 4 cm apart:

| | outline a rifle is stopped on | shots that struck and now pass | worst side | shots that passed and now strike |
|---|---|---|---|---|
| engine, Dustwater | 16.36 → 15.67 m² (−4.2 %) | 9.8 % | 11 % | 5.5 % |
| engine, Coverage Test | 16.36 → 15.71 m² (−4.0 %) | 9.8 % | 11 % | 5.6 % |
| coach | 13.06 → 14.86 m² (+13.7 %) | 6.8 % | 11 % | 21.2 % |

More than half of the engine's 9.8 % are shots through places where no engine is drawn (the black boxes' corners). The coach's gain is its upper windows and roof, which shots went through.

Standing on top, in a running match on Dustwater (the block's top, against the surface drawn there):

| | feet, was → is | drawn |
|---|---|---|
| boiler | 2.77 → 2.82 m | 3.00 m along the crown, less to the sides |
| cab | 3.87 → 3.87 m | 4.27 m in the middle of the arched roof, 3.76 m at the block's edge |
| coach | 3.12 → 3.67 m | 3.75 to 3.89 m on the roof, 4.45 m on the raised middle |

One flat box can't follow an arch, so feet sank 0.2 m into the boiler's crown, up to 0.4 m into the cab's roof and 0.8 m into the coach's raised middle. Three more blocks on the same mover, in the paint of the
block below each and inside what is drawn (`steps-dustwater-tops.json`; the Coverage Test's copy has no coach and gets two, `steps-coverage-tops.json`), mend most of that:

| block | across, height, along | feet, was → is | drawn |
|---|---|---|---|
| along the boiler's crown | 0.7, 0.25, 3.2 m | 2.82 → 2.92 m | 3.00 m |
| under the middle of the cab's roof, from 1 m behind its front | 1.2, 0.38, 1.46 m | 3.87 → 4.10 m | 4.12 to 4.27 m |
| under the raised middle of the coach's roof | 1.2, 0.91, 4.86 m | 3.67 → 4.33 m | 4.34 to 4.45 m |

In the cab roof's first 0.6 m feet are still at 3.87 m: the ledge is left so that the jump up from the boiler stays as it was (with the block to the front edge it failed more often).

Walked and jumped in a running match, forward held, a jump where it takes one. 17 lines across the train, with the train standing: from the boiler to the coach 13 lines get there before and after, standard and large body
(the other four step off the boiler's edge); from the coach to the boiler 17 before, 15 after (two lines, 0.9 m or more from the middle, slide off the boiler's very edge on landing). Nobody is stopped
anywhere; a walk takes 0.1 s longer at most. Single jumps, 150 tries each, that get there:

| jump | standard body | large body |
|---|---|---|
| boiler to cab, from standing against it | 105 → 146 | 132 → 150 |
| boiler to cab, running | 131 → 147 | 132 → 133 |
| cab to coach | 150 → 149 | 150 → 149 |
| coach to cab | 140 → 149 | 150 → 150 |

With the train under way at full speed a jump from the coach towards the cab falls short, before and after: the train runs on under the jump.

With these blocks a rifle is stopped on 16.01 m² of the engine (16.36 at first), 9.6 % of the shots that struck now pass; on the coach 17.01 m² (13.06), 6.8 %.

![Standing on each, from the side](2027-01-01-engines-and-held/standing.jpg)

Draw calls in one High frame on Dustwater go from 69, 94 and 69 (from the front left, the side and the front right) to 72, 97 and 72: one for each block. Nobody else was in
those frames.

Someone standing still on the boiler, the cab or the coach is carried the whole run on Dustwater, out 120 m and back, and never shifts more than 6 mm; on the
Coverage Test for 40 s over its 60 m, 3.3 cm at most on the cab (3.1 before).

![The train before and now, High and Low; the old piece labelled](2027-01-01-engines-and-held/train-fitted.jpg)

Undergate Transit's engine is the green one (`#1`): black was hard to make out in the dark there, and green is nearer to what stood there (`steps-undergate.json`).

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
