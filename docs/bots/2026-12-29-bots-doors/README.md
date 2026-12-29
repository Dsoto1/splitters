# Bots at doors by hand (MODULAR-DOORS, lane B's part, first step)

29 December 2026, `wip/bots-doors`, on a9df45eb8 (Last Man Standing's joint branch, Elimination's one life, doors by hand). The rule is in
docs/BOTS.md, "Doors by hand"; the tests in `packages/shared/test/botDoors.test.ts`.

**In short:** bots open a door by hand as they come and walk on, nobody of them shuts one, and nobody got stuck at one in 36 matches.
Maps without such doors play as before, tick for tick. No cost seen in the tick.

## Doors by hand against the same doors automatic

`doors.mts`: the free automatic doors of a map set to by hand in memory, no map file changed. Every 5 s all of them are shut, as by a
person going round, or they would all stand open after the first minute. Bots only, 180 s a match, the same seeds in both arms.
"Stood" is a bot with somewhere to go, still, within 2 m of a shut door.

| Map, mode, bots | matches | | opened | stood | over 1 s | over 3 s | stuck recoveries, at doors | kills |
|---|---|---|---|---|---|---|---|---|
| Flatpack Depot, TDM, 16 | 3 | automatic | 49 | 4 | 0 | 0 | 116, 1 | 144 |
| | 3 | by hand | 49 | 20 | 1 | 1 | 102, 2 | 144 |
| Glasswork Office, Elimination, 16 | 3 | automatic | 136 | 18 | 0 | 0 | 68, 13 | 125 |
| | 3 | by hand | 213 | 79 | 3 | 0 | 51, 10 | 138 |
| Maple Court, TDM, 16 | 3 | automatic | 136 | 13 | 0 | 0 | 149, 38 | 207 |
| | 3 | by hand | 224 | 130 | 8 | 0 | 114, 23 | 216 |
| St. Jasper's (18 doors), TDM, 32 | 9 | automatic | 223 | 20 | 0 | 0 | 353, 5 | 666 |
| | 9 | by hand | 304 | 87 | 8 | 0 | 348, 12 | 655 |

- Most stops are the moment the leaves take to open (0.6 s): a hand reaches 2.5 m, an automatic door sees them from 3 m.
- **The one over 3 s (32.9 s, Flatpack Depot, seed 3)** is a bot on guard: its post is half a metre before the yard door, which was shut in
  front of it. It had nowhere to go; on its way it would have opened it. An automatic door opens for it by itself.
- The longest of the others is 2.9 s. I didn't look into those one by one.

**The tick,** St. Jasper's, 32 against 32, alone on the machine, 60 s, seeds 1 and 2: 5.13 and 5.00 ms automatic, 5.33 and 5.06 by hand;
the slowest hundredth from 10.6 and 10.5 ms, 11.0 and 11.1 by hand. Two seeds only; the matches differ.

## Everything else

103 matches of 14 modes, 60 s each (`../2026-12-28-last-man/same.mts`), against a9df45eb8: the same tick for tick.

Five maps of ours have doors by hand that no rule moves; bots may now open them: Sandfall Colosseum (8 in the basement, shut; nobody went
there in the one match I watched), the coverage map (2), Vinefall Sanctum (4), Market Town and Qasr Medina (1 each), the last six standing open at the start.

## Left for later

The order of the first 14 openings (its own commit), whether a bot in a fight minds a door being heard, and posts right before a shut door.
