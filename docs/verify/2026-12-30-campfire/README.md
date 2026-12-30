# The camp fire's flame, orange again

30 December 2026. Branch `wip/campfire-flame`. BLAST-DARK, the camp fire.

![Today, the swap, the branch](fires.jpg)

*A test yard, one camera, "today" and "the swap" of a row always from one page load. The branch's column: on High, camp fires, barrel and wreck are the page built from the branch; the hearth and the two players are the branch's colours tried on today's page, in the same load; Medium the same in a load of its own. The graphics level was read back from the game before each run. Software renderer, 1280 by 720.*

**The cause.** `flame.campfire` plays the pack's bonfire: yellow and crimson at brightness 6. High rolls that off to cream and pink, and Medium shows it pink too. Low draws no pack flame.
The line serves camp fires, wood fires, burn barrels, the burning landing craft, and the hearth in the Gothic Manor draft (`kit.hall.wood_fire`; rebuilt here with the same fireplace, fire and light, as that draft needs pieces this branch lacks).

**Two mends compared**

1. **The swap** to the fire bowl's flame at 1.3, one data line. Orange, but the loose fire becomes a narrow stack of rings, thin in the wreck and the hearth.
2. **The branch: today's flame, other colours.** Same shape, size and motion. `content/vfx.json` can now give an effect `colors`; twelve or so lines in `godotVfx.ts`, one in `lastingFx.ts`. Every other effect draws as before.

**Cost of the flame**, High, night: the same frozen picture with and without it, 40 pairs, medians, software renderer. All five fires of the yard are switched together, seen or not.

| View | Today | The swap | The branch |
| --- | --- | --- | --- |
| Camp fires | 63 ms | 31 ms | 76 ms |
| Barrel and wood fire | 96 ms | 47 ms | 88 ms |
| Burning wreck | 90 ms | 29 ms | 95 ms |
| Draws, five fires | 10 | 15 | 10 |

The branch's flame is today's with other numbers in it, so its differences from today (13 dearer, 8 cheaper, 5 dearer) are the measure's own spread. The swap is cheaper to fill: it covers less than half the picture. A real graphics card was not measured.

**Flicker**, Reduce flashing on, High, from 1.6 m (the wreck from about 4 m), 3 s at 30 frames a second, noon and night:

| | Today | The swap | The branch |
| --- | --- | --- | --- |
| Flashes in a second (limit 3) | 0 | 0 | 0 |
| Changes a second in the worst 10° field (reported, no limit) | 4 | 1 | 2 |
| Most of the screen saturated red (a flash if a quarter turns so within 0.25 s) | 3.7 % | 4.9 % | 8.6 % |

A first, redder orange reached 23 % here and 27 % in a still, so it was dropped, and a unit test keeps the colour from going back.
No moment was added to the flicker flows: it is no new kind of light, and duller than today's.

**Also seen, not changed:** on Low the burn barrel and the "burning" wreck show no fire at all; their models have no flame of their own.
