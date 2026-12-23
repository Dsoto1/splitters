# Starts at a point nobody had looked at (SPAWN-UNSEEN): the repair, measured

Lane B's weapons session, 23 December 2026. Branch `wip/fix-spawn-unseen` 2205c650f (`spawns.ts` only, failing tests first). Where it comes from:
[2026-12-23-dm-starts.md](2026-12-23-dm-starts.md).

**It does what it says: no start at an unlooked point any more. Deaths within 5 s fall by more than half on Ironworks. It clearly helps on Ironworks and Crossroads, does nothing where the points in front
were all looked at before, and doesn't help on Halcyon Station. Fights are a fifth slower on Ironworks, 6 % on Crossroads. The 368 matches hold all 20 limits.
Recommendation: take it. It waits for the owner's word (slower fights on Ironworks are the price).**

## The rule

As before, the best eight points are looked at (up to four enemies' lines of sight each) and one in sight loses 35 a watcher. New: while a point in
front hasn't been looked at, it is looked at too, and the list sorted again. No weight changed, no random number more or fewer.

## Deathmatch, whole matches with Quick Play's setup, bots only, today → with it

| Map | matches | killed within 5 s of a start | a match | share of kills | kills a minute, mean of the matches | nearest enemy at a start, on foot |
|---|---|---|---|---|---|---|
| Ironworks | 12 | 238 → 95 | -11.9 ± 3.4 | 12.7 → 5.5 % | 26.4 → 21.4 (-5.0 ± 1.2) | 8 → 19 m |
| Crossroads | 12 | 272 → 151 | -10.1 ± 4.7 | 9.7 → 5.6 % | 34.6 → 32.4 (-2.2 ± 1.7) | 17 → 20 m |
| St. Jasper's | 12 | 48 → 29 | -1.6 ± 2.0 | 1.4 → 0.9 % | 29.0 → 28.3 (-0.7 ± 1.4) | 45 → 48 m |
| Halcyon Station | 12 | 153 → 183 | +2.5 ± 3.2 | 5.7 → 6.8 % | 27.5 → 27.4 (-0.1 ± 0.9) | 15 → 16 m |
| Bunker Cross, Sandsweep | 3 each | 76 → 76 | the same matches | | the same | the same |

± is twice the standard error of the paired difference. The four maps have nine more seeds than the first eighteen matches.

- **Starts at a point nobody had looked at:** 21 % → none (788 of 3,764 before).
- **Halcyon Station** doesn't get better. In seeds 4 to 12 starts in an enemy's sight there (within 50 m) fell from 15 to
  8 %, deaths within 5 s didn't fall. The nearest enemy stands 12 m off at half of all starts, with it and without. That the rule can't help where
  enemies are that close is my reading, not shown; the rise itself is inside the scatter.
- **Slower fights:** clearly on Ironworks (slower in all 12 matches, a fifth) and a little on Crossroads (6 %). Counted out, the quick deaths that no
  longer happen are about 2.0 of the 5.0 kills a minute Ironworks loses and 1.5 of Crossroads' 2.2; the rest is the longer way to the fight.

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

On the play round's 9d670cb84 with this alone (68d77a35d), beside a control (16:58 UTC): **all 20 limits hold in both.** This suite has **no Deathmatch**, the mode the rule is for: it shows that the other modes stay well, not that
Deathmatch does (that is the table above).

- 338 of the 368 matches have the same kills, deaths after a start and stuck time as the control's; 30 differ (12 Team Deathmatch, 8 Capture the Flag, 8 King of the Hill, 2 Elimination).
- Control → this: kills a minute 30.1 → 30.0, stuck 1.33 → 1.34 a bot-minute, deaths just after a start 1.3 % in both, captures 1.2 → 1.1 a match, hill held 67.1 → 67.0 %.
- **Elimination on Erosion went the wrong way in both of its matches:** 70 → 79 and 67 → 77 deaths just after a start (all Elimination: 15.4 → 17.5 %). SIDESTEP-EDGE, which doesn't touch starts, moved the same figure to 17.1 %, so two matches can't
  tell this from chance.

Scripts: [pairs.py](2026-12-23-spawn-unseen/pairs.py) and [pace.py](2026-12-23-spawn-unseen/pace.py) (the tables), [cost.ts](2026-12-23-spawn-unseen/cost.ts), and
[measuring.patch](2026-12-23-spawn-unseen/measuring.patch) (the switch `SPAWN_LOOK=off` and the counters, on `proto/dm-starts` 8cebfc0a3).
