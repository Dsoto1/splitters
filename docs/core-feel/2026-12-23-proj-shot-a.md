# CQ01-PROJ-SHOT: arm A, bots hear the new shots (lane B weapons, 23 December)

The branch as built: a gun that launches sends its `shot`, and bots hear it. Held to [B0](2026-12-23-proj-shot-b0.md).
Bots only: nothing here says how a person feels it.

**A passes.** All 20 limits of the scorecard hold and none is near its edge. Every match without a launcher's fire is
the same to the last tick. In all seven modes a loss of kills of 10 % or more is ruled out, and so is one of captures.

## What was played

| | |
|---|---|
| Pin | `proto/proj-shot-arm-a` 04f7add45 = the branch at 6aea3d870 and five measuring commits (B0's four, and the switch arm T used). `PROJ_SHOT_ARM=A`. AS-B4-DEAL is not in it. |
| Trees | `packages/shared` 42caffc86, `maps` 77e564f9b (B0's), `content` 97e06c042 (B0's: 5f4e749cd) |
| Content | Three lines differ from B0, nothing else: `heard` in `tank_cannon`, `mount_rockets` (1.6: 72 m) and `speeder_guns` (1: 45 m) |
| The nightly's list | `bot-report --suite=all --seeds=1,2 --seconds=180`, 368 matches in 28 parts (`--shard=k/28`) |
| Capture the Flag besides | `bot-report --suite=ctf --seeds=3,4,5,6,7,8 --seconds=180`, 228 matches in 24 parts |
| Hostage and Forts besides | `--suite=hostage` and `--suite=forts`, `--seeds=3,4,5,6,7,8 --seconds=180`, 30 and 12 matches, on both builds (B0's: `proto/proj-shot-b0`, its code unchanged since B0). Added because both were open after seeds 1 and 2; no more seeds after these. |
| Bots | Normal, no switch off, as the nightly run |
| Judged with | `bot-report --judge=` (the limits, `bot-limits.json`); `compare.py A` in B0's folder (match against match, 95 % intervals) |

One line a match: [a.marks.json](2026-12-23-proj-shot-a/a.marks.json). By name, the matches that stayed the same and those
that did not: [matches.md](2026-12-23-proj-shot-a/matches.md).

## The same, and not the same

| | matches | the same tick for tick |
|---|---|---|
| No launcher fired, the nightly's list | 130 | 130 |
| No launcher fired, Capture the Flag seeds 3 to 8 | 51 | 51 |
| A launcher fired, the nightly's list | 238 | 14 |
| A launcher fired, Capture the Flag seeds 3 to 8 | 177 | 5 |

**The control, on A's own code:** the same checkout (`proto/proj-shot-arm-a` 04f7add45) with `PROJ_SHOT_ARM=T`,
`bot-report --suite=all --seeds=1,2 --seconds=180` in 28 parts, held to B0's marks with `compare.py T`. The switch leaves out
only what bots take from the new shots: the noise, and the mark that the shooter has just fired. **368 of 368 are the same tick
for tick**, and in every other number but the shot counters. ([t-same-code.marks.json](2026-12-23-proj-shot-a/t-same-code.marks.json))

So in these 368 matches every difference between A and B0 comes from bots hearing the shots and from the shooter being given away by them. A's code
and content differ from B0's in more than that: the shots themselves, and the three `heard` lines. With the switch at T none of it
moves a match. The three lines say how far those shots are heard, so they are part of the hearing. (The first arm T, on the
older dc3d00cff, gave 368 of 368 too.) The control was not played on seeds 3 to 8.

## Against B0

| Mode | matches | measure | B0 | A | 95 % interval | |
|---|---|---|---|---|---|---|
| Capture the Flag | 304 | kills a minute | 35.77 | 35.94 | -0.6 to +1.5 % | held |
| Capture the Flag | 304 | captures a match | 1.18 | 1.24 | -4.3 to +13.7 % | held (limit 0.45) |
| King of the Hill | 94 | kills a minute | 41.07 | 41.83 | +0.4 to +3.3 % | held |
| Team Deathmatch | 146 | kills a minute | 24.46 | 23.99 | -3.6 to -0.2 % | held |
| Bomb | 22 | kills a minute | 8.39 | 8.08 | -9.5 to +1.9 % | held, just |
| Elimination | 16 | kills a minute | 14.62 | 14.35 | -8.0 to +4.3 % | held |
| Hostage | 40 | kills a minute | 9.92 | 9.78 | -5.6 to +2.7 % | held |
| Forts | 16 | kills a minute | 2.23 | 2.17 | -8.9 to +3.3 % | held |

- **Team Deathmatch is a little down and King of the Hill a little up.** Small, both intervals leave out zero, both well inside the 10 %.
- **Captures** looked lower after seeds 1 and 2 (1.26 to 1.17). With seeds 3 to 8 they are not.
- **Hostage and Forts** were open after seeds 1 and 2 (-14.8 to +5.3 %, 10 matches; -35.5 to +11.5 %, 4 matches). Seeds 3 to 8 on
  their own: -4.8 to +4.1 % and -3.5 to +3.5 %. The table has all eight seeds. Forts stays the thinnest: 16 matches, two kills a minute.

In Hostage and Forts seeds 3 to 8, 29 of 42 matches had no launcher's fire and all 29 are the same tick for tick; of the other 13, 2 are.
These 42 are not in the tables above and below that count fire (their marks: `a-hostage-forts.marks.json`, `b0-hostage-forts.marks.json`).

## Matches with a mounted launcher

| | matches | kills a minute, B0 | A | 95 % interval |
|---|---|---|---|---|
| Any mounted launcher fired (in B0 or A) | 72 | 33.20 | 32.81 | -3.4 to +1.0 % |
| of these: a tank cannon or mounted rockets | 34 | 30.36 | 30.22 | -4.3 to +3.4 % |
| Launchers in the hand only | 343 | 30.78 | 30.96 | -0.7 to +1.9 % |

- In the nightly's list alone (43 matches) they had about 3.5 % fewer kills (-1.05 ± 0.88 a minute). With the 29 of the Capture
  the Flag seeds no difference is shown. The two sets are not the same modes, so this does not prove the first a
  fluke; it was never put down to the mounts, since hand launchers fire in many of these matches too.
- In matches with a tank or a hauler, bots still don't hear their launchers, so little change there is no proof that 72 m is
  harmless. That is MOUNT-EAR, an item of its own.

## The limits nearest their edge (the nightly's list)

| Limit | B0 | A | at |
|---|---|---|---|
| Bomb, idle out of a fight | 11.6 % | 11.9 % | at most 14 % |
| Hostage, idle out of a fight | 11.7 % | 12.2 % | at most 16 % |
| Team Deathmatch, idle out of a fight | 7.4 % | 7.7 % | at most 10 % |
| Capture the Flag, captures a match | 1.26 | 1.17 | at least 0.45 |

Seeds 3 to 8 of Capture the Flag, judged on their own, hold every limit that applies too.
