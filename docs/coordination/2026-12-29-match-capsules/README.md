# MATCH-CAPSULES: the match's step with the players' capsules switched on

St. Jasper's, 32v32 CTF, 64 bots, Node, on 31962dcbe. Read-only: nothing in the match is changed. My machine is not the owner's: read the shares.

**In short:** it is a tie without a right answer. With the capsules on, the engine keeps its tree of shapes in another order, and where two shapes answer equally well it names the other one. The order can't be kept, and neither answer is the right one. It would save about half of the step, and with a second small change more. Both would change matches in the third digit after the point and then, as bots do, in everything after. So it needs the scorecard on both sides before it goes in.

## What differs

I wrote down every question the match asks the physics world, with its answer, today and with the capsules on, and looked for the first one answered differently. Five matches (seeds 5, 11, 23, 47, 61), 2,400 ticks each.

**First, only names.** The question behind what I reported as tick 895 (917 counted from the start of this run) is a round's ray to a wall (`match.ts` `raycastNormal`). It strikes where a wall and the floor slab above it end in one plane: wall x 44 to 44.5, y 0 to 4; slab x 44 to 60, y 3.5 to 4. Same distance to the last digit, same facing, another box named. I looked up six such pairs: always a wall and a slab like this. In these pairs both boxes have no material or thickness of their own, so the round does the same with either.

**Then, places.** Leaving names out, the first answer that really differs:

| seed | capsules on | what |
| --- | --- | --- |
| 5 | tick 1956 | a player's step along a corner: 0.09 mm apart |
| 11 | tick 1169 | the same: 0.08 mm apart |
| 23 | tick 591 | a buggy against something: the same two contact directions, listed in the other order |
| 47 | none in 2,400 | |
| 61 | tick 692 | the buggy again, the same |

The largest I saw in a single step is 18 mm (seed 11, second change below). The engine's walk takes the shapes it touches one after the other, so at a corner the order decides how it slides. I did not look up which two shapes each corner is.

**Why the order can't be kept.** The buggy's contacts could be sorted by us. The walk and the rays are answered inside the engine, in the order of its tree, and we have no say in that. Today's order is no more right than the other: it follows from what was moved when.

## What it would save

One run each, 1,800 ticks after a warm-up:

| | step, ms a tick | whole tick, ms |
| --- | --- | --- |
| today (two runs) | 0.86, 0.90 | 5.97, 6.54 |
| 1. capsules on | 0.49, 0.50 | 4.40, 4.47 |
| 1 and 2, and the vehicles' own stand-ins on | 0.41 | 3.98 |

**2. A vehicle standing still is set down again every tick.** `setBoxTransform` for a vehicle at rest writes the place it already has: about 1,900 to 2,000 times in 1,800 ticks. `physics.ts` doesn't notice, and the world is stepped for it. With the check, about half of the steps are not needed at all (1,823 to 936). By itself it parts from today's match in the same way (three seeds of five in 2,400 ticks; seeds 47 and 61 stayed the same).

What is left then is mostly a driven vehicle's body, switched on and off again each tick for its own step: 846 of the 936 steps come after one. I have not tried anything there.

The whole tick falls by more than the step does. I have not looked into why, and it is one run each, so count on the step's figures only.

## What I would do

1 and 2 together, one change of its own, `physics.ts` and `match.ts` 2005. Then the scorecard and the usual counts, before and after. They part from today's match in the same way, so one scorecard answers for both.

## Built and counted (07:45 UTC 12-29): nothing outside the seeds' own spread

`wip/match-capsules` 9a10682c6, against 922d7c1b8. The tool counted falls, vehicles lost and the slowest hundredth in both copies; that is not in the branch.

**Time of a whole tick**, 32v32 Chaos CTF on St. Jasper's, seed 1, 300 s, one match at a time, sides taking turns:

