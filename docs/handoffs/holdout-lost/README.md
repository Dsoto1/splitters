# HOLDOUT-LOST: soldiers that never reach the players (31 December 2026)

Base: `wip/holdout-a` 7f08e1bb1f, kind `soldiers`. `holdout-lost.patch`: `sim/match.ts`, `sim/zombies.ts` and two tests. Neither
`bots/brain.ts` nor nav nor a map is touched.

## Why

The trial of the plan comes out the same here: 22 of 51 lost on Frost Basin, 15 of 69 on Canyon (seeds 1 and 2, one and four bots).
All 53 lost ones on the six maps had the same cause, and it is neither a place nor a way:

1. **They had no orders.** Orders come from the encounter a soldier belongs to. A wave's soldier belongs to none, so it got no goal and
   wandered between the map's start points. Zombies have a line of their own: go for the nearest player.
2. **They slept.** An NPC that has seen nobody stops thinking when no player is within 70 m. Zombies are excepted, soldiers were
   not. 25 of the 53 stood like that for most of their last half minute, most of them on Canyon and Frost Basin, the two long maps.

With only those two mended, 7 of 280 were left (Halcyon Station 4, Frost Basin 2, Bunker Cross 1). With the third mended too, none of
508 in the plan's trial, but 10 of 172 with a person who never falls; those traced were all in a fight:

3. **They turned aside for noises** and dithered on the floor above the players (Halcyon).
4. **They were in a fight.** A soldier trading shots from cover at 15 to 30 m comes no nearer; the director took it away the moment it ducked.

| Map (seeds 1, 2; one and four bots) | Lost | asleep | came to within 16 m of a player at some time |
|---|---|---|---|
| Frost Basin | 22 of 51 | 9 | 32 |
| Canyon | 15 of 69 | 13 | 26 |
| Bunker Cross | 10 of 52 | 2 | 38 |
| Crossroads | 5 of 47 | 1 | 34 |
| Sandgate | 1 of 63 | 0 | 55 |
| Halcyon Station | 0 of 42 | 0 | 42 |

## The cure

- A wave's soldier goes for the nearest player and never sleeps. Until it has somebody in its sights it keeps to its way (`push`,
  which the flag runners use); then it fights as its role does.
- One that fired in the last 5 s is in a fight, not lost. One that sits silent for 30 s is still taken away.

## Before and after

Lost, of those who rose:

| Map | Plan's trial, seeds 1 to 4, before | after | A person who never falls and three bots, 5 min, seeds 1 and 2, before | after |
|---|---|---|---|---|
| Sandgate | 4 of 116 | **0 of 96** | 8 of 28 | **0 of 33** |
| Canyon | 23 of 129 | **0 of 103** | 5 of 25 | **0 of 33** |
| Crossroads | 5 of 88 | **0 of 92** | 29 of 49 | **0 of 20** |
| Halcyon Station | 2 of 98 | **0 of 71** | 16 of 35 | **1 of 20** |
| Frost Basin | 49 of 123 | **0 of 58** | 10 of 29 | **0 of 20** |
| Bunker Cross | 15 of 111 | **0 of 111** | 43 of 63 | **0 of 19** |
| All | 98 of 665 (15 %) | **0 of 531** | 111 of 229 (48 %) | **1 of 145** |

The right half is the harder trial: with somebody left alive, nearly half were lost before. Halcyon's one is exactly 1 in 20.

- **Mixed** (same person and bots): 58 of 726 → **2 of 639**, both on Bunker Cross (2 of 88).
- **Zombies tick for tick as before:** six maps, two seeds, 90 s each, every event and every place compared: 12 of 12 the same.
- **Tick time**, mean over the six maps: 1.09 ms before, 1.06 after (different games, so only to be read as "no dearer").
- **Tests:** two new ones in `holdout.test.ts`, both fail without the cure. The 45 test files about waves, NPCs and encounters: 721 passed,
  1 skipped. Type check clean. No whole test run, no browser.

## Worth knowing

- **Soldiers are harder now**, because they arrive. In bots' games most end in wave 1 or 2, as before. How it feels against people is not known.
- **The person in the harder trial stands still.** Most of those games are still in wave 1 or 2 after 5 min, before and after: the bots
  keep by the person, and soldiers shoot from cover instead of storming. If that drags in play, it is a question of the numbers, not of lost ones.
- **Map note, Canyon:** its two automatic turrets in the middle, at (-26, -6) and (26, 6), belong to nobody and shoot soldiers too. A soldier
  who rises near them can fall before it gets to anyone. That is the map as it is; nothing changed.

`lost-trial.txt` is the trial (a test file; copy to `packages/shared/test/`, set the output folder at its top); each line in `numbers/` is a game, with
every lost soldier's place and reason: `now`/`b4` before, `c4` after, `h0`/`h2`/`h4` with the person (before, without and with the last
line), `m0`/`m2`/`m4` Mixed, likewise.
