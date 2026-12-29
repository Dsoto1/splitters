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

# Built (12-29, on the lead's yes)

Two branches off the round 494fdbe633, no message change in either. No check, no prepush.

## 1. The rounding: `wip/barrel-round` 97c263277

`barrels.ts` only. What people walk against stands at the place the message carries, on the page and in the match. The 1.11 m jump is gone; worst now 0.34 m at 67 ms, 0.09 m without delay. The number of corrections stays (that is cause 1). `barrelStands.test.ts` fails without it. Whole matches are the same on St. Jasper's, Sandgate, Canyon and M4 Outpost, and differ on Cinder Foundry, with its 20 barrels, as expected.

## 2. The barrel gives way: `wip/barrel-give` cb7ad5582 (on top of 1)

Each step the page plays ahead of the match pushes the barrel by the match's own rule (`walkPush`, taken out of `walkInto`), from the newest message's place, along the ground, sliding along walls, slowing down when let go of. It tips and rolls only in the match. Each player on a shared screen has their own (`barrelGive.ts`). The barrel is drawn where the player pushes it; else they would walk into the picture of it. `?perfoff=barrelgive` turns it off.

**The wedge test first.** Cinder Foundry's 20 barrels, from every side with room, 125 walks of 2.5 s, turning while pushing:

| delay each way | corrections, before → now | over 10 cm | worst | deepest into a barrel, before → now (the match itself) |
|---|---|---|---|---|
| none | 1,252 → 414 | 17 → 6 | 0.15 → 0.15 m | 0.00 → clear (0.02) |
| 67 ms | 2,992 → 867 | 2,069 → 115 | 0.98 → 0.96 m | 0.07 → clear (clear) |
| 133 ms | 3,091 → 987 | 2,103 → 200 | 3.44 → 1.42 m | 0.09 → 0.05 (clear) |

No walk ends inside one. That no barrel goes into a wall is looked at on M4 Outpost (`barrelGive.test.ts`, 21 walks), not here.

**In a real page**, a real server, 65 ms each way, M4 Outpost, 21 walks, drawing switched off so that the page runs at 60:

| | before | now |
|---|---|---|
| Put right by over 10 cm | 146 | 24 |
| Worst | 0.50 m | 0.17 m |
| Deepest the player stood in the drawn barrel | 0.49 m | 0.01 m |

After these I made the drawn barrel follow a little softer (18 for 25 a second), because it trembled slightly: by the test at most 9 cm deep now, before 40 or more. Its steps are about as even as before, not better.

**Measured again in the page on Cinder Foundry (12:55 UTC 12-29; 65 ms each way, 60 pictures a second, 25 walks into its barrels a run).** cb7ad5582 wasn't right yet: the drawn barrel twitched. `wip/barrel-give` is 390d6bc75 now.

| | without | cb7ad5582 | 390d6bc75, run 1 | run 2 |
|---|---|---|---|---|
| deepest inside the drawn barrel | 44 cm | 7 cm | 12 cm | 9 cm |
| walks deeper than 15 cm | 20 of 24 | 0 | 0 | 0 of 24 |
| put right by more than 10 cm | 619 | 50 | 54 | 55 |

- *Why it twitched:* a barrel that tipped over and jams at a wall stands still in the match; the player's own steps guess with each new row that it slides along the wall, up to 0.8 m one way, then the other. The drawing followed each guess.
- *Now* the drawing follows a push away from the player at once (25 a second again), and goes toward them or sideways at 1.2 m/s at most, unless the match itself moves it so. The steps are unchanged.
- *Trembling* (one way in a picture and back in the next, the shorter of the two): at most 3 cm in run 1, 5 cm once in run 2; about one a second of jamming, not a steady shake. The same measure without a page, 100 walks: at 67 ms each way 6.5 cm at most and 11 walks over 3 cm with cb7ad5582, none over 3 cm with the first version of the cure (rate 18; that table wasn't repeated at 25). The page's cb7ad5582 run counted differently (the longer of the two steps, up to 16 cm), so it isn't in the table.
- *Tried and dropped:* stopping a tipped barrel at the wall in the player's steps; their corrections doubled (100 to 192).
- Two new tests, both fail on cb7ad5582. 94 neighbouring tests pass, types clean. The browser flows weren't repeated for this drawing change.

**What it does not do:**
- All corrections together hardly fall in the page (263 → 241): they get small, they don't go away. A tipping barrel is still the match's alone.
- At low frame rates it helps less. Inputs by 2 or 3 at a time (30 or 20 pictures a second): over 10 cm 2,093 → 149 and 2,076 → 187; by 4 and 6: 2,053 → 483 and 1,796 → 350. By 4 there was one walk with two ticks 11 cm deep in a barrel, out of it again after. In the page at 10 pictures a second (7 walks) no gain: 31 → 30. Likely reason, not proven: the match pushes a barrel once a tick however many steps the player made in it. Mending that changes the match; not touched.

**Cost**, a tick near barrels, two runs each: no delay 0.104 → 0.111 and 0.118 → 0.114 ms, 67 ms 0.397 → 0.412 and 0.410 → 0.394, 133 ms 0.687 → 0.683 and 0.723 → 0.722. The largest rise is 0.015 ms; your limit was 0.1.

**The match is unchanged:** four whole 32-bot matches (Cinder Foundry twice, M4 Outpost, St. Jasper's) bit for bit as on `wip/barrel-round`. `barrelGive.test.ts`, 4 tests; without it the jump and picture figures they compare with are the old ones. The two-seat test caught a real mistake of mine: the first player's barrel wasn't put back after the second one's step. 1,577 neighbouring tests pass; the two that fail (`content:check`, prebuilt atlas) fail the same without it, from my linked older public folder. Types clean.

**Browser flows** on a page of this branch: `outpost`, `splitscreen6` pass, `physicsfx` passes (36 checks) with GitHub's waits (`CI=1`, three times as long). With the short waits it timed out twice before its first check: this machine takes 59 to 70 s to load Canyon with the change on or off, the flow waits 60. The page was built before the softer following; for the flows that one number was put into the built file.
