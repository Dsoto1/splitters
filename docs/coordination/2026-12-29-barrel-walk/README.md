# Walking against a loose barrel: why the page gets corrected (12-29)

Main 2f94521bea, only measured, nothing built. M4 Outpost, both barrels, walked at from eight sides each, 3 s a walk, the page's own prediction against the match (`zzbar.test.ts.txt`).

| | delay each way | corrections in 16 walks | worst |
|---|---|---|---|
| As it is | 67 ms | 81 (7 walks) | 1.11 m |
| As it is | 33 ms | 77 | 0.87 m |
| As it is | none | 58 | 0.31 m |
| The match doesn't let players push barrels | 67 ms or none | **0** | – |
| The page is given the barrel's exact place, not the message's rounded one | 67 ms | 82 | **0.48 m** |
| The same | none | 50 | 0.12 m |

**Cause 1, nearly all of them: the page doesn't know that it pushes.** The match sets the barrel rolling and you walk along behind it. In the page the barrel stands where the last message had it, so you are stopped by it, until the next message says you got further. Typically 5 to 12 cm each time, for as long as you push.

**Cause 2, the biggest jump: rounding.** The message carries a barrel's place to the centimetre and its turn to a thousandth; the match walks you against the exact one. At a barrel leaning on something the difference decided whether you could step up on it: the match said yes, the page no, and 1.1 m came of it. One such case in 16 walks.

**Where it matters.** 31 maps have such barrels or gas bottles, most of them 1 to 5, Cinder Foundry 20.

**What I would try** (no message change; your word first):
1. For cause 2: the match puts the barrel's stand-in, the shape people walk against, at the same rounded place it sends. Small, `sim/barrels.ts` only.
2. For cause 1: while the page plays its unanswered steps again, a barrel you walk into gives way by the match's own rule (`walkInto`), from the newest message's place, along the ground only, no tipping and no rolling. It doesn't have to be exact, only better than a wall. The risk is the reverse fault: walking through a barrel that is wedged against a wall in the match. That has to be the first test.
