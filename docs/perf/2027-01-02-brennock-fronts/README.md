# BREAK-FRONTS: three breakable walls on Brennock Hall, timed

2 January 2027. **Answer: passes, on main as it is.** Lane A's shadow fix, which they were to wait for, has been on main since 1 January (69fd64d08b). Without it High's
worst picture at a break would be about a third longer.

Main 7a5b487d1b; its `maps/st_johns.json` (revision 269) against the copy of `claude/cool-allen-ckicpb` 780f9623e5
(`docs/handoffs/break-fronts-brennock/`). Software renderer: the numbers only compare the two maps. **The Mac's own frame rate is open.**

## The blast

Page time of a picture, draw calls counted but not carried out, waits for the software graphics process taken out. Slowest of the first three pictures after
a rocket opens a wall, less the usual picture (ms); middle of 12 breaks (4 rounds of the three walls). "Solid": the same rockets on main's map.

| | solid | breaks | breaks, fix off | most draws: solid, breaks, fix off |
|---|---|---|---|---|
| High, one player | 6, 8 (two runs) | 20 | 27 | 341 and 212, 399, 522 |
| High, two | 6 | 19 | 31 | 342, 766, 1,033 |
| Medium, one | 8 | 14 | 14 | 179, 295, 282 |
| Medium, two | 6 | 14 | not run | 311, 451 |
| Low, one | 6 | 10 | no shadows | 174, 180 |
| Low, two | 8 | 15 | no shadows | 304, 321 |

- A second blast on the hole, and the usual picture: as on main's map, within the spread.
- The next round's reset (middle of four): 4 to 9 ms against 4 to 19 on main's map; only High with two players stands out, 22 against 8.
- Longest single pictures vary with garbage collection on both maps, so they are not compared.

## Draws of four fixed views

Lawn, near, from afar, from inside the ground-floor room.

| | whole | all three open | after the reset |
|---|---|---|---|
| High, main | 179, 177, 215, 235 | 196, 183, 218, 240 | 188, 176, 216, 236 |
| High, marked | 183, 181, 219, 239 | 213, 201, 222, 245 | 208, 195, 231, 240 |
| Medium, main | 159, 150, 187, 203 | 177, 161, 189, 209 | 168, 155, 185, 206 |
| Medium, marked | 162, 154, 191, 205 | 184, 170, 191, 212 | 178, 164, 192, 208 |
| Low, main | 159, 142, 186, 222 | 172, 149, 193, 225 | 165, 145, 189, 224 |
| Low, marked | 163, 146, 190, 226 | 176, 153, 197, 228 | 165, 146, 192, 226 |
| High, two players, main | 308, 279, 351, 390 | 326, 296, 362, 398 | 330, 283, 352, 394 |
| High, two players, marked | 316, 287, 359, 398 | 380, 326, 389, 416 | 354, 313, 377, 402 |

Four more while whole. Once a wall has been broken High draws up to 20 more than main's map, two players up to 54 while open, and **some of it stays after the
reset** (up to 20; two players up to 30): about half a millisecond on the Mac at 0.025 ms a draw. Not a reason to hold.

## Looked at

![High: main, marked whole, open, reset](high.jpg)
![Low near and inside; High with two players](low-and-two.jpg)

Whole and after the reset the walls, windows and shadows look as on main; the roof's shadow on the lawn keeps its edge. The black pieces before the top
holes are the blast's own, caught on the way: this machine plays far slower than the clock. Rays across each front: open after the blast, closed after the reset, and then
the same as main's map. Walking through the holes is the campus session's check, not repeated here.
