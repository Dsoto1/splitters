# Cracked bulletproof glass: High leaves as much of the view as Low (31 December 2026)

Before is main dd81eb67e6. The finding: docs/verify/2026-12-31-glass-check on wip/fixes-20261226-editor2. Drawn in software (no graphics card here); night is a copy of the map with the night sky. The panes are those of that sheet as near as they could be found again.

![Sheet](sheet.jpg)

What is left of the view's contrast through the pane, in percent of no pane at all (before → now):

| View | Quality | whole | half cracked | cracked all over |
|---|---|---:|---:|---:|
| St. Jasper's dorm, noon | High | 82 | 38 → 56 | 27 → 41 |
| St. Jasper's dorm, noon | Medium | 74 | 51 → 51 | 34 → 34 |
| St. Jasper's dorm, noon | Low | 77 | 55 → 55 | 37 → 37 |
| St. Jasper's dorm, night | High | 93 | 64 → 68 | 43 → 48 |
| St. Jasper's dorm, night | Medium | 83 | 64 → 61 | 51 → 43 |
| St. Jasper's dorm, night | Low | 83 | 64 → 61 | 49 → 44 |
| Spillway from outside, noon | High | 79 | 27 → 51 | 9 → 32 |
| Spillway from outside, noon | Medium | 75 | 53 → 53 | 36 → 36 |
| Spillway from outside, noon | Low | 75 | 53 → 53 | 36 → 36 |
| Spillway from outside, night | High | 90 | 39 → 58 | 23 → 40 |
| Spillway from outside, night | Medium | 82 | 59 → 59 | 40 → 40 |
| Spillway from outside, night | Low | 82 | 59 → 59 | 40 → 40 |
| Whiteout from inside, noon | High | 84 | 38 → 57 | 17 → 41 |
| Whiteout from inside, noon | Medium | 78 | 56 → 56 | 39 → 39 |
| Whiteout from inside, noon | Low | 79 | 57 → 57 | 39 → 39 |
| Whiteout from inside, night | High | 92 | 54 → 66 | 33 → 49 |
| Whiteout from inside, night | Medium | 84 | 62 → 62 | 43 → 44 |
| Whiteout from inside, night | Low | 83 | 61 → 61 | 43 → 43 |

How bright the pane is at night (0 to 255, before → now), and the wall round it. Spillway's outer wall is unlit at night; what shines there is the lit room behind the pane.

| View | Quality | whole | half cracked | cracked all over | wall |
|---|---|---:|---:|---:|---:|
| St. Jasper's dorm | High | 32 | 58 → 39 | 99 → 38 | 62 |
| St. Jasper's dorm | Medium | 40 | 63 → 43 | 97 → 41 | 62 |
| St. Jasper's dorm | Low | 45 | 74 → 52 | 112 → 51 | 90 |
| Spillway from outside | High | 58 | 135 → 88 | 202 → 94 | 10 |
| Spillway from outside | Medium | 64 | 96 → 80 | 132 → 86 | 10 |
| Spillway from outside | Low | 65 | 97 → 82 | 134 → 90 | 10 |
| Whiteout from inside | High | 71 | 128 → 90 | 188 → 92 | 49 |
| Whiteout from inside | Medium | 72 | 102 → 84 | 136 → 86 | 49 |
| Whiteout from inside | Low | 82 | 110 → 94 | 143 → 98 | 57 |

- By day Low and Medium are as they were; whole panes are as they were everywhere.
- High's cover all over cracked is a fifth by day and near a third at night (a third before, at one and a half times white).
- The light it follows is the sky's and the sun's, in steps of 2 %, so dusk moves it without a jump.
- St. Jasper's panes are ordinary ones that shatter; the pane shown was made bulletproof for the picture.
- At night a cracked pane is darker than the wall in the dorm, but still lighter than it at Whiteout (86 to 98 against 49 to 57). The whole pane is too (72 to 82), as there is snow behind it; cracking adds 14 to 20.

## Glass blocks a mover carries

![A still pane and one a mover carries](carried.jpg)

Training Range, with a second bulletproof pane on a mover beside its own (no map has one yet). It had a rule of its own: half cracked it was all but solid white, at night too. Now it takes the same look from the same place (`glassBox`), as does every glass block drawn in MapMaker.
