# Three odd shapes: the blue one, the black block, the sliver (31 December 2026)

All pictures by software drawing; no graphics card was tried. Patch: `odd-shapes.patch`, two commits on
`wip/lane-b-draw-next-3-20261231` (5fb70bcc95). Nothing in `maps/`, no format or protocol change.

## 0. First: three red tests on that branch, from the own-blood change

5fb70bcc95 breaks three tests: two in `hitLook.test.ts`, one in `hitLookInFlight.test.ts`. Their stand-in views have no list
of seats and listen for the old call. The game is not affected. The patch's first commit mends the two stand-ins (a word
each). They were missed because only the blood tests and their neighbours were run then.

## 1. Number 25, the large flat blue shape: closed, it was the old sky

Not blood. It is SKY-CUT, on main since 25 December (c986655dce): the sky was a box, and looking exactly along a diagonal a
software renderer laid its sides over the picture. The sighting is from 14 November, when the box was still there.
`sky.jpg`: The Spillway's long stair, top today, below with the old box put back in the same page: large flat blue shapes,
in all 12 looks tried along a diagonal (three places, four ways). With today's round sky, none. The tunnels of the other sighting were
not visited (the entry names no map).

## 2. Number 23, the black block at Maple Court's horizon: no fault in the drawing, a very dark fence

It still shows, the same on Low, Medium and High (`fence.jpg`, top row): exactly black, 0 0 0. It is a garden fence, block_249
(14 m long, 1.9 m high, 4 m before the start at (90, 128)). One can walk round it; from the sunny side it is dark brown
(second row, left).

Why black: its finish, Barn Planks, is dark by itself, the fence's tint `#9a7650` multiplies it darker still, and this side
is in shade at sunset. Changing only the colour in the page changes the block, so a graphics card will show it as well.

The cure is a step in MapMaker, on the map, so it is not in the patch. 29 fence blocks have this finish and tint. Tried in the page:

| | shaded side, three points | sunny side |
|---|---|---|
| today | 0 0 0 everywhere | dark brown |
| tint taken off | 8 4 1, 7 3 0, 3 0 0 | brown, planks to be seen |
| **Cedar, no tint** (`core.cedar`) | 17 10 5, 15 9 3, 16 9 4 | upright red-brown boards |
| Weathered Planks, no tint | 45 36 24, 46 34 23, 27 21 13 | yellow, very large boards |

`fence.jpg`: second row today's sunny side, then the shaded side without tint and in Cedar; third row the sunny side without
tint, in Cedar, in Weathered Planks. My pick is Cedar: it reads as a garden fence from both sides. Whose map it is decides.

## 3. Number 22, AXIS-VIEW-SLIVER: the same fault as the blue shape, mended

Number 25 leads here. A corner that lies exactly beside the picture is drawn wrongly by software. The sky was cured by its
shape; the far ground and the walls stand still, with corners on whole metres, and so do the starts, which look exactly along an axis.

- In the middle of Maple Court, looking east, the far ground lies over the whole lower half (`axis.jpg`, left; right: mended).
  Moving the eye 0.05 mm aside is enough to end it.
- At real starts: 4 of Maple Court's 28 showed far ground over the map until the player moved. With the mend, 0 of 28.
  Riot Junction, before the mend: at least 3 (the run was cut short by its time limit); not run again after.

The mend: the picture is drawn from 0.4 mm along x and 0.2 mm along z beside the eye (`EYE_ASIDE` in `GameView.setCamera`). Eyes
stand on whole millimetres, so no corner on a millimetre lies exactly beside the picture any more, along an axis or a diagonal.
The aim keeps the eye's own place. Third person, vehicles and split screen go through the same call.

The other half of that entry, a wall at the edge of the view without its pattern, was not seen here and not looked for. It may
have the same cause; the entry doesn't name its map.

## Checks

- `eyeAside.test.ts`: 9 tests, 8 fail without the mend.
- 66 test files that touch the view: 886 of 887 passed; the one was the third test of point 0, which passes since (36 of 36 in the
  four files run again). Type check clean.
- Browser flows `visual` (the stored pictures need no change) and `spliteyes`: pass. Not run: the `flashing` flows.
