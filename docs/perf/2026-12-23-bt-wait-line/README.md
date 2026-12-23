# BT-WAIT-LINE and the "Waves survived" tile

Branch `wip/fix-bt-wait-line` a1f816a6b, on `wip/fix-card-phone` 11f660d1a. Client only: `modeHud.ts`, `style.css`, one test file, `e2e/run.mjs`, CHANGELOG.

## Can the page tell the two apart from what it gets? Yes, but for one case
The pool as the message before gave it, then the deaths of this message in their order: whoever falls while there is one left
comes back, the next doesn't. A refill goes to the fallen first, so one with something left over has reached everyone. No new field.

| Case | Before | Now |
|---|---|---|
| Your death takes the last reinforcement | Out of reinforcements | Respawning… |
| You fall after it, also in the same message | Out of reinforcements | the same |
| A sector falls, the refill reaches you, the pool is spent again before you stand | Out of reinforcements | Respawning… |
| The round is over, a second one comes | Out of reinforcements | Respawning… |
| The refill leaves nothing over (teammates have left) | Out of reinforcements | the same: the page can't be sure |
| **A friend who comes back into the match on an empty pool, or a page opened while they are down** | Out of reinforcements | **the same, wrong for up to 5 s: only a field could say it** |

[bt-wait.jpg](bt-wait.jpg): Iron Coast, two seats. Left: seat 1 took the last one, seat 2 fell after. Right: the sector fell and the pool was
emptied again; seat 2 is on the way back (seat 1 already stands). Deaths, pool and sector were set by script, the respawn time was 15 s.
Tests: 7 in `modeScreen.test.ts`, 4 failed before.

## "Waves survived"
The name ran 17.6 px out of its tile at 1280 x 720 (all widths from 768 up, and upright phones). It may take two lines now, so that row is about 11 px taller.
[waves-tile.png](waves-tile.png): each pair before and after, 1280, 844 and 390 wide (a stand-in font). The vote's flow checks all eight names; it failed before at 1280 x 720.

`intermissionvote` 21, `unlocks` 16, `breakthrough` 15 checks pass, first try.
