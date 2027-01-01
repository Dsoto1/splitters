# Why bots fall on Sky Islands

Measured on 2027-01-01 on `wip/turned-freeze` 74da38b78a, headless: Team Deathmatch, 12 bots, 5 minutes a match. One hour, as ordered.
**Nothing built:** no single cause carries it, and every small cure tried is within chance or worse.

Seeds 1 to 4: 149 falls with nobody credited (37 a match), 415 kills.

| What happened | Falls | Share |
|---|---|---|
| The west bridge's slab went from under a bot, nearly always in a fight | 86 | 58 % |
| A plain step off an edge that stays, nearly always in a fight; 29 of them off the east bridge (solid, 3 m wide) | 50 | 34 % |
| Into a hole or trapdoor that was already open | 9 | 6 % |
| A jump that missed | 4 | 3 % |

In the order's words: **knocked off** is at most a part of the 36 who had been hurt in the 0.7 s before (26 of those stood on a slab that went);
**take-off and landing** together are 4; **a wrong way chosen** is the bridge: bots go onto it, or stay on it, when it can't carry them over.

## The bridge (86)

Its six slabs of 3.2 m each go 0.9 s after the first foot. In traced falls three things happened:

- **Between two holes.** The slab behind has gone, the one ahead too (somebody came the other way, or ran ahead). There is nowhere to step,
  and the bot stands still until its own goes.
- **Back over a slab that is going.** In a fight `stepOffTo` prefers sound ground, so a bot turned back for the island across the slab it had just
  set off. That one went, the hole check held it still, and its own went too.
- **Too slow.** Aiming down the sights, it takes about as long over a slab as the slab lasts.

## Cures tried (in `bots/brain.ts`, none kept)

| Cure | Seeds 1–4 | Seeds 5–8 |
|---|---|---|
| none | 149 | 134 |
| a: no aiming down the sights while crossing or stepping off | 161 | |
| b: not onto the bridge when a slab on the way will be gone before it gets there | 143 | |
| d: onto a slab that goes later than its own, if there is nothing better | 144 | |
| e: not back over a slab that is going | 134 | 143 |
| a and b and e | 135 | 126 |
| c: the edge check for every step of a fight, not only sidesteps | 179 | 168 |

a, b and e together save 8 % over eight matches, with single matches between 21 and 42 falls: not enough to say they do anything.
c makes it worse here, so it stays out for The Void Decks as well (there it had looked a little better).

## What might help, if it is wanted

Between two holes only a jump over one helps (3.3 m, with little run-up), and a bot has none there today. That is a new ability, not a small cure.
The other way is that bots don't take a fight while on such a bridge. Both are in `offGiveWay` and the fight's steps in `brain.ts`, lane A's file.
