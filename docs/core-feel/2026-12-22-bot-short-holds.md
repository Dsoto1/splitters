# BOT-SHORT-HOLDS: why bots put special guns away before they are up (2026-12-22, lane B weapons; evidence only)

Main 20dff45d2 + BOT-MELEE-SEMI (corefeel2 d625dc166). Probe and data: `proto/bot-gun-choice` 096662ccf
(`packages/shared/scripts/short-holds.ts`, `docs/core-feel/2026-12-22-bot-gun-choice/short*`). No bot code changed.
The 7 random-gun maps, first mode, seeds 1-2, 120 s each: 24,559 bot-seconds. A hold is **short** when the bot's own choice ends it
before the gun's raise time is over. "Special" is the special and explosive guns. The probe's copy of the choice rule
gave the bot's own answer on every one of its 391,957 weighings.

## 1. Which rule changes its mind

Special guns: 745 of 1,545 holds are short. They are two different things.

**476 are spawns, not a change of mind.** A new life starts with the last gun of its loadout in hand, already up. The bot weighs its
guns and takes the pistol about 3 ticks later. This is what made the first count look so bad: Bubble Blaster 83 short of 83 at spawn but
3 of 7 when the bot chose it; Goo Gun 79 of 79 and 8 of 18; Flak 94 of 94 and 14 of 49.

**269 are a real change of mind,** of 911 the bot chose (30%). **The cause is the score by distance:** put the distance back to what it was
at the draw and the bot keeps the gun in 254 of 269 (94%). Putting back the target's health and armour, or the magazines, keeps none.

| Why the distance moved | Holds |
|---|---|
| Another target | 123 |
| Same target, nearer or further | 99 |
| An enemy found | 33 |
| The enemy lost | 12 |
| Other | 2 |

- 186 of the 269 are the enemy getting closer: 7 m at the draw, 3.9 m at the drop (medians). 85 are inside the gun's own blast by then,
  mostly the Swarm and Blast Rockets.
- 208 go straight back to the gun they had.
- A pickup never put a gun in a bot's hand here; a new gun in the bag coincided with 17. The choice has no role in it.
- Holding a gun is worth +0.15 in the score. The gap at the drop is wider: 0.32 at the median.

## 2. What it costs

| Bot-seconds | In hand | Raising | Raising with an enemy in sight |
|---|---|---|---|
| Special | 3,809 | 380 (10.0%) | 237 |
| Ordinary | 20,650 | 609 (2.9%) | 368 |
| Melee | 101 | 31 (30.5%) | 28 |

"In sight" is a living enemy within 30 m with a clear line. All raising, wanted swaps included, is 1,019 s (4.1% of bot time).
The short holds the bots chose (434, every class) cost **167 s, 0.7% of bot time**: 67 s in hand and 100 s raising the next gun. 384 of the 434 had an enemy in sight.

| Map | Special guns chosen, then dropped | Special: seconds raising | with an enemy in sight | Ordinary: seconds raising | with an enemy in sight |
|---|---|---|---|---|---|
| Erosion | 174 of 369 (47%) | 108 (36.8% of its time in hand) | 108 | 187 (8.6%) | 187 |
| Cinder Foundry | 47 of 242 (19%) | 101 (12.9%) | 59 | 103 (3.8%) | 72 |
| Pantry Raid | 27 of 126 (21%) | 54 (12.6%) | 24 | 62 (2.7%) | 29 |
| Flatpack Depot | 17 of 107 (16%) | 57 (5.6%) | 24 | 68 (1.9%) | 23 |
| Neon Galleria | 2 of 39 | 32 (6.4%) | 15 | 87 (2.8%) | 37 |
| Grand Marquee | 2 of 22 | 19 (5.0%) | 7 | 71 (2.1%) | 21 |
| Primeval Park | 0 of 6 | 9 (2.2%) | 0 | 31 (0.9%) | 0 |

**Erosion is most of it:** its short chosen holds cost 96 of the 167 s, 3.8% of bot time there. It is a crowded free-for-all with an enemy
always near. Five other maps (Apex Ring, Atomic Court, Backwoods, Blackout, Breakyard; one seed): 1 of 16 special and 1 of 126 ordinary.

## 3. Is it new?

No. Special guns chosen, then dropped before they were up:

| Build | The 7 maps, seeds 1-2 | Erosion, seeds 3-6 | Cinder, Pantry and Flatpack, seeds 3-6 |
|---|---|---|---|
| 9cb65cde1 (4 December) | 510 of 1,205 (42%) | not run | not run |
| f13c87222 (19 December) | 203 of 891 (23%) | 32% | 18% |
| d7f1f73d4 (weapon bands, the next commit) | not run | 35% | 18% |
| 20dff45d2 (main) | not run | 48% | not run |
| Main + BOT-MELEE-SEMI | 269 of 911 (30%) | 48% | 18% |

It was worse on 4 December. **Erosion alone rose, 35% to 48%, between 19 and 21 December.** Neither the melee fix nor d2088c28d (the wind-up
trigger change: the same counts as its parent, seed for seed) did it. The commit is not found; that stretch also holds the hole-edge, give-way floor and cover changes.

## 4. A hold-on rule, on paper

**Not promising as "once drawn, keep it until it is up".**
- The most it could win back is the 0.7% (3.8% on Erosion), and less in practice: the bot waits out the draw with a worse gun for the distance.
- In 85 of the 269 it would keep an explosive in hand inside its own blast.
- The gun is dropped 39% of the way through its draw (median), so most of the wait is still to come.

A wider margin while a gun is coming up (0.3 instead of 0.15) is the gentler form: at the drop, 129 of the 269 were under it. It would need the blast case let through.
These are counts at the moment of the drop, not a simulation of the rule.

## Recommendation

**Leave it.** It is old, small outside Erosion, and mostly the bot answering an enemy who has come close. If Erosion's bots look fidgety
in play, try the wider margin there first, measured on damage and kills, not on hold length. The spawn swaps are a loadout matter
(which gun a life starts with in hand) and only the bots' first moment.
