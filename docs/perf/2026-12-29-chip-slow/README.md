# CHIP-SLOW-PLACES: does the view explain the slow seconds? (18:14 UTC 12-29, perf session)

Not by how much of the screen is painted. Counted in the software browser, where pixels can be counted exactly though times mean nothing: main ca3576203 with `wip/gun-addresses`, High, 1200 by 675, nobody else in the match, no effects.

**How often the whole screen is painted** in the main picture (each pixel drawn that passed the depth test, over the screen's pixels), eight directions at each place:

| place | mean | least to most | mostly |
| --- | --- | --- | --- |
| slow: (44, -55), ground floor | 3.9 | 3.5 to 4.3 | walls and floors 1.3, props 1.1, sky 0.95, glass up to 0.5 |
| slow: (38, -72), ground floor | 3.3 | 3.1 to 3.6 | props 1.0, walls and floors 1.0, sky 0.9 |
| slow: (18, -65) | 2.9 | 2.7 to 3.3 | sky 0.9, walls and floors 0.9, leaves 0.4 |
| slow: (-84, -13) | 2.5 | 2.2 to 2.8 | sky 1.1, walls and floors 0.5, leaves 0.4 |
| ordinary: (40, 40), ground floor | not whole | 2.8 and 3.0 | two directions only; the run reached its time limit |
| ordinary: (1, 24) | 2.6 | 2.4 to 2.6 | sky 1.1, walls and floors 0.7 |
| ordinary: (-19, 14) | 2.6 | 2.4 to 2.7 | sky 1.1, walls and floors 0.6, leaves 0.4 |

- **Corrected:** the first count (4.5, 3.3 and 3.3 for the three indoor places) stood on the upper floors. The rows above are counted again on the ground floor, at the height in the recording. The answer stays the same.
- (44, -55) is the most painted, and not by much. (-84, -13) is slow with the least painted of all.
- What is more there is solid (walls, props). The owner's kind of chip sorts out hidden solid surfaces before painting them, so those layers should cost it less than the count says. Leaves are at most 0.8, grass under 0.1, water nothing.
- Left out: smoke, fires and characters of the fight, shadow maps, and the whole-picture steps, which are the same size in every view. Which way the player looked isn't in the file, so all eight directions were taken.
- A pixel's price differs by material; this counts pixels, not price. "Ordinary" is my choice of places; their chip times aren't known.

**Not the screen's beat either** (`read2.py`, `output2.txt`). In the first reading the slow pictures looked like three beats of a 120 Hz screen, 25 ms. They aren't: 489 pictures with little page work spread from 15 to 35 ms, mean 23.7, and 29 % lie on a beat where chance gives 30 %. So it is real work of the chip.

**Still open:** which work. Not counted here are the fight's own things (smoke, fires, characters), the shadow maps and the whole-picture steps. The comparison button, pressed at such a place, would tell them apart.

**How a player finds (44, -55):** go into DeVarne Hall and stay on the ground floor; stand in the green-floored corridor beside the trophy case and the office windows, a few steps from where the wooden floor with the round academy seal begins, and look along the corridor towards the seal. (The recording doesn't say which way the player looked; this direction is chosen so that every run is alike.)
