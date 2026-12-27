# TREE-LIGHT as its own round: what was measured

Being filled in (27 Dec 2026). Branch `wip/tree-light` c8085c080. Old = `?perfoff=plantlight`.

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
| verdant_ziggurat | medium | 1 | 1851 / 1852 | to come |
| st_johns | medium | 1 | 1338 / 1338 | 726 / 721 |
| norman_shores | high | 1 | 1818 / 1813 | to come |
| verdant_ziggurat | high | 1 | 1886 / 1880 | to come |
| st_johns | high | 1 | 2658 / 2709 | to come |
| st_johns | low | 4 | 1380 / 1376 | 1055 / 1045 |
| st_johns | medium | 4 | 1953 / 1966 | 1490 / 1500 |
| st_johns | high | 4 | 3500 / 3386 | 2882 / 2900 |

## Still open
Flicker repeats, the missing near views, the campus on High again (old 2658, new 2709: about 2 %, inside the spread),
main merged in with tests and types, and the list of baselines (canyon and envlab show plants; arena and mapmaker to be tried).
