# Starts at a point nobody had looked at (SPAWN-UNSEEN): the repair, measured

Lane B's weapons session, 23 December 2026. Branch `wip/fix-spawn-unseen` 2205c650f (`spawns.ts` only, failing tests first). Where it comes from:
[2026-12-23-dm-starts.md](2026-12-23-dm-starts.md).

**It does what it says: no start at an unlooked point any more. It clearly helps on Ironworks and Crossroads, does nothing where the points in front
were all looked at before, and doesn't help on Halcyon Station. Fights come a little slower where it helps. The 368 matches with the 20 limits are
being played; until they are in, this isn't a recommendation to land.**

## The rule

As before, the best eight points are looked at (up to four enemies' lines of sight each) and one in sight loses 35 a watcher. New: while a point in
front hasn't been looked at, it is looked at too, and the list sorted again. No weight changed, no random number more or fewer.

## Deathmatch, whole matches with Quick Play's setup, bots only, today → with it

| Map | matches | killed within 5 s of a start | a match | share of kills | kills a minute |
|---|---|---|---|---|---|
| Crossroads | 3 | 55 → 24 | -10.3 ± 9.1 | 8.5 → 3.7 % | 32.1 → 30.8 |
| Ironworks | 3 | 29 → 11 | -6.0 ± 3.2 | 8.9 → 3.6 % | 18.4 → 14.3 |
| St. Jasper's | 3 | 15 → 7 | -2.7 ± 3.1 | 1.7 → 0.8 % | 29.3 → 27.9 |
| Bunker Cross, Sandsweep | 6 | 76 → 76 | the same matches | | the same |
| Halcyon Station | 12 | 153 → 183 | +2.5 ± 3.2 | 5.7 → 6.8 % | 27.4 → 27.3 |
| the first 18 (seeds 1 to 3) | 18 | 211 → 158 | -2.9 ± 2.7 | 5.6 → 4.4 % | 28.5 → 26.7 |

± is twice the standard error of the paired difference.

- **Starts at a point nobody had looked at:** 21 % → none (788 of 3,764 before).
- **Halcyon Station** has nine more seeds because its first three didn't get better. Starts in an enemy's sight there (within 50 m) fell from 15 to
  8 %, deaths within 5 s didn't fall. The nearest enemy stands 12 m off at half of all starts, with it and without. That the rule can't help where
  enemies are that close is my reading, not shown; the rise itself is inside the scatter.
- **Slower fights:** on Ironworks a start's nearest enemy is 27 m of walking away instead of 12, on Crossroads 21 instead of 17.

## Teams

- Team Deathmatch and Capture the Flag on Quick Play's maps, 33 matches: **every one the same**, kill for kill.
- Team Deathmatch where points are shared or few, 16 matches on six maps: 80 → 76 killed within 5 s (-0.2 ± 1.4 a match), kills 3340 → 3322.
  Eagle Spires 17 → 6; Ironworks 4 → 11 in four matches (+1.8 ± 3.1, inside the scatter); Breakyard 21 → 21; Capitol Mall and Sandfall Colosseum
  play the same matches.
- Capture the Flag with shared points only: no map in play has that.

## People as well as bots

The rule doesn't ask who starts. A test plays a real match with a person and a bot, eight far points in sight and one 6 m from the enemy that nobody
looked at: both got the near one before, neither does now.

## What it costs

64 players dead at once, eight starts a tick, on this shared machine while other work ran:

| Map and mode | rays a start, median (most) | a start, median (95 %) | a tick, median (most) |
|---|---|---|---|
| The Spillway, Deathmatch, 64 points | 32 (32) → 164 (232) | 0.11 (0.16) → 0.52 (0.76) ms | 0.9 (2.3) → 3.5 (6.1) ms |
| Iron Maw, Deathmatch, 97 points | 18 (29) → 60 (291) | 0.13 (0.20) → 0.32 (1.04) ms | 1.1 (2.6) → 1.5 (4.8) ms |
| Iron Maw, Iron Coast, Capitol Mall, Team Deathmatch | unchanged but for single starts | unchanged | unchanged |

A tick has 16.7 ms. The worst case needs a Deathmatch of 64 on a map with 64 or more points in sight of somebody.

## The 368 matches

Being played on the play round's 9d670cb84: its own control, SIDESTEP-EDGE alone, this alone.

Scripts: [pairs.py](2026-12-23-spawn-unseen/pairs.py) (the tables), [cost.ts](2026-12-23-spawn-unseen/cost.ts), and
[measuring.patch](2026-12-23-spawn-unseen/measuring.patch) (the switch `SPAWN_LOOK=off` and the counters, on `proto/dm-starts` 8cebfc0a3).
