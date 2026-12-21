# Recurring failures, lane B (RECURRING-B), 2026-12-21

The core-feel session. The lead's order of 12:10 UTC. Lane A's flows get evidence only.

## 1. NIGHTLY-KOTH-IDLE: the nightly bots-scorecard red

### What fails

The nightly's `bots-scorecard` fails on "core.koth: idle out of a fight", over the 8.00% limit:

| Night | Commit | Result |
|---|---|---|
| 12-19 | 01dd9f772 | 8.22% |
| 12-20 | 280252986 | 8.26% |
| 12-21 | 92a41eda5 | 8.05% |

The nights 12-11 to 12-18 read 4.8–6.0%. A scorecard failure stops the night's e2e shards (stop-on-failure), so the nightly flake list is cut short too.

### Drift, not noise

It is drift. The bot report is deterministic, and on my machine it gives the nightly's per-map numbers exactly: `pnpm bot-report halcyon_station twin_spires --mode=core.koth --seeds=1,2 --seconds=180`, about 40 s.

Idle out of a fight, before and after:

| Map | dba6f4c16 (12-18 nightly) | 01dd9f772 (12-19 nightly) |
|---|---|---|
| halcyon_station | 7.0% | 54.6% |
| twin_spires | 3.1% | 39.6% |

### Bisect

The bisect ran `git bisect --first-parent dba6f4c16..01dd9f772`, on halcyon_station, failing over 25%:

| Commit | Idle |
|---|---|
| 3930f828b | 7.0% |
| 19d2cd940 | 7.0% |
| a3d9befc2 | 7.0% |
| 7a6df0c22 | 7.0% |
| **cc63bfb28** | **54.6%** |

**The first bad landing is cc63bfb28, `Train: merge wip/group1-rolls`** (the weapons session, lane B).

Inside it:

| Change | halcyon | twin_spires |
|---|---|---|
| The Lumen aim change (bots/aim.ts) reverted | 54.6% | 39.6% (no change) |
| **"inverter" taken out of the Sci-fi and Chaos sets' grenades** (weaponSets.generated.ts as of 7a6df0c22) | **7.0%** | **3.1%** |

So the cause is the Gravity Inverter as a spawn grenade in Sci-fi and Chaos. halcyon_station and twin_spires play Sci-fi.

### Mechanism (halcyon_station, seed 1)

The idle comes from `hazard`:
- 26.9% of alive time;
- 24 of the 28 idle spells of 10 s or more;
- the longest is 48 s, three bots at once, by (3, 0, -3), on the hill at (4, -1).

1. Bots lay Inverters near the hill (considerInverter, while holding it).
2. Bots that know of one stop in front of it (brain.ts ~3709: `hazardAhead`, `moveYaw = null`, doing `hazard`). Their way out is to shoot it (`popPlan`), but only `if (… && this.canPop(view))`.
3. `canPop` (brain.ts ~7859) accepts only `held.def.kind === 'hitscan'`. Its own comment says "a hitscan or projectile weapon, not a melee one or a launcher", and projectiles do pop mines in the sim (match.ts ~5464, Match.shootMines).
4. The Sci-fi set's main gun is the Plasma Rifle, a projectile: 31 of the match's kills. A bot holding it can't pop, so it stands until the mine goes or it dies.

### Experiment, not a fix

I let `canPop` take any non-melee gun, in a scratch worktree, and changed nothing else:

| Map | Before | With the change |
|---|---|---|
| halcyon_station | 54.6% | 17.5% |
| twin_spires | 39.6% | 8.1% |

On halcyon seed 1, `hazard` idle went from 26.9% to 9.0%, and the 10 s+ spells from 28 to 1 (longest 11 s).

The rest is the bot stopping in front of a known mine rather than stepping round it: its own side's mine waits OWN_MINE_WAIT (4 s), and a pop can miss. So this is the main cause, but not all of it.

### Open, for the lead

- The fix is a bot-behaviour change in brain.ts (canPop for projectile guns, launchers excluded; possibly stepping round a known mine rather than standing). That is the weapons session's code (bot-inverter, group1-rolls).
- The limit (8.00%) and the seeds stay as they are.
- Before any fix: a failing reproduction (the koth bot report, or a unit with a planted inverter ahead and a projectile gun).
