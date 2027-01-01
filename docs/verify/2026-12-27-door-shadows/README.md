# DOOR-SHADOWS: the kept shadows of doors, looked at and counted (27 December 2026)

**The dearest single picture on St. Jasper's: 791 draws before, 710 with it.** No picture draws the whole kept shadow again (20 of
859 did), and the shadows are the same to the pixel.

The change (`wip/door-shadows-20261226`, 74b93c572): on High the kept shadow of a door, gate or vehicle part is drawn again
cascade by cascade, one a picture, and only in the cascades it stands in. Before, every stop and start of one drew all three
cascades again at once. Measured by lane A's helper for MapMaker, on this machine's software renderer.

## 1. Are the shadows right?

[`check.mjs`](check.mjs) swings the doors by a fixed list, reads the picture at 18 moments out of 900, throws everything kept
away, draws the same moment afresh and compares. Sandfall Colosseum, High, a wooden door in full sun with its shadow on the wall
and the ground in view (eye 29.5, 3, 95; look 32, 0.6, 100).

| Run | Moments compared | Different | Layers drawn afresh |
|---|---|---|---|
| as it is | 18 | **0**, not one pixel | one in 54 of the 900 pictures, never more |
| `CONTROL=1`: never mended | the same 18 | **2** (4,571 and 5,978 pixels of 360,000) | none |

**Again on today's code** (`wip/door-shadows-20261227` f2ce184ec, with the split-screen scopes, the paintings and the academy's sounds;
the same script, 20:59 UTC): 18 moments, 0 different; one layer drawn afresh in 54 of the 900 pictures, never more.

The control shows that the comparison can tell: there the door's old shadow stays behind beside the new one.

![Kept beside fresh: the branch, then twice the control](kept-afresh.jpg)

(The script's count of shadow draws read 0 all through: its hook on the drawing calls doesn't take hold here, so every draw was
really made. The comparison is right all the same.)

## 2. How often is all of it drawn again, and what does one picture cost?

St. Jasper's, High, 64 players, the four starts at the east rim, 300 seconds at each (`gate-starts.mjs` with `kept-shadow.mjs`
from `wip/stj-capacity`, STAND=20 KEPT=3600 KEPT_S=300; [`kept-shadow.mjs`](kept-shadow.mjs) here is fitted to the new class). The page's clock goes a
sixtieth of a second a picture, so doors, bots and vehicles move as at 60 pictures a second. Before is 1d3d5f160, the drawing
round the change stands on: the same map and code but for this change. (Today's main has another St. Jasper's.)

| | Before (1d3d5f160) | With it (74b93c572) |
|---|---|---|
| Pictures watched | 859 | 945 |
| Pictures that drew kept shadows again | 20 | 22 |
| ... of them all three cascades | **20** | **0** |
| Cascades drawn again, in all | 60 | 22 |
| Draws more in such a picture, in the middle (most) | 230 (254) | **113** (152) |
| The dearest single picture | 791 draws | **710** |
| Pictures over 650 draws | 20 | 10 |

| Start | Usual picture, before / with it | Dearest, before / with it | Cascade drawn again, with it (0 the nearest) |
|---|---|---|---|
| spawn_2910 | 526 / 520 | 780 / 672 | 0 1 2 2 2 2 2 |
| spawn_2911 | 555 / 575 | 791 / 710 | 2 2 2 0 1 |
| spawn_2912 | 540 / 523 | 730 / 641 | 2 2 2 2 2 0 1 |
| spawn_2918 | 531 / 546 | 763 / 684 | 2 2 2 |

- **Mostly it is the far cascade alone** (16 of 22): a door or a vehicle somewhere on the campus that the near two don't reach.
- What still goes over 650 is a usual picture of 520 to 575 with one cascade's draws on top, 152 at most.
- A short look: about 15 seconds of the match on each side. Take the order of size, not the number.
- Milliseconds aren't compared: this machine draws in software, and other work ran beside it.

### Why it goes first: St. Jasper's stutter

The owner reported intermittent choppiness on St. Jasper's (27 December, 20:19 UTC). Lane B's performance session counted three minutes of
one player on High among 24 fighters: pictures that draw all three cascades again come **27 a minute** on main c87cbf7ed, 9 on the
build of 22 December and 7 with today's code on that day's map. So the map brings them, and 43 of the 73 come from two automatic
doors that bots walk through all match long. It isn't shown that this is the whole of the stutter, nor what it costs on the owner's machine
(HANDOFF, STJ-CHOPPY).

## 3. The flicker check

The flows that play on High, the only ones besides Medium with a kept shadow, on the branch's build: `flashing7` 12 of 12,
`flashing8` 12 of 12, `flashingSplit6` (a second player joins and leaves, a map of our own) 15 of 15, that one with GitHub's longer
waits (CI=1): on High its match takes more than two minutes to start here.

## Not tried

A real graphics chip, a phone, and Medium (one box instead of three cascades: there a door's shadow is still drawn again at once).
