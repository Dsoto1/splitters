# Elimination's bots know they have one life a round

29 December 2026, `wip/elim-survival` (334d48c11) against `wip/last-man` 10791a92a, on which it stands. The rules are Last Man
Standing's (`BotWorldView.lastLife`, docs/bots/2026-12-28-last-man): hurt sooner, breaks off a losing fight without a teammate to
go to, berserkers at last too, stays on an enemy it wounded. Here one flag on the mode turns them on. **Rounds and scoring are as they were.**

**In short:** rounds take 3 s longer in the middle (55 → 58 s), 6 of 800 end on the clock instead of 4 (0.8 %, the bar is one in ten),
neither side gains, every other mode is the same tick for tick, no cost in the tick.

## Rounds

800 in each arm: the eight maps that offer the mode, two sizes each, ten seeds, five rounds a seed, bots only. "Without" is the same
revision with the flag off (`LIFE=0`). z: whether the first side's share moved by more than chance (beyond 2 either way it might have).

| Map, players | rounds each | middle s, without → with | 9 in 10 within s | on the clock | first side : second (nobody) | z | winner has left | ms a tick |
|---|---|---|---|---|---|---|---|---|
| capitol_mall 16 | 50/50 | 63.5 → 73.1 | 81.5 → 99.6 | 0 → 1 | 24:26 (0) → 21:28 (1) | -0.5 | 3.5 → 3.9 | 2.06 → 1.88 |
| capitol_mall 32 | 50/50 | 70 → 71.3 | 92.8 → 90.4 | 0 → 0 | 28:22 (0) → 24:26 (0) | -0.8 | 5.3 → 7.0 | 2.87 → 2.85 |
| diamond_park 12 | 50/50 | 48.9 → 52.9 | 65.3 → 67.5 | 0 → 0 | 24:26 (0) → 31:19 (0) | 1.4 | 2.7 → 3.1 | 1.09 → 1.11 |
| diamond_park 24 | 50/50 | 53.6 → 60.2 | 78.9 → 74.6 | 0 → 0 | 28:22 (0) → 27:23 (0) | -0.2 | 5.0 → 4.9 | 1.71 → 1.80 |
| eagle_spires 12 | 50/50 | 62.9 → 62.8 | 98.4 → 101.6 | 2 → 2 | 22:28 (0) → 18:31 (1) | -0.7 | 3.1 → 3.1 | 1.28 → 1.24 |
| eagle_spires 24 | 50/50 | 69.2 → 83.6 | 112.6 → 123 | 1 → 1 | 28:22 (0) → 24:25 (1) | -0.7 | 4.5 → 4.8 | 1.84 → 1.83 |
| erosion  8 | 50/50 | 5.9 → 6.8 | 7.9 → 9.4 | 0 → 0 | 28:22 (0) → 27:23 (0) | -0.2 | 2.8 → 3.0 | 0.64 → 0.65 |
| erosion 12 | 50/50 | 7.2 → 7.4 | 10.2 → 9.5 | 0 → 0 | 22:28 (0) → 31:19 (0) | 1.8 | 3.1 → 3.0 | 0.77 → 0.78 |
| glasswork_office  8 | 50/50 | 37.1 → 36.4 | 60.8 → 51.6 | 1 → 0 | 23:26 (1) → 25:25 (0) | 0.3 | 2.4 → 2.9 | 0.43 → 0.47 |
| glasswork_office 16 | 50/50 | 40.2 → 40.7 | 49.6 → 78.5 | 0 → 0 | 26:24 (0) → 20:30 (0) | -1.2 | 4.4 → 4.5 | 0.75 → 0.76 |
| runway_nine  8 | 50/50 | 43.8 → 45.3 | 54.9 → 58.4 | 0 → 0 | 25:25 (0) → 32:18 (0) | 1.4 | 2.2 → 2.4 | 0.80 → 0.79 |
| runway_nine 20 | 50/50 | 49.6 → 51.8 | 67.3 → 74.5 | 0 → 0 | 25:25 (0) → 26:24 (0) | 0.2 | 4.4 → 4.5 | 1.32 → 1.30 |
| st_johns 16 | 50/50 | 72.4 → 83.1 | 90.9 → 106.5 | 0 → 2 | 25:25 (0) → 20:28 (2) | -0.8 | 3.3 → 3.7 | 2.98 → 2.91 |
| st_johns 32 | 50/50 | 76.2 → 81 | 100.2 → 101.7 | 0 → 0 | 25:25 (0) → 23:27 (0) | -0.4 | 5.0 → 6.7 | 3.82 → 3.70 |
| sunstone_crag 12 | 50/50 | 59.2 → 59.2 | 74.3 → 83.4 | 0 → 0 | 34:16 (0) → 28:22 (0) | -1.2 | 3.2 → 3.0 | 1.52 → 1.58 |
| sunstone_crag 24 | 50/50 | 66.9 → 70.3 | 84.2 → 93.5 | 0 → 0 | 30:20 (0) → 29:21 (0) | -0.2 | 4.7 → 4.6 | 2.21 → 2.20 |
| **all** | 800/800 | 55.4 → 58.4 | 83 → 91.3 | 4 → 6 | 417:382 (1) → 406:389 (5) | -0.4 | 3.7 → 4.1 | 1.63 → 1.62 |

- **The side that wins:** no cell moves by more than chance; over all, the first side takes 52 % without and 51 % with.
- The winners have 4.1 left instead of 3.7. Nobody wins 5 rounds instead of 1, of 800.

## The usual scorecard

The same eight maps, 4 seeds, 300 s, each at its own size: 32 matches in each arm.

| | without | with |
|---|---|---|
| rounds a match, each | 7.5, 34 s | 7.1, 35 s |
| kills a minute | 24.4 | 22.1 |
| idle out of a fight | 5.4 % | 5.3 % |
| frozen | 0.9 % | 0.9 % |
| stuck a bot-minute | 0.60 | 0.63 |
| failed searches | 0.47 % | 0.39 % |
| cover in fights | 20.0 % | 20.4 % |
| spawn deaths | 14.8 % | 15.8 % |
| thinking a tick | 0.62 ms | 0.62 ms |

One limit is over in both arms, spawn deaths (8 %): all of it is `erosion` (37 % in both; every other map 0 %).

## Every other mode

93 matches, 13 modes, 60 s each: the same tick for tick as 10791a92a (`../2026-12-28-last-man/same.mts`). Elimination's own ten all differ, as they should.

## Seen on the way, the same without the rules

- **`erosion`: a round takes about 6 s.** The teams start 43 m apart in plain sight of each other; with 8 bots, half of all kills fall in the
  first 2.8 s, and 27 of 139 deaths were falls.
- **`sunstone_crag`: the first side wins more,** 64 of 100 rounds without and 57 of 100 with (121 of 200 together, z 3.0; one map of eight).

`rounds.mts` plays the rounds, `table.mjs` makes the table.
