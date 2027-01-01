# Why bots fall on Sky Islands

Measured on 2027-01-01 on `wip/turned-freeze` 74da38b78a, headless: Team Deathmatch, 12 bots, 5 minutes a match. One hour, as ordered.
**Nothing built.** One cause carries more than half: the bridge's slab going under a bot. One small cure takes a fifth of those falls away
(standing up on such a floor, below); it is one line in lane A's part of `brain.ts`, so it waits for their yes.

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

Its six slabs of 3.2 m each go 0.9 s after the first foot. In the falls traced (some 25, seed 1, more than half with trial cures in) three things happened; how often each was not counted:

- **Between two holes.** The slab behind has gone, the one ahead too (somebody came the other way, or ran ahead). There is nowhere to step,
  and the bot stands still until its own goes.
- **Back over a slab that is going.** In a fight `stepOffTo` prefers sound ground, so a bot turned back for the island across the slab it had just
  set off. That one went, the hole check held it still, and its own went too.
- **Crouched.** In a fight a bot crouches on the slab, and crosses or steps off it at a crouch's pace.

## The small cure: no crouching on a floor that gives way

Where the buttons are set (`else if (stance === 2) buttons |= BUTTON_PRONE;` and the crouch line after it, about line 4535), neither is pressed
while `this.onGiveWay` is set, that is while the bot stands on such a floor. Maps without such floors can't change by it.

| Seeds | Falls before | after | Of them slab falls before | after |
|---|---|---|---|---|
| 1–4 | 149 | 109 | 86 | 63 |
| 5–8 | 134 | 133 | 79 | 65 |
| 9–12 | 148 | 132 | 76 | 62 |
| 13–16 | 132 | 130 | 91 | 72 |
| all 16 | 563 | 504 (−10 %) | 332 | 262 (−21 %) |

Kills 1,710 before, 1,712 after. Not run on the other maps with such floors, and it has no test yet.

**Not built: it does nothing on the maps people can pick** (main 3dba521a9a, Team Deathmatch, 12 bots, 5 minutes). On Sunstone Crag, Fernwood Moon and
Hollowmere Manor (seeds 1 to 4) no bot crouched on such a floor, and every match was the same before and after. On Cinder Foundry (seeds 1 to 8) they
crouched there 4.9 s in all; falls with the floor 37 before, 33 after, deaths without a killer 67 and 71, kills 706 and 681: chance.

## Other cures tried (none worth keeping)

| Cure | Seeds 1–4 | Seeds 5–8 |
|---|---|---|
| none | 149 | 134 |
| a: no aiming down the sights while crossing or stepping off | 161 | |
| b: not onto the bridge when a slab on the way will be gone before it gets there | 143 | |
| d: onto a slab that goes later than its own, if there is nothing better | 144 | |
| e: not back over a slab that is going | 134 | 143 |
| a and b | 134 | |
| a and e | 138 | |
| b and e | 130 | |
| a, b and d | 152 | |
| a, b and e | 135 | 126 |
| no crouching, with e | 122 | 130 |
| no crouching, with b and e | 112 | 130 |
| c: the edge check for every step of a fight, not only sidesteps | 179 | 168 |

a, b and e together save 8 % over eight matches, with single matches between 21 and 42 falls: not enough to say they do anything.
c makes it worse here, though on Void Yard (seeds 1 to 3) it went from 15 falls to 10; Sandgate and Pharaoh's Reach stayed as they were, Canyon was not finished.

## What might help beyond that, if it is wanted

Between two holes only a jump over one helps (3.3 m, with little run-up), and in none of the traced falls did a bot try one. That is a new ability, not a small cure.
The other way is that bots don't take a fight while on such a bridge. Both are in `offGiveWay` and the fight's steps in `brain.ts`, lane A's file.
