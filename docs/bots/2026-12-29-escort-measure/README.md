# The escort plan's spread, measured so that a seed doesn't decide it

29 December 2026, weapons session, the lead's order of 07:01 UTC, on main 839a512d3. `ctfParts.test.ts`, last case: St. Jasper's, the
largest number of a side within 10 m of one of them, 6 to 20 s after it takes the flag, with the plan (`ctfParts.ts`) and without.

**What was wrong with it.** Both arms are the same match up to the taking (checked, every seed), so the noise comes after it, from two things:
- the fight: who falls and starts afresh where differs from the first shot on;
- after 40 s of play the side isn't at the flag, as the test's name has it, but strewn along the road: the carrier was 71 to 235 m
  from it (seeds 1 to 3), and where nobody stands together there is no heap to undo.

**Now:** the attackers stand at the enemy flag as it is taken, and the other side is taken out of the match. They walk the real map by
their real goals. Largest crowd, bots, the range over the seeds:

| | seeds | without the plan | with it | with / without, lowest to highest |
|---|---|---|---|---|
| main | 1 to 12 | 27.6 to 28.8 | 7.2 to 10.0 (mean 9.1) | 0.25 to 0.36 |
| main, Chaos | 1 to 3 | 28.0 to 28.2 | 8.1 to 9.2 | 0.29 to 0.33 |
| main, Medieval | 1 to 3 | 27.9 to 28.0 | 8.8 to 9.5 | 0.31 to 0.34 |
| `wip/kit-swap-2-20261229` dd4baeae5 | 1 to 12 | 27.7 to 28.8 | 10.0 to 13.9 (mean 11.9) | 0.35 to 0.50 |

No overlap anywhere. With the plan off in both arms the test is red (27.6 against a limit of 20.7). The limit stays "under 0.75 of
the one without", about halfway between the highest with the plan (0.50) and none (1.0). The case takes about half the time it did.

**In a fight the plan gains less than the old seed said.** Seed 1 gave 0.39. From the flag with the enemy there, seeds 1 to 12: 0.74 of
the crowd without it on the whole (9.9 to 7.3 bots), 0.46 to 1.25 by seed, three of twelve no better; lane A's twelve from 40 s of play: 0.77. So
about a quarter less, not three fifths; the enemy already breaks the heap up. The test shows that the plan spreads a side, not how
much of it a fight leaves.

**The tighter side on `wip/kit-swap-2-20261229` isn't the swap: Tide's flag moved.** That branch also carries St. Jasper's map steps 94
to 126. Step 112 (fcd321622) moves `flag_2937` from (134.0, -7.9), in the open, to (128, 16), the middle of Marchbank gym's
court. The way home then leaves by the gym's west door at (108.4, 16), where the walkable strip is 0.2 m wide (0.7 m at x 108.8): one bot
at a time. Largest crowd with the plan, seeds 1 to 12:

| | lowest to highest | mean | within 10 m of the carrier |
|---|---|---|---|
| ec954bde3, the branch's base | 7.2 to 10.0 | 9.1 | 5.3 |
| all of the swap's pieces, the base's map file | the same, tick for tick in every count | 9.1 | 5.3 |
| the map work without the swap (042f8cfde) | 10.3 to 12.6 | 11.6 | 8.2 |
| the swap's code, the map before step 112 | 7.1 to 10.5 | 8.7 | 5.7 |
| the same, with step 112 | 9.1 to 12.8 | 11.1 | 8.0 |
| the whole branch (dd4baeae5) | 10.0 to 13.9 | 11.9 | 8.8 |
| the whole branch, only the flag back where it was | 7.4 to 9.9 | 8.9 | 6.0 |

Three flag maps with the most swapped pieces, map files unchanged, base and swap, seeds 1 to 12, mean: Capitol Mall (273 pieces) 6.95 and
7.07, Norman Shores (191) 12.83 and 12.76, Flatpack Depot (166) 13.59 and 13.53. No change there either.

`crowds.mts` counts all of this (and the same by goals: 28 without, about 4 with).

**Corrected (lane A, 08:02 UTC 12-29): the door is not the cause.** With the way through it widened (0.9 m of walkable strip) the same measure over seeds 1 to 12 stays at 11.9. The flag stands inside a building, and the side starts from there.