| | before | after |
|---|---|---|
| mean, three runs | 5.04, 5.12, 4.99 ms | 4.33, 4.18, 4.04 ms |
| slowest hundredth | 9.39, 9.44, 9.17 | 9.61, 8.52, 7.83 |

Five seeds each, middle value: CTF 4.61 → 4.23, TDM 4.74 → 4.09; slowest hundredth 8.55 → 8.28 and 8.62 → 8.16. So 0.4 to 0.9 ms of the mean; the slowest
hundredth gains less, and in one run nothing. **Small matches gain nothing** (six runs each, turns, middle value): 16 bots 1.23 → 1.22, 0.89 → 0.96, 1.25 → 1.23;
48 bots on Iron Coast 1.73 → 1.78, each inside its runs' range.
The saving seen before (6 → 4 ms) was one run each with something else on the machine; these numbers replace it.

**32v32 on St. Jasper's, Chaos, 300 s**, middle value (spread between seeds, standard deviation, before):

| | CTF, 30 seeds | TDM, 5 seeds |
|---|---|---|
| kills | 615 → 622.5 (19) | 357 → 367 (20) |
| stuck recoveries | 171.5 → 172 (18) | 212 → 210 (23) |
| stops of 10 s or more, mean | 0.77 → 0.83 (1.8) | 20.8 → 19.4 (7.0) |
| of them meaning to move | 0 → 0 | 0 → 0 |
| vehicles lost | 6 → 5 (1.6) | 5 → 3 (1.7) |
| kills from a vehicle | 4 → 4 (2.9) | 2 → 1 (1.3) |
| falls out of the world | 0 → 0 | 0 → 0 |

**The scorecard**, 372 matches, 75 maps, two seeds: all 20 limits hold on both sides. A match, mean, with the 95 % range of the difference and how far
two seeds of one map lie apart: kills 92.3 → 92.1 (-1.0 to +0.8; 9.6), stuck 42.9 → 43.2 (-0.9 to +1.3; 11.7), falls 0.80 → 0.84 (-0.04 to +0.13; 0.19),
vehicles lost 0.58 → 0.57 (-0.07 to +0.06; 0.33), idle out of a fight 6.3 → 6.5 % (-0.05 to +0.43; 1.65).

**Four things stood out at first; each was played again on fresh seeds:**

| | first | fresh |
|---|---|---|
| CTF, St. Jasper's, matches with a flag taken / takes a match | 0 → 3 of 5 | 30 seeds: 0.70 → 0.90 a match (1.4) |
| CTF, St. Jasper's, kills | 607 → 628 (15 seeds, beyond chance by itself) | 616 → 609 (15 others) |
| Express Lobby, King of the Hill, bots stuck 10 s or more | 1 → 9 in two seeds | 2.60 → 2.85 a match (20 seeds; 3.4) |
| Iron Coast, TDM, route searches that found no way | few → 656, one match | 259 → 173 a match (20 seeds; 580) |

The scorecard's own tick time read 1.99 → 2.09 ms, but its sides ran an hour apart and the bots' thinking, which this doesn't touch, rose as much; the small matches above,
taking turns, are the fair comparison. With some sixty numbers looked at, two or three fall outside a 95 % range by chance
(Elimination's kills +1.6, Hostage's stuck -3.9, coverage -0.2 points): not played again.

**Host and page** agree as before (both ways, to four digits): rides on four maps, two vehicles each, 0 to 4 corrections, worst 0.05 m; walks on two maps 0. On M4 Outpost pushing
a loose barrel has the page put right often, today too (48 walks: 11 with 335 corrections before, 9 with 351 after); without barrels none.

**Seen on the way, both sides alike:** on Express Lobby bots jam for 10 to 60 s at two places, near (11, 20, -3) and (-11, 36, -3).

**Not in it, next candidates:** the driven vehicle's body switched off and on each tick (846 of 936 steps), and vehicles' own probes (about 400 of 1,825 steps
moved a switched-off shape).
