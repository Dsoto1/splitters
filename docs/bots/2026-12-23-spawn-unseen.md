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

### Everybody in one tick

A new round (Bomb, Hostage Rescue, Elimination, Breakthrough, Fort Wars) brings everybody back within one tick; so does a match's start for people (bots in a match of 12 or more come in over 8 ticks).
All starts of one such tick together, median (most) of 26, two runs each, in ms:

| Match | today | with it |
|---|---|---|
| Iron Maw, Deathmatch, 64 | 9.9 (20.7), 12.3 (20.7) | **30.4 (48.3), 33.3 (59.6)** |
| The Spillway, Deathmatch, 64 | 8.7 (13.5), 16.5 (22.0) | **23.8 (53.7), 28.4 (51.2)** |
| Iron Maw, Deathmatch, 32 | 2.0 (3.1), 1.7 (2.8) | 1.9 (3.6), 1.6 (2.4) |
| Iron Maw, Deathmatch, 16 | 0.8 (2.3), 0.7 (2.0) | 0.8 (2.5), 0.8 (1.4) |
| Iron Maw, Bomb, 64 | 2.5 (3.5), 2.1 (4.8) | 2.4 (4.2), 2.0 (4.8) |
| Iron Coast, Breakthrough, 64 | 2.9 (11.4), 2.7 (4.3) | 2.7 (5.2), 2.3 (4.4) |
| Iron Maw, Fort Wars, 64 | 1.7 (3.1), 1.9 (3.6) | 1.7 (3.3), 2.5 (3.6) |
| Capitol Mall, Elimination, 32 | 0.7 (1.4), 1.3 (2.7) | 0.8 (2.7), 0.8 (1.3) |

- **No mode with rounds gets longer, and Deathmatch with 32 doesn't either.** Only a Deathmatch of about 64 **people** starting together does: one tick of 25 to 35 ms, at most 60, where 16.7 are meant. It comes once,
  as the match begins. (The probe puts 64 bots in at once to stand for the people; between 32 and 64 nothing was measured.)
- With 64 bots in Deathmatch, coming in over 8 ticks, the longest of the 40 ticks after goes from 6 to 7 up to about 10 ms on Iron Maw (most 14 → 25). On The Spillway the two runs without it differ too much (6 and 11) to say.
- The seconds run on a shared machine, one probe at a time; one of the runs without the change (The Spillway, second) was slowed by something else.

### Can 33 to 64 people start in one tick? (GPT's question; read and measured on main d776f57f8, 20:50 UTC)

**Yes, but only on a server somebody starts by hand and sets to more than its usual 16 people, and only when a match starts again on the same map.** (read in the code)

- A game hosted in a browser takes 10 guests (`BROWSER_HOST_MAX_GUESTS`), so never.
- A hand-started server takes 16 people unless `MAX_PLAYERS` (or Players → People at most) says more, up to 128. A map lets three times its start points in by itself: 64 fit in Deathmatch on seven maps
  (Iron Maw 128; Capitol Mall and Sunken Kingdom 84; Diamond Park and Norman Shores 72; Iron Tide and Riot Junction 69).
- **First match, and after a change of map:** everybody joins by a message of their own and is placed then, one by one (0.4 ms each, at most 3); the start of play places nobody.
- **The same map again** (an empty rotation after the scoreboard, or the admin's Restart): `startRound` places everybody in one tick. The countdown comes right after it, so nobody is moving yet.

Deathmatch, that one tick in ms, before (9d670cb84) → main. "First": the first restart in the process; "later": the median of restarts 3 to 25 (most):

| Map | People | first | later |
|---|---|---|---|
| Iron Maw | 32 | 4 → 5 | 2 → 3 (4 → 4) |
| | 40 | 11 → 23 | 5 → 8 (8 → 17) |
| | 48 | 17 → 23 | 5 → 15 (10 → 26) |
| | 56 | 12 → 25 | 7 → 20 (14 → 29) |
| | 64 | 14 → 28 | 7 → 23 (14 → 36) |
| Capitol Mall | 48 | 11 → 15 | 4 → 8 (11 → 13) |
| | 64 | 15 → 25 | 6 → 14 (10 → 27) |
| Sunken Kingdom | 48 | 7 → 21 | 6 → 12 (8 → 19) |
| | 64 | 10 → 27 | 6 → 17 (12 → 19) |
| Riot Junction | 48 | 7 → 10 | 4 → 6 (5 → 9) |
| | 64 | 19 → 23 | 6 → 14 (11 → 16) |

So from about 40 people on, one tick of 15 to 36 ms where 16.7 are meant, once a match, in front of the countdown. The first match has a tick of 15 to 30 ms of its own as play begins on three of these maps, with and without the change; that one isn't the starts and wasn't looked into.
One run a line on a shared machine, no network and no snapshots in it.

## The 368 matches

On the play round's 9d670cb84 with this alone (68d77a35d), beside a control (16:58 UTC): **all 20 limits hold in both.** This suite has **no Deathmatch**, the mode the rule is for: it shows that the other modes stay well, not that
Deathmatch does (that is the table above).

- 338 of the 368 matches have the same kills, deaths after a start and stuck time as the control's; 30 differ (12 Team Deathmatch, 8 Capture the Flag, 8 King of the Hill, 2 Elimination).
- Control → this: kills a minute 30.1 → 30.0, stuck 1.33 → 1.34 a bot-minute, deaths just after a start 1.3 % in both, captures 1.2 → 1.1 a match, hill held 67.1 → 67.0 %.
- Elimination on Erosion went the wrong way in both of its matches (70 → 79 and 67 → 77 deaths just after a start). Two matches can't tell that from chance; the next section can.

## Elimination on Erosion: real with 16 players, gone at the map's own size

Erosion is made for 4 to 12 players and has 12 start points; the report plays it with 16. Same two commits, 64 pairs each on fresh seeds (3 to 66), 180 s, today → with it, ± twice the standard error:

| Players | killed within 5 s of a start, a match | of all starts |
|---|---|---|
| 8 | 55.7 → 55.3 (-0.4 ± 0.8) | 36.8 → 36.8 % (+0.1 ± 0.5) |
| 12 | 92.2 → 92.4 (+0.2 ± 1.5) | 42.3 → 42.1 % (-0.2 ± 0.6) |
| 16 | 111.4 → 119.8 (+8.4 ± 2.6) | 40.0 → 42.8 % (+2.8 ± 1.0) |

- The lead's own runs say the same: no difference with 12 (40 pairs), worse with 16 (32 pairs). With 16 the old choice put 30 % of starts within 3 m of an enemy, the new one none: the sides start apart
  and shoot across an open square ([2026-12-23-erosion-starts](2026-12-23-erosion-starts/)).
- The seven other maps that offer Elimination: 42 pairs, **all 42 the same**, start for start.
- About 4 in 10 starts on Erosion end within 5 s with or without the change. That is a matter of its own.

Scripts: [pairs.py](2026-12-23-spawn-unseen/pairs.py) and [pace.py](2026-12-23-spawn-unseen/pace.py) (the tables), [cost.ts](2026-12-23-spawn-unseen/cost.ts), [round.ts](2026-12-23-spawn-unseen/round.ts) (everybody in one tick), [start64.ts](2026-12-23-spawn-unseen/start64.ts) (people), and
[measuring.patch](2026-12-23-spawn-unseen/measuring.patch) (the switch `SPAWN_LOOK=off` and the counters, on `proto/dm-starts` 8cebfc0a3).
