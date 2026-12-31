# Split screen: fires beside player 2 were gone when player 1 was far off

31 December 2026. `split-screen-fires.patch`, one commit on `wip/lane-b-play-next-20261231` a57f93adf5. Found while looking at
REPULSION-ONLOOKER (`../repulsion-onlooker/`). Picture: `mend.jpg`.

**Cause.** `view.ts` gave five effects player 1's camera only, and each draws nothing past its range from it: burning patches and
drifting smoke (70 m), prop flames (75 m), lasting effects such as camp fires (70 m), the lamps of shots and blasts, and the lamps of glowing surfaces.

**Mend.** All five measure from the nearest player's eye. One player alone measures as before. How many are drawn
at once is unchanged, so two players far apart now share those places, nearest to anyone first; player 1 can get fewer than before where the places run out.

**Seen in the browser** (sandgate, player 2 5 m from a burning patch and a plume, player 1 85 m off):

| | Flames | Puffs |
|---|---|---|
| Medium, before | 0 | 0 |
| Medium, Low and High, after | 30 each | 13 each |

**Tests**
- `worldEyes.test.ts`: each of the five with player 1 near, player 2 near, and both far.
- `spliteyes`: one more check, a fire beside player 2 with player 1 85 m off. Passes. Not run against the old code; the "before" row is
  the same case there.
- `flashingSplit`, `2`, `3` and `5`: all pass, with Reduce flashing on. In their moments the players are together, so none of them records a fire with player 1 far off.
- Not pictured: prop flames, lasting effects and the two kinds of lamps (unit tests only); three or four players.

`lastingFx.ts`: only the distance line, its import and the parameter's type. `atmosphere.ts` untouched.
