# Starts: four set down on the ground

26 December 2026, on copies of main's map (content `de9c985e4a38`). Nothing here is on the map; it waits for the owner's yes.

**In short**
- **Proposed:** four starts and one small health pickup that hang 0.8 to 1.2 m in the air come straight down onto the lawn ([`steps-starts-down.json`](steps-starts-down.json), 5 steps). It is a matter of looks; the matches show neither gain nor harm.
- **Dropped:** spreading the close group on the east side, and the hall's start into a bedroom. Neither gained anything.

![Each start's first view, today and on the ground](starts-down.jpg)

| Start | Where | Today over the ground |
|---|---|---|
| `spawn_2911` | by the pool's east side | 0.79 m |
| `spawn_2913` | north of the gym's front | 0.89 m |
| `spawn_2914` | on the pool's street side, under a tree | 0.98 m |
| `spawn_2925` | on the lawn at -37.7, -33.2 | 1.19 m |

With the new gym and pool on the map, `spawn_2914` stands beside the new street door: the list is tried again there before it is laid. Sideways nothing moves, so the distances between starts stay. From each the small, the standard and the large body walk out.

## Matches

Killed within 5 s of arriving, deathmatch, 32 bots, five minutes:

| Seeds | Starts | Today | Four set down | Difference, 95 % |
|---|---|---|---|---|
| 1 to 32 | the four | 12 of 587, 2.0 % | 12 of 603, 2.0 % | -1.6 to +1.5 points |
| 1 to 32 | all | 117 of 8,888, 1.32 % | 152 of 8,909, 1.71 % | **+0.12 to +0.69** |
| 33 to 64, fresh | the four | 5 of 596, 0.8 % | 7 of 587, 1.2 % | -0.7 to +1.5 |
| 33 to 64, fresh | all | 122 of 8,953, 1.36 % | 130 of 9,027, 1.44 % | -0.23 to +0.38 |

- **The rise in the second row did not repeat.** It was one of many groups looked at, most of it at starts the list doesn't touch. So the question was asked once more, alone, on fresh seeds, and what counts as repeated was written down before that run ended (commit `082ca9eafc`): the interval of the fresh seeds by themselves above zero. It isn't. A rise smaller than about 0.4 points cannot be ruled out.
- **Team modes,** 16 matches each: captures 6 and 6; kills in CTF 265.4 and 265.8, in TDM 124.7 and 143.1 (+18.4 ± 18.5, asked again below). Neither side gains: TDM won 7 to 9 today and 8 to 8 then, CTF 11 to 4 with one even and 12 to 4.

**TDM once more on fresh seeds 17 to 32:** kills 131.2 today, 138.2 with the four set down, +7.0 ± 15.9. The rule, written down before the run ended (commit `4c20344250`), asked for an interval above zero on these seeds alone: not repeated, so the first +18.4 was chance. Matches won 9 to 7 today, 7 to 9 with the four down.

## What was dropped

- **Spreading the group of five** (`spawn_2910`, `2911`, `2914`, `2918`, `2935`), four of them by 3.6 to 6.7 m, on top of the four set down. Pairs in sight within 30 m fell from 20 to 12 over the map, yet early deaths in the group, seeds 1 to 32: today 20 of 366 (5.5 %), only set down 24 of 351 (6.8 %), spread as well 43 of 466 (9.2 %). That the spreading itself does harm is not shown (-0.9 to +5.4 points against only set down). [`steps-starts-spread-dropped.json`](steps-starts-spread-dropped.json)
- **`spawn_2903` into the bedroom across,** for the map with the open hall: 8 of 105 (7.6 %) to 6 of 126 (4.8 %), -8.8 to +3.1 points, within chance. It would also arrive with its back to the door. [`steps-starts-hall-dropped.json`](steps-starts-hall-dropped.json)

Scripts: `start-deaths.mts` (one match), `draft-table.mjs` (the tables), `find.mts`, `join2.mts`, `hall.mts` (the places tried).
