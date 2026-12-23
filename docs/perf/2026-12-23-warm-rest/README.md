# WARM-REST: the programs still built in the middle of a match

Perf session, 23 Dec 2026, 00:25 UTC, last added to 01:52. Branch `wip/fix-warm-rest` from main 1b88e1e70. **Software drawing** throughout;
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
  Looked at in a browser at 01:49 UTC (`ring.jpg`, St. Jasper's, High, the branch only): drawn as it should be, and the
  first blast after the warm-up built no program (8 frames in 9 s, software). `boomRing` is the only ring a vehicle's
  blast makes, so "the vehicle's ring" is this mesh.

## A fresh bullet hole, first frame

`holes.jpg`: 1st, 3rd and 10th frame, on main and with the change, in the sun and in the shade. In the sun nothing
differs. In the shade main's first frame is a little too pale round the rim (up to 10 of 255 levels) in one place of
three and the same in the second; in the third, on both builds, something thin and blue close to the camera crosses some
of the frames (not looked into), so that place is left out. With the change that place's first frame looks like its third. The turn and size
of each hole are random, so compare along a row, not down a column.

## A match left before the warm-up is over (LEFT-EARLY-TEXTURES)

MapMaker's Test, High, 8 bots, three Tests a run, software. Pictures on the graphics card back in MapMaker:

| | Before any Test | After Test 1 | After 2 | After 3 | Left behind by Test 1, by name |
|---|---:|---:|---:|---:|---:|
| Maple Court, left early, no cure | 136 | 136 | 145 | 145 | 9 |
| Iron Maw, left early, no cure | 200 | 200 | 208 | 208 | 8 |
| Maple Court, left early, with the cure | 136 | 136 | 136 | 136 | 0 |
| Iron Maw, left early, with the cure | 200 | 200 | 200 | 200 | 0 |
| Maple Court, left after the warm-up, with the cure | 136 | 136 | 136 | 136 | 0 |

- "No cure" is this branch before a74e935c9, not main. One of the 9 and one of the 8 (1 x 1) is this branch's own; main
  would leave 8 and 7, as the lead counted.
- All were made by the warm-up: six of the splats (128 x 128), the smoke's (64 x 64), the 1 x 1, and on Maple Court the
  glass's cracks (128 x 128): that is the eighth on maps with glass.
- They are made after the match is left, so the count shows them one Test later. In these runs only the first Test left
  any that were counted; the lead's runs lost some every time. What the third Test left was not listed.
- One run of each. Memory for these pictures: about 0.6 MB a time.
- One more picture a Test, on both builds and after warmed Tests too, is off the card but still held by the script. Its
  holder is not known yet.

## Tools

`ring.mjs` (the blast ring). `probe-names.patch` names what a round leaves behind; it goes on `tools/perf/memory-probe.mjs`
of `wip/fix-memory-probe`.


`gate.mjs` (loads, memory, the pool), `hole-first.mjs` (the pictures), and `../2026-12-22-jasper-chrome/route.mjs`.
