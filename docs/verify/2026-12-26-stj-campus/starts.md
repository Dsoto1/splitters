# Which starts see each other, and who is killed on arriving

26 December 2026. Main's map (content de9c985e4a38), all 41 starts; 16 deathmatches of five minutes with 32 bots, 4,466 arrivals, the game's code of `wip/dorm-floors-map` (a2b52deaae). A finding only: no start is moved, and the owner's rule on the distances stays.

**In short**
- **The hall's pair is ordinary for sight.** On main 20 pairs of starts see each other within 30 m, 39 within 50 m. Opening Harlan Pryce's hall makes them 21 and 40.
- **The worst place is the group of five starts round 172 to 192, -20 to 1** (`spawn_2910`, `2911`, `2914`, `2918`, `2935`): 10 of 187 arrivals killed within 5 s, 5.3 %, against 1.2 % everywhere else.
- **It is mostly a matter of the match's first moment.** 34 of the 60 early deaths, and all 11 within 3 s, fall on the 512 arrivals of the match start (6.6 %). Later it is 26 of 3,954 (0.7 %), none within 3 s.

## Pairs that see each other

Standing eye to a standing body, feet on the ground under the start.

| | pairs that near | of them see each other | with the open hall |
|---|---|---|---|
| within 30 m | 25 | 20 | 21 |
| within 50 m | 51 | 39 | 40 |
| at any distance | 820 | 147 | 148 |

So of the starts that stand near each other, four in five see each other already.

## Start by start

The starts with the largest share of early deaths. Few deaths each, so the order among neighbours in the table is loose.

| Start | Arrivals | Killed within 3 s | within 5 s | Share | Starts in sight within 30 m |
|---|---|---|---|---|---|
| `spawn_2910` | 21 | 0 | 2 | 9.5 % | 2918 (10 m), 2935 (17), 2911 (18), 2914 (20) |
| `spawn_2911` | 42 | 0 | 4 | 9.5 % | 2935 (2 m), 2910 (18), 2914 (19), 2918 (21) |
| `spawn_2935` | 37 | 2 | 3 | 8.1 % | 2911 (2 m), 2910 (17), 2914 (17), 2918 (20) |
| `spawn_2899` | 40 | 1 | 3 | 7.5 % | 2896 (29 m) |
| `spawn_2897` | 76 | 1 | 3 | 3.9 % | 2901 (17 m), 2904 (26) |
| `spawn_2902`, hall | 57 | 0 | 2 | 3.5 % | none (2903 at 23 m with the open hall) |
| `spawn_2907` | 86 | 2 | 3 | 3.5 % | 2917 (16 m), 2908 (25) |
| `spawn_2917` | 95 | 2 | 3 | 3.2 % | 2908 (9 m), 2907 (16) |
| `spawn_2903`, hall | 67 | 0 | 2 | 3.0 % | none (2902 at 23 m with the open hall) |
| All 41 | 4,466 | 11 | 60 | 1.3 % | |

Twelve starts had no early death at all. With the open hall the same 16 seeds gave the hall's pair 7 of 108 (6.5 %, 5 of them within 3 s): below the group of five's worst starts, but in the upper part of the table.

What one sees from the group of five: the other four, all within 10 to 30 m, across open ground; two of them, `2911` and `2935`, stand 2 m apart.

**Starts above the ground:** `spawn_2925` 1.19 m, `spawn_2914` 0.98 m, `spawn_2913` 0.89 m, `spawn_2911` 0.79 m; `2935` 0.39 m and `2906` 0.31 m. Two of the first four belong to the group of five.

## How the game picks a start in deathmatch

`packages/shared/src/sim/spawns.ts`, `pickSpawn`, called by the match for people and bots alike. **Yes, it knows an enemy who sees the place:**
1. Every free start gets a score: far from the nearest enemy (counted up to 30 m), nobody near it, not used in the last 3 s, no fresh death within 12 m.
2. The best eight, and then any further one that could be given, are checked: each of the four nearest enemies within 50 m with a clear line to it costs 35 points.
3. One of the best three within 8 points is taken by chance, never a seen one while the best is unseen.

What it can't do is find a hidden start when none is free. At the match start 32 bots take 32 of the 41 starts within a few ticks, so neighbours in sight of each other are filled whatever the score says: 118 of those 512 arrivals were in an enemy's sight, against 426 of 3,954 later. 23 of the 34 early deaths there came from a bot that stood at, or nearest to, a start in sight of the victim's. The 3 s shield in deathmatch drops when its owner fires, which is how somebody can fall within 3 s at all.

## For the question to the owner some day

One question covers most of it: may the group of five be spread out, `spawn_2935` first (2 m from `2911`), and may the four that hang 0.8 to 1.2 m be set down on the ground? The hall's `spawn_2903` can go with it. Smaller rosters fill fewer starts and will show less of this; only 32 bots were played.

Bots only. Scripts, on `claude/cool-allen-ckicpb` beside this page: `scripts/start-pairs.mts`, `start-deaths.mts`, `start-table.mjs`.
