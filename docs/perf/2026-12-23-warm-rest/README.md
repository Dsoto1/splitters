# WARM-REST: the programs still built in the middle of a match

Perf session, 23 Dec 2026, 00:25 UTC. Branch `wip/fix-warm-rest` from main 1b88e1e70. **Software drawing** throughout;
nothing here is a forecast for a real graphics card.

## The answer

| St. Jasper's, High, software | Main 1b88e1e70 | The branch |
|---|---:|---:|
| Programs built after the warm-up, the fixed route with 63 bots, twice | 8 and 7 | 2 and 0 |
| Programs built when the pool first shows, three loads | 4, 6, 4 | 0, 0, 0 |
| Page opened to playing and warmed, three loads, s | 119.5, 115.1, 116.9 | 119.9, 116.5, 118.3 |
| Pictures on the graphics card after the warm-up | 500, 627.4 MiB | 500, 627.4 MiB |

So the loading gate takes 0.4 to 1.4 s longer here, on about 117 s; load to load it already differs by 4 s.

The two programs left in one run are neither of the four below: the orange ring under a weapon dropped by a fallen player,
the first of the match (PICKUP-FIRST-DRAW, filed, nothing built). v0.11.0 had it too. By reading; not yet reproduced.

## What was missing, and the cure

- **The still water's mirror, six programs.** It is drawn only while its water is in view, so a match that began with
  none in view built them all when the water first showed. The warm-up now draws the mirror whatever the view.
  - Only on High, for still water big enough to have a mirror (about 64 m² and up). Rivers have none.
  - Medium has no mirror: nothing built at the water (one load).
  - Two players on one screen: no view shows the mirror, so it isn't drawn or warmed. Nothing built at the water on
    either build (one load each; 483 pictures, 719.8 MiB on both). **Left as it is:** if the second player leaves in the
    middle of the match, the mirror's programs are built when the water next shows.
- **A bullet hole on a wooden prop.** Its first frame did not catch shadows, which is another program. It now does from
  the moment it is made, and so does the warm-up's sample.
- **A scorch mark's glow.** The warm-up built another variant of it. It now draws the glow as the first fire makes it.
- **A vehicle's blast ring.** Stretched as it grows, it draws with a program of its own. It is now warmed stretched.
  Not yet looked at in a browser.

## A fresh bullet hole, first frame

`holes.jpg`: 1st, 3rd and 10th frame, on main and with the change, in the sun and in the shade. In the sun nothing
differs. In the shade main's first frame is a little too pale round the rim (up to 10 of 255 levels) in one place of
three and the same in the second; in the third, on both builds, something thin and blue close to the camera crosses some
of the frames (not looked into), so that place is left out. With the change that place's first frame looks like its third. The turn and size
of each hole are random, so compare along a row, not down a column.

## Tools

`gate.mjs` (loads, memory, the pool), `hole-first.mjs` (the pictures), and `../2026-12-22-jasper-chrome/route.mjs`.
