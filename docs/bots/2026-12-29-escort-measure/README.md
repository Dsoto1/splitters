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

**On the kit swap a side with the plan stands closer** than on main, on all twelve seeds: mean 11.9 against 9.1, and 8.8
of the attackers within 10 m of the carrier against 5.3. The cause isn't looked into; the heap without the plan is the same on both.

`crowds.mts` counts all of this (and the same by goals: 28 without, about 4 with).
