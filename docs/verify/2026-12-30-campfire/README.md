# The camp fire's flame, orange again

30 December 2026. Branch `wip/campfire-flame`. BLAST-DARK, the camp fire.

![Today, the swap, the branch](fires.jpg)

*A test yard. "Today" and "the swap" of a row are always from one page load; the branch's column is the page built from the branch at 3253dfb2a7, in loads of its own (the flames flicker, so their shapes differ a little). The graphics level was read back from the game before each run. Software renderer, 1280 by 720.*

**Second round: the bright heart.** The first colours (`#ff801a`, `#d93d08`, brightness 2.4) were orange but dull all over. Now `#ff4006`, `#4d1401`, brightness 12: the light's roll-off turns that into a golden yellow heart, the brightest part, orange round it and darker orange tips, on High and Medium, noon and night. Still two colours and one brightness, no more code.

**The flare** (`fire.flare`, the pack's `vfx_basic_fire_01`) had the pack's same colours, cream with a salmon top. Same cure, same commit. Left today, right the branch, noon and night on High:

![The flare in front of the camp fires](flare.jpg)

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

These costs are the first round's; the second changed only the three numbers. The branch's flame is today's with other numbers in it, so its differences from today (13 dearer, 8 cheaper, 5 dearer) are the measure's own spread. The swap is cheaper to fill: it covers less than half the picture. A real graphics card was not measured.

**Flicker**, Reduce flashing on, High, one player, from 1.6 m (the wreck from about 4 m), 3 s at 30 frames a second, noon and night, worst of six views. Today and the branch measured again in this round; the swap's column is the first round's:

| | Today | The swap | The branch |
| --- | --- | --- | --- |
| Flashes in a second (limit 3) | 0 | 0 | 0 |
| Changes a second in the worst 10° field (reported, no limit) | 4 | 1 | 3 |
| Most of the screen saturated red (a flash if a quarter turns so within 0.25 s) | 2.6 % (first round 3.7 %) | 4.9 % | 10.2 % (first colours 8.6 %) |

**Two players**, High, night, Reduce flashing on, each 1.7 m from a fire (the wreck 4 to 5 m), the whole screen measured, three pairs of fires, 3 s each: 0 flashes and 0 red flashes, today and the branch. Saturated red at most 6.5 % of the screen with the branch, 2.5 % today; 1 change a second in the worst 10° field for both.
**The flare** burned 1.4 m in front of one of the two players in two of the pairs: it adds no flash, today or with the branch.

A redder orange reached 23 % in the first round and was dropped; a unit test holds the heart, the body and the tips to these colours as drawn.
No moment was added to the flicker flows: it is no new kind of light.

**Also seen, not changed:** on Low the burn barrel and the "burning" wreck show no fire at all; their models have no flame of their own.
