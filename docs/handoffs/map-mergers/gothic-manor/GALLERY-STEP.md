# Gothic manor: a light for the gallery's dark spot, for the next file

31 December 2026. A step for the manor's **next** file, on top of step 9 (5c9a71bf6). Nothing is changed in the file being played, in `steps.json` or in `gothic-manor.json`. All pictures and numbers come from the software renderer; the preset was read back each time.

![Left as it is, right with the step. Upper four High, lower four Low](gallery-step.jpg)

**`step-gallery.json`, four steps of MapMaker's:**

- One wall sconce with its light on the north gallery at (−4.05, 11.55), between the bookcase and the pillar. The same sconce, brightness (1.4), reach (6.5 m) and colour as the gallery's others.
- Two balustrade posts at the gallery's two west corners, where two half posts stood apart with a gap between them. They are walnut like the rail, at scale 1.1.

## A dark soldier, before and after

Lab distance to what is right behind them, more is easier to see. Mean of four shots.

| Place | High, step 9 | High, with the step | Low, step 9 | Low, with the step |
|---|---|---|---|---|
| **Gallery left, 17 m, the dark spot** | 6.7 | **8.7** | 7.4 | **8.4** |
| Gallery right, 17 m | 16.5 | 16.5 | 20.2 | 20.2 |
| Library before the bookcases, first soldier, 14 m | 12.7 | 12.6 | 14.4 | 14.7 |
| the same, second soldier, 18 m | 10.2 | 10.2 | 12.3 | 12.3 |

The dark spot gains 30 % on High and 14 % on Low; the other three stay as they were (single shots differ by up to 1.0). **It is still the weakest of the four.**

| Draws | High, step 9 | High, with the step | Low, step 9 | Low, with the step |
|---|---|---|---|---|
| Library | 110 | 109 to 112 | 47 | 47 |
| Across the gallery | 127 | 127 | 62 | 62 |

Lights on the map: 56, now 57.

**A second sconce or a brighter one isn't worth it.** Tried on step 6 only: one sconce 6.6 → 8.9 on High and 6.8 → 7.8 on Low; a second one beside it 8.8 and 8.2; one at brightness 2 9.2 and 8.2.

## Looked at

- The mood stays candlelight: a warm pool on the floor, and red paper lit round the sconce like at the others.
- The corners are closed, from the gallery and from the library below, High and Low.
- **Flaws:** the post is stouter and 21 cm higher than the rail, so it reads as a newel, not as part of the rail. In the first tries the posts were the dark kind and stood out black against the walnut; changed. The contrast was measured with those dark posts; they aren't near any of the four soldiers.

## Put it in

Needs `balustrade-lengths.patch` in the game for the posts; the sconce works without it. Then, as in the README's "Make the map again", with one more setting: `MORE=step-gallery.json`. Done here on main 573d82893 with that patch: 1,896 of 1,896 steps, the map opens, and it differs from step 9 by just these four things.

Not tried: playing it, the flicker check, bots on the gallery with the posts in place.
