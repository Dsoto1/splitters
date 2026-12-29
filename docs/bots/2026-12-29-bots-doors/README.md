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

## Which openings get the 14 flags (c3e6ae32d)

The navmesh has 14 flags for openings that can stop a bot. Doors came first, in map order, also those that open for everyone and
so never stop one. Now only a door that can stop a bot takes a flag (locked, a team's, one the logic locks or moves), then the
breakable walls.

- **No map changes.** All 33 maps with doors, every mode each can be played in, 60 s, one seed, the commit before it and with it: 271 matches, every one
  the same to the tick.
- Why, as far as looked at (nine maps with more than 14 openings, one Elimination match of 60 s each): on eight of them no door past the
  first 14 was ever shut to a bot, so no flag was missing. What does change there is that breakable walls get flags:
  `glasswork_office`, `st_johns`, `the_spillway`, `whiteout_station` and the coverage map. That it moved no bot is measured,
  why it didn't is not looked into.
- **`ironhold_prison` still has too few**: 27 of its 30 doors can be shut, 13 of them without a flag, before and after. Bots know
  those from the list of blockers only, as before.
- What it is for: a map whose locked or team door comes after 14 doors that open for everyone (the test), as when a map's
  entrances are made doors by hand. Not covered: a door the logic locks later than 60 s into a match.

## Left for later

Whether a bot in a fight minds a door being heard, and posts right before a shut door.

## The longer stops (branch `wip/bots-doors-2`)

Looked at one by one, with each bot's state every 0.2 s, in six of the matches above (`HAND=1 SHUT=5`):

- **Most are no fault.** The longest that isn't a bot on guard (2.9 s, `glasswork_office` seed 3) is a bot in cover 1.5 m from
  the door with nowhere to go; so are most of 1 to 2 s, or a bot in a fight beside a door that isn't on its way.
- **Falling back from an enemy through a shut door**: aiming at the enemy, it never turned to the door. In the test it stood
  there 3.7 to 5.4 s in three of five seeds; now 0.4 s at most.
- **A runner with the door shut in its face**, beside the middle of the door: a runner looks straight ahead, so it never faced
  the door and ran against it (1.8 s in `glasswork_office` seed 1; 2.2 s in the test, now 0.2 s).

One rule mends both: a bot that a shut door on its way holds (slower than 1 m/s for 0.15 s, the door in reach) turns to it and opens it,
and doesn't fire or run for that moment. Without doors by hand on the map nothing of it runs.

In the matches it is a small thing. The first arm below has the mend for falling back already; twelve of the 18 came out with
the same numbers:

| 18 matches, 180 s | falling back only | both |
|---|---|---|
| stops over 1 s | 18 | 16 |
| over 3 s (the guard) | 1 | 1 |
| stuck at a door | 49 | 37 |
| kills | 1155 | 1135 |
| doors opened | 765 | 742 |

Differences of that size in stops and kills can be chance: once one bot does something else, the whole match goes another way.
The tests are what shows the mend.

### Slow for a moment isn't held (lane B's lead's point)

At first one slow tick was enough. Counted over the same 18 matches: 45 times it came up in a bot that was aiming. 29 lasted under
0.15 s; 5 of those led to a press, and 25 held back its fire (59 ticks in all). All 16 longer ones led to a press. So the door
holds a bot only when it has been slow for 0.15 s with the door in reach. In the test (it stands 5 ticks in 15 beside the door, an
enemy in sight) it looked away 174 of 239 ticks and fired 12 shots before, and 0 ticks and 48 shots now.

The 18 matches with it: 16 stops over 1 s, 1 over 3 s (the guard), 40 stuck at a door, 1137 kills, 787 doors opened. The stops over a second in
the five of `glasswork_office` and `maple_court` that have any: bots in cover or in ambush, and one that opened its door after 1.2 s.

Everything else: the 103 matches of 14 modes on 17 maps (60 s, no doors made by hand for the purpose) are tick for tick those of 8ed824812.
