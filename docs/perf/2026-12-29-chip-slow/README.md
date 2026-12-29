# CHIP-SLOW-PLACES: does the view explain the slow seconds? (18:14 UTC 12-29, perf session)

Not by how much of the screen is painted. Counted in the software browser, where pixels can be counted exactly though times mean nothing: main ca3576203 with `wip/gun-addresses`, High, 1200 by 675, nobody else in the match, no effects.

**How often the whole screen is painted** in the main picture (each pixel drawn that passed the depth test, over the screen's pixels), eight directions at each place:

| place | mean | least to most | mostly |
| --- | --- | --- | --- |
| slow: (44, -55) | 4.5 | 3.9 to 5.2 | walls and floors 1.8, props 1.0, sky 0.9, glass 0.5 |
| slow: (38, -72) | 3.3 | 2.9 to 3.8 | walls and floors 1.3, sky 0.9, props 0.8 |
| slow: (18, -65) | 2.9 | 2.7 to 3.3 | sky 0.9, walls and floors 0.9, leaves 0.4 |
| slow: (-84, -13) | 2.5 | 2.2 to 2.8 | sky 1.1, walls and floors 0.5, leaves 0.4 |
| ordinary: (40, 40) | 3.3 | 2.8 to 3.7 | walls and floors 1.6, sky 0.9, props 0.4 |
| ordinary: (1, 24) | 2.6 | 2.4 to 2.6 | sky 1.1, walls and floors 0.7 |
| ordinary: (-19, 14) | 2.6 | 2.4 to 2.7 | sky 1.1, walls and floors 0.6, leaves 0.4 |

- Only (44, -55) stands out. (-84, -13) is slow with the least painted of all.
- What is more there is solid (walls, props). The owner's kind of chip sorts out hidden solid surfaces before painting them, so those layers should cost it less than the count says. Leaves are at most 0.8, grass under 0.1, water nothing.
- Left out: smoke, fires and characters of the fight, shadow maps, and the whole-picture steps, which are the same size in every view. Which way the player looked isn't in the file, so all eight directions were taken.
- A pixel's price differs by material; this counts pixels, not price. "Ordinary" is my choice of places; their chip times aren't known.

**What the slow runs have in common** (`output.txt`): a picture lasts 23.4 to 26.3 ms in every one, wherever the player stands, and the slow seconds have 40.0 pictures each in the middle. 25 ms is three beats of a 120 Hz screen. A picture held to such a beat while the page is done sooner would also fill the chip's queue and give readings of 60 to 100 ms. That is a guess until `read2.py` has been run: it shows whether the lengths lie on the beats.
