# TREE-LIGHT as its own round: what was measured

27 Dec 2026. Branch `wip/tree-light` 7212c46bb (main ff095365e in it; measured on c8085c080, whose tree-light code is the same; the baselines on 7212c46bb). Old = `?perfoff=plantlight`.

![Before and after: low sun, night, snow, jungle, campus](round-sheet.jpg)

## People before and in plants
Contrast of the figure against what is right behind it, the wind held, Low, Medium and High.

| Where | People measured | Stand out more (over 10 %) | The same | Less |
|---|---|---|---|---|
| Low sun, snow, jungle, campus, and the first night views | 167 | 40 | 115 | 12 |
| Night, places with plants (Gallows Yard, Diamond Park) | 59 | 6 | 49 | 4 |

The 12 were looked at close up: none is noticeably harder to find. No plant pixel burns out.
Taste: autumn trees are clearly brighter at night on Gallows Yard (second row of the sheet).

## Frame times (software drawing; only the difference counts)
Median ms a frame, old and new in turn in one page. The switch is a light number, not another shader.

| Map | Level | Views | mid: old / new | near: old / new |
|---|---|---|---|---|
| norman_shores | low | 1 | 351 / 351 | 525 / 523 |
| verdant_ziggurat | low | 1 | 549 / 545 | 843 / 855 |
| st_johns | low | 1 | 935 / 943 | 370 / 372 |
| norman_shores | medium | 1 | 709 / 711 | 1091 / 1095 |
| verdant_ziggurat | medium | 1 | 1851 / 1852 | 2204 / 2193 |
| st_johns | medium | 1 | 1338 / 1338 | 726 / 721 |
| norman_shores | high | 1 | 1818 / 1813 | 2087 / 2072 |
| verdant_ziggurat | high | 1 | 1886 / 1880 | 2368 / 2381 |
| st_johns | high | 1 | 2658 / 2709, again 2581 / 2593 | 2080 / 2100 |
| st_johns | low | 4 | 1380 / 1376 | 1055 / 1045 |
| st_johns | medium | 4 | 1953 / 1966 | 1490 / 1500 |
| st_johns | high | 4 | 3500 / 3386 | 2882 / 2900 |

The campus on High, one view, is the only case that leans one way: 0.5 to 2 % slower in its three measurements
(pairs: 22 to 38 ms of some 2,600), inside the spread each time. Its four views do not show it.

## Flicker
Neither version flashes with Reduce flashing on. The regular flicker scenes hold no plants (read in the flows),
so a throwaway copy of the test got a hedge, bushes, trees and grass at night: a blast among them, and a machine gun fired into the hedge. Low.

| | Old | New |
|---|---|---|
| On: flashes a second over the screen, one, two and four views | 0 | 0 |
| On, one view, blast: changes a second in a 10° field, four runs | 1, 2, 3, 3 | 2, 2, 1, 2 |
| Off, one view, blast: flashes a second over the screen | 2 | 2 |
| Off, one view, blast: changes a second in a 10° field, four runs | 8, 11, 8, 9 | 13, 10, 8, 10 |
| Gun into the hedge, on and off | 0 | 0 |

`flashingSplit6` (Iron Compound, High, player 2 joins, leaves, joins again): both pass, 0 flashes, numbers nearly identical.
On this machine it needed more than its 120 s to load; only the copy's limit was raised. The regular flicker flows were not run here.

## Where it should be less
Nowhere, by these measurements: no map, level or time of day needs its own number. If the autumn trees at night are too bright
for the owner's taste, that would be one number for night skies (1.5 was drawn in the same views, for comparison).

## Tests and baselines
Merged tree: types clean, 255 tests in 27 neighbouring files pass. The flow `visual` passes on all five pictures as they are:

| Picture | Differs from the baseline: switch off / on | Allowed | |
|---|---|---|---|
| envlab | 0.6 % / 1.8 % | 10 % | the only one visibly changed: make it again |
| canyon | 0.8 % / 0.4 % | 10 % | a few far trees; the rest is a turning weapon |
| arena | 1.9 % / 1.8 % | 8 % | a tree through a doorway |
| mapmaker | 2.0 % / 2.2 % | 6 % | grass blades |
| menu | 2.4 % / 2.4 % | 8 % | the same to the pixel |
