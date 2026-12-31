# Window glass, whole and cracked, noon and night, High and Low (31 December 2026)

Main 573d828936, looked at in software (no graphics card here). Night is a copy of the map with the night sky. Nothing is changed.

![Sheet](sheet.jpg)

What is left of the view's contrast through a pane cracked all over, against no pane at all:

| | High | Low |
|---|---:|---:|
| Spillway from outside, noon | 8 % | 46 % |
| Spillway from outside, night | 20 % | 48 % |
| Whiteout from inside, noon | 17 % | 37 % |
| Whiteout from inside, night | 33 % | 42 % |

How bright the pane is on the screen at night (0 to 255), and the wall round it:

| | High, whole | High, cracked | wall | Low, whole | Low, cracked | wall |
|---|---:|---:|---:|---:|---:|---:|
| St. Jasper's dorm | 36 | 111 | 55 | 48 | 113 | 68 |
| Spillway from inside | 66 | 206 | 40 | 76 | 144 | 55 |
| Whiteout from inside | 68 | 188 | 60 | 81 | 147 | 81 |

Ordinary panes shatter at the first shot; only bulletproof ones crack. At St. Jasper's the pane itself adds 5 (High) and 14 (Low) of its brightness.

## For whoever mends the cracked pane: a draft and its measurements

[The draft](cracked-draft.patch.txt) applies to main dd81eb67e6. Its 8 tests pass; nobody has looked at it in the game. What is left of the contrast at
"white" values tried in the running page (the factor on the pane's colour, cracked all over; today 1.5 on both), cover unchanged at a third:

| from outside | High 1.5 | 0.67 | 0.55 | 0.5 | Low 1.5 | Low 0.6 |
|---|---:|---:|---:|---:|---:|---:|
| Spillway, noon | 0.08 | 0.29 | 0.36 | | 0.46 | |
| Whiteout, noon | 0.09 | | | 0.49 | 0.42 | |
| Spillway, night | 0.20 | 0.41 | | 0.47 | 0.47 | 0.43 |
| Whiteout, night | 0.16 | | | 0.54 | 0.44 | 0.43 |

On Low the white hardly changes how much one sees, only how bright the pane is: at night 144 of 255 at 1.5, 80 at 0.6. On High the glow round the frame
is the rim, solid once cracked: it goes with the white. Medium mixes the pane as Low does. The draft: High 0.55 at any hour; Low and Medium 1.5 by day, 0.6 in dim light.
