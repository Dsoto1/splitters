# The central brick walk (step 117)

The owner's wish of 28 December 2026: class stones along the walk and on the lawns, each its own, with benches, mulch and trees. Placed with MapMaker's steps on `wip/stj-walk-20261228` ([the list](../../map-briefs/st_johns/steps-117-brick-walk.json)). The plan that went before it is in this file's history (70dbda469).

- **Eight beds in pairs along the walk**, from the avenue to the cairn: a low mulched bed 6.4 × 2.2 m with a pale stone edge, two stone benches, a class stone between them, four low bushes behind.
- **Two more on the lawns**, before the chapel (1958) and on the south lawn (1962), where the plain star stones stood.
- **Six new trees**, maples and oaks, in the gaps between the beds and at the west end. No tree went.

![the walk on High, before and now](walk-high.jpg)

(Before, after step 116, on the left; now, with step 118, on the right. From the top: from the gate, from the cairn, the middle to the west and to the east, from the avenue, from the chapel side, from above west and east. The same on Low: [walk-low.jpg](walk-low.jpg).)

![two beds from near, the two on the lawns: High and Low](near.jpg)

## The ten stones

![ten stones at 3 m, High](stones-high.jpg)
![the same on Low](stones-low.jpg)
![at 11 and 25 m, High](stones-far-high.jpg)

- Years and first names are those of the honor roll (step 102); the other 50 names are made up and stand nowhere else on the map.
- **At least 6 cm of plain stone lies round every inscription** (measured, 6.0 to 9.0 cm), and nothing is written across a crack or an edge.
- **Read from 3 m, sharp on High and Low.** From about 6 m the thin strokes of the names break up and change a little with every step, as thin lines do; the years stay readable to 11 m. From 9 m a stone draws simpler letters, from 45 m plain bars.
- **The letters are shapes, not a picture,** as on the honor roll. A painted text would need a picture of its own for each of the ten stones and a second material on the piece, so a second draw; as shapes a stone with its letters stays one draw and sharp from near. The price: a stone has up to about 1,100 triangles near, 130 from 9 m and 106 from 45 m, and a bed's file is 95 to 122 kB.

## What one can hide behind

| | Height over the lawn |
|---|---|
| Edge of the bed | 0.1 m |
| Benches | 0.45 to 0.5 m |
| Bushes | about 0.5 m, no cover against shots |
| The stone: plinth 1.3 m wide, body 1.1 m, top 0.7 m | up to 1.2 m |

Whoever crouches behind a bed shows above 0.45 m from the far side, but for behind the stone. So each bed gives one player cover from one side, and none from the walk's ends.

## Where they stand

| Class | x, z | Side |
|---|---|---|
| 1921 | -22.1, 2.3 | north |
| 1926 | -26.8, -10.0 | south |
| 1931 | -6.6, 2.6 | north |
| 1935 | -6.3, -9.5 | south |
| 1940 | 10.9, 2.6 | north |
| 1944 | 10.0, -9.1 | south |
| 1949 | 27.2, 2.6 | north |
| 1953 | 24.9, -9.3 | south |
| 1958 | -13.9, 31.4 | lawn before the chapel, facing the paths |
| 1962 | -33.5, -31.1 | south lawn, facing the brick path |

- All crossings are as wide as before, and the pickup at (15.6, -10.3) keeps more than 2 m free.
- The beds north of the walk lie between two paths of different height, so the lawn rises up to 9 cm across them. Each bed has a level of its own, so that no grass stands over its mulch (`scripts/lawn-under.mts`).

## Different from the plan

1. **The two lawn stones have beds and benches too.** Single stones would have needed one more kind of prop, and the map has all 120. `kit.monument.class_stone` stays in MapMaker for other maps.
2. **No crowded trees went** (lane A's lead); the map has 2.8 % more leaves.

## Checked

| | Before (after step 116) | Now | Limit |
|---|---|---|---|
| Props | 1,492 | 1,500 | 1,500 |
| Kinds of prop | 120 | 120 | 120 |
| Plants | 1,285 | 1,327 | 4,000 |
| Map check, notes | 2 | the same 2 | |
| Starts free, three body sizes | 41 of 41 | 41 of 41 | |
| Places one can get into and not out of | 0 | 0 | |
| Bots' ways from every start and flag | 2,093 | 2,093 | |

**Draws from six places on the walk** (one look each, before is step 116):

| | High, draws | High, triangles | Low, draws | Low, triangles |
|---|---|---|---|---|
| From the road into the gate | 395 → 395 | 2.04 → 2.04 million | 253 → 253 | 1.44 → 1.44 million |
| Inside the gate | 385 → 385 | 1.88 → 1.89 | 226 → 226 | 1.39 → 1.39 |
| The middle, looking west | 306 → 319 | 1.57 → 1.60 | 194 → 199 | 1.13 → 1.16 |
| The middle, looking east | 394 → 403 | 2.14 → 2.16 | 232 → 234 | 1.25 → 1.29 |
| From the avenue | 435 → 440 | 2.21 → 2.22 | 238 → 241 | 1.43 → 1.44 |
| From the chapel side | 389 → 393 | 2.32 → 2.32 | 229 → 233 | 1.46 → 1.50 |

**Draws from the 41 starts, twelve ways round each, the whole list** (before step 104 against after step 117; High counted twice, Low once):

| | Draws, mean | Dearest view | Dearest start | Triangles, mean |
|---|---|---|---|---|
| High | 356 → 358 (+0.6 %) | 667 → 650 | 439 → 442 | 1.61 → 1.64 million (+1.8 %) |
| Low | 182 → 185 (+1.4 %) | 340 → 337 | 198 → 201 | 0.93 → 0.93 million (+0.7 %) |

Step 118 came after the count; it takes one block away.

## On the joined state (main 1df666afe and the polished metals merged in, steps to 120)

Props 1,500 of 1,500, kinds 120 of 120, solid blocks 2,985 of 3,000, lights 227 of 256, plants 1,327, paths 64 of 64. 41 of 41 starts free, no trap, all 2,093 bots' ways there.

**Draws from the 41 starts on High**, eight ways each, the middle of five looks, counted twice:

| | Mean | Dearest view |
|---|---|---|
| Main | 195 and 193 | 385 and 367 |
| This branch | 193 and 195 | 365 and 402 |

The two states differ no more than two counts of the same state. (The table above counts twelve ways with another client, so its numbers don't compare with these.)

**Bots at the wheel, by the gate.** Since the visitor road (step 105) the avenue's road runs on through the gate. A bot on its way west follows it north in between the parking rows and stands at the wall. Eight drives of the troop buggy (`scripts/drives-gate.mts`), 600 ticks each:

| | Ticks stood still, all eight |
|---|---:|
| Main | 0 |
| This branch | 629 |
| With the avenue one-way southbound (step 120b) | 0 |

Step 120b is placed. On the whole avenue a bot going north no longer follows the road's line, but its own route. Eight drives north (`scripts/drives-north.mts`), 45 s each:

| | Arrived | Ticks stood still |
|---|---:|---:|
| Main | 6 of 8 | 4,140 |
| This branch before the step | 7 of 8 | 2,346 |
| With the step | 8 of 8 | 0 |

## Not tried

A match, a phone.

## 29 December: with the new oak bark and today's main

Noon, High at the left, Low at the right: along the walk to the west, one trunk close by, from above.

![Along the walk](bark-along-the-walk.jpg)
![A trunk close by](bark-close.jpg)
![From above](bark-from-above.jpg)
