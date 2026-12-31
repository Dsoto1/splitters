# Split screen: fires beside player 2 were gone when player 1 was far off

31 December 2026. `split-screen-fires.patch`, two commits on `check/lane-b-play-2-20261231` 2d3b51aaf2 (`git am`). It replaces the patch of 11:15 UTC. Found
while looking at REPULSION-ONLOOKER (`../repulsion-onlooker/`).

**Cause.** `view.ts` gave these effects player 1's camera only, and each draws nothing past its range from it: burning patches and
drifting smoke (70 m), prop flames (75 m), lasting effects such as camp fires (70 m), the lamps of shots and blasts, the lamps of
glowing surfaces; and, in the second commit, a pickup's glow (28 m) and lightning's sparks.

**Mend.** All measure from the nearest player's eye. As many are drawn at once as before, and the places are shared: each player's
nearest gets one in turn, then their second nearest, so a player among many fires doesn't leave another without. One player alone: the
same distances and the same order as before.

## Seen in the browser

Player 2 5 m from a burning patch and a plume, player 1 85 m off (`mend.jpg`; made before the sharing was added):

| | Flames | Puffs |
|---|---|---|
| Medium, before | 0 | 0 |
| Medium, Low and High, after | 30 each | 13 each |

Two players 79 m apart, each by six burning patches (final fires code; "before" is the same page measuring from player 1):

| | Places, player 1 / 2, before | after | Frame, before | after |
|---|---|---|---|---|
| Medium (4 places) | 4 / 0 | 2 / 2 | 651 ms | 647 ms |
| Low (2 places) | 2 / 0 | 1 / 1 | 354 ms | 355 ms |

Frame times: software drawing, the middle of 32 frames, so only good for comparing. No measurable difference.

**Four players on Low, each by a burning patch of the match** (`four-low.jpg`): two of them get flames, as there are two places. The other two see
the patch itself, glowing red on the ground, so everyone sees where it burns.

## Limits

- A fire's light on the ground: two on High, one on Medium, none on Low, as before. On Medium only the fire nearest to anyone has it.
- With fewer places than players, the fires nearest to anyone go first.

## Tests

- `worldEyes.test.ts` (47 cases): each effect with player 1, 2, 3 or 4 near, both near, all far; shared places with 2, 3 and 4 players; a light each on
  High; one player alone as before.
- `worldEyesView.test.ts` (10): the pickup's glow and the sparks; 4 fail without the mend. Not pictured in the browser.
- `spliteyes`: a fire beside player 2, player 1 85 m off among eight of their own.
- `flashingSplit`, `2`, `3`, `5`: all pass with the first commit. Not run again with the second: its sparks are off with Reduce flashing, and the
  pickup's glow is held steady there. The players stand together in these flows, so none records a fire with player 1 far off.
