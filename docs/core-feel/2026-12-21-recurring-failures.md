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

### The fix (lead's option a, 12:21 UTC): `wip/fix-bot-inverter-pop`

Files: brain.ts and botMines.test.ts only.

**Step 1: the pop path.** Its own failing test comes first: 4d0dce9e4, a bot holding the Plasma Rifle hemmed in by enemy Inverters never pops one (8 of 8 left on main). The fix is d2088c28d:
- `canPop` takes projectile guns, unless their blast at the mine would reach the bot (splash + body + 0.5 m), so launchers are out.
- **A second cause in the same path:** the Railgun winds up for 24 ticks, and the pop pressed fire every other tick, so the wind-up went +1, −2 and never fired. In matches, bots stood "popping" with the magazine never dropping. The pop now holds the trigger for a gun that winds up. Its test, the Railgun hemmed in, fails on the old brain.ts.

**Measured.** The koth suite as the nightly plays it: 47 maps, seeds 1 and 2, 180 s, 94 matches each. Main 92a41eda5 against step 1:

| | main | step 1 |
|---|---|---|
| idle out of a fight (koth) | 8.0% (the nightly's 8.05) | **5.6%** (12-11..12-18 nights: 4.8–6.0) |
| 10 s+ idle spells a match | 5.3 | 2.1 |
| frozen | 2.2% | 1.2% |
| stuck a bot-minute | 1.92 | 1.80 |
| kills a minute | 41.2 | 42.8 |

| Map | main | step 1 | 12-18 nightly |
|---|---|---|---|
| halcyon_station | 50.8 | 17.8 | 7.0 |
| twin_spires | 42.9 | 7.7 | 3.1 |
| serene_city | 22.1 | 10.6 | 3.4 |
| express_lobby | 52.6 | 38.3 | 30.5 |
| coldwater_gulch | 15.1 | 4.6 | 1.6 |
| fernwood_moon | 18.6 | 5.5 | 4.7 |
| undergate_transit | 22.2 | 11.5 | 9.0 |

**Step 2: going round, tried and not shipped.** Kept on `proto/bot-inverter-round-b`, never merges.
- It had its own failing test: an own-side Inverter in open ground; the bot stood, then shot it.
- `roundMine` goes off its way, the side away from the mine first. The way must be clear of known mines and traps, with ground there and no wall within 1.2 m.
- It is used both by the route check and by the step guard that refuses any step onto a known Inverter. That guard is the weapons session's point (i), brain.ts ~3835: a teammate's nudge toward a mine held bots there.
- halcyon seed 1: hazard idle 26.9% (main), 9.0% (step 1), 3.7% (step 2).

On the whole suite, step 2 against step 1:

| Measure | Step 1 | Step 2 |
|---|---|---|
| Idle out of a fight | 5.6% | 5.4% |
| 10 s+ spells a match | 2.1 | 1.7 |
| Stuck a bot-minute | 1.80 | 1.89 |
| Think | 0.75 ms | 0.78 ms |

Per map it is mixed (halcyon 17.1, undergate 14.7, express 30.8, fernwood 9.8). No better than step 1 beyond noise, and the maps over 8% stay over, so step 1 ships alone (as agreed with the lead).

**What is left on halcyon.** Bots stand within 1–2 m of their own side's Inverters, with 6–9 of them down round the hill at once (considerInverter lays them while holding). A Plasma Rifle can't pop one that close without its blast reaching the bot. That is how many Inverters get laid, the weapons session's area, not the pop. Evidence only.

