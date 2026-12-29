# RELOAD-FEEL, both halves together again (trial join, never a candidate)

`proto/reload-both-2`: main 30d57c6aa, lane B's `wip/reload-feel` bd018ea27, lane A's `wip/reload-feel-20261229` a714a088e. Merged without a conflict.

## First use of the four rifles
Mercy Ward, 8 bots, High, draw calls left out, this machine; the four guns taken up one after the other in changing order. One player: three
runs; two players: two runs, and three with the mend below. Times in ms.

| | one player | two players |
|---|---|---|
| cut of the plain copy | 4.7 to 23.3, middle 7.6 | 4.2 to 16.1 |
| cut of the sharper copy, about a second later (Medium and High) | 5.6 to 29.7, middle 23 | 4.1 to 28.0 |
| second player's copy | - | plain 4.3 to 6.6 (one 0.2), sharper 0.4 to 0.6 |
| picture a cut falls in | 20 to 84 | 105 to 187 (a quiet picture: 101) |
| worst picture after taking a gun up, join | 38 to 136, middle 52 | 144 to 190, middle 148 |
| the same on main | 33 to 125, middle 53 | 138 to 195, middle 174 |

- The worst picture doesn't tell the join from main here. Left out of it: single stalls of 5 to 26 s, on main as often as on the join, with one player only; cause not known.
- **Two cuts a gun, not one,** each in a picture of its own: the sharper file is another model with 150,000 corners instead of 36,000 (the desert carbine's is as small as the plain one).
- **In the fight or before it:** the gun in hand at the start is cut while the match loads (13 to 18 s before play here). Any other, the loadout's second gun too, is cut when it is first drawn, so in the fight.
- **The plain copy isn't shared between two players.** The cut is kept under the model's place written with four decimals; one copy's rounding gives `-0.0000`, the other's `0.0000`, so it is
  worked out again. `Math.round(v * 1e4) + 0` in place of `v.toFixed(4)` (magazinePart.ts, `key`) was tried in a local build: all 22 second copies took 0.2 to 0.7 ms. Not in this branch.

## Hand and magazine against the count (one player, tick by tick)

| | magazine home | count | hand back | ready |
|---|---|---|---|---|
| Assault Rifle, empty | 74 | 76 | 107 | 108 |
| Burst Rifle | 69 | 85 | 84 | 85 |
| Battle Rifle, empty | 85 | 88 | 124 | 126 |
| Desert Carbine, empty | 65 | 67 | 95 | 96 |
| Spin Gun | 185 | 210 | 208 | 210 |
| Pistol, empty | at the count, to 5 mm | 43 | 65 | 66 |
| Pistol, not empty | at the count, to 8 mm | 33 | 48 | 50 |

The count's sound comes on the count's tick on all seven, no picture failed. Burst Rifle and Spin Gun load only at the very end: no bolt pull any more, the hand is on the gun when it can fire. The Spin
Gun's box stays on it, as its model has no loose magazine; only the hand goes and comes. Two views weren't stepped again; the first join's sheet has them.
Sheets: `rifle-burst.png`, `battle-carbine.png`, `spin-pistol.png`. `first.mjs` measures first use; its cut times need a build that times `freeMagazine`.
