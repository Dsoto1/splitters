# HUD-SIGN: the map's signs, drawn once (core-feel, 04:45 UTC 12-29)

Branch `wip/hud-sign`, on the round's head 922d7c1b8. Off with `?perfoff=hudsign`.

**What it is.** No map sets a font or writes text in a picture any more: the corner map, the whole map (M) and the map
three share (its signs, the seats' numbers, the N). Each sign is written once on a small canvas of its own
(`game/signStamps.ts`) and put down with `drawImage`; at most 24 are kept, and they go with the match, the map, or a change
of ratio.

**The same look** (`before-after.webp`, left written in every picture, right drawn once). 40 places each, compared pixel by pixel:

| map | difference |
|---|---|
| corner; whole map | none |
| shared, ratio 1, 1.25, 2 | at most 1 of 255, 120 to 250 pixels a picture |

The corner's and the whole map's canvases have the same pixels at every screen ratio, so only the shared map was drawn at three.
This is Chrome on Linux; on a Mac the letters were not compared.

**Is anything else in the HUD's piece making the page bring its styles up to date? No, not in what was played** (St. Jasper's, CTF, 64 in
Chaos, a flag taken, one view, no kills fed on purpose). The styles were made stale at the start of the HUD's piece in every
picture, with 2,250 more elements on the page, so that a forced restyle can't hide:

| | HUD, ms a picture | what forced it |
|---|---|---|
| without the cure | 5.0 and 5.3 (two runs) | setting the minimap's font, 0.9 to 1.0 ms each time, nothing else |
| with it | 0.84 and 0.74 | nothing |

(The first run is from the first draft, before the letters' places were exact; the cost is the same.) A 5 s trace with the cure: 260 style and
layout passes, none inside any script, all at the picture's end.

**In plain play here:** 0.34 → 0.22 ms, and 0.30 → 0.19 with the elements there (means of four turns each, one page load).
The owner's 1.9 ms was not reproduced. What is shown is that the only thing in this piece that could force the styles is
gone, whichever half it was on their Mac: the font's setting or finding ⌂. Their next recording decides it. If it is still
1.9, it is neither.

**Not looked at:** moments that restart an animation on purpose (a hit marker, a kill, a fire mode's switch read
`offsetWidth` once each): single pictures, not every one.

**Tests:** `minimapSigns.test.ts`, 8; three fail without the cure (200 pictures of the corner, 100 of each other map: no
`font`, no `fillText`). 644 neighbouring tests: 643 passed at first, the one failure was `teamInk.test.ts`' stand-in page
(it had no canvas to give); it reads the ink from the sign's own canvas now, and still fails when the ink is wrong. Types clean.
