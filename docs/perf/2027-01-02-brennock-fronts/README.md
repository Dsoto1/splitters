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

## Draws

**Corrected at 08:01 UTC.** The first table here said that up to 20 draws (two players 30) stay after the reset. That was wrong: the runs had the map's bots in them (the page fills the match
when it is asked for none), and what came and went was fighters, their guns and bullet marks. Counted again on main 2da13e1a83 with nobody else in the match,
High, one player, each row from its own page load, mean of 40 pictures:

| | lawn | near | from afar |
|---|---|---|---|
| Main, at the start | 166 | 158 | 190 |
| Main, after the same three rockets | 168 | 166 | 190 |
| Marked, whole at the start (five loads) | 170 | 162 | 194 |
| Marked, all three open | 176 | 166 | 194 |
| Marked, after the reset (two loads) | 171, 171 | 163, 162 | 194, 202 |
| Marked, no rocket at all, the same time later | 174 | 166 | 194 |

So the walls cost **four draws, whole, open or whole again**: one for each of their four finishes, the broken set taking the place of the standing one. Nothing of them is
left behind after the reset; the list of what is drawn names no wall piece. The few draws more or less are a pennant's shadow in the wind and a door's level of detail.

The blast's times above had the same bots on both maps and in every run.

## Looked at

![High: main, marked whole, open, reset](high.jpg)
![Low near and inside; High with two players](low-and-two.jpg)

Whole and after the reset the walls, windows and shadows look as on main; the roof's shadow on the lawn keeps its edge. The black pieces before the top
holes are the blast's own, caught on the way: this machine plays far slower than the clock. Rays across each front: open after the blast, closed after the reset, and then
the same as main's map. Walking through the holes is the campus session's check, not repeated here.
