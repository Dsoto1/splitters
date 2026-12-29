# Starts that face a wall, turned: both scorecards and 28,000 arrivals (24 December 2026)

START-FACES-WALL. The owner approved a test, not a landing (24 December, 12:30 UTC). Compared: the gameplay round as it landed on
main (2de376dc9) and the same code with core-feel's second rule (`proto/start-faces-wall` af178bced). The rule turns a fixed start
only when a solid thing stands less than 3 m before its eyes and one can't walk on that way: to the nearest direction with 8 m
free ahead and 3 m to 15° either side, else with 8 m ahead, else not at all. It turns **106 of 2,468 starts on 42 of 90 maps**.
Places, choice of start and scoring stay, and no squad, script or MapMaker start is turned.

**In short: bots play the same with it. Every one of the 20 limits holds on both sides, and over all maps
no measure of an arrival differs by more than chance. What it changes is what a person sees on arriving: a way instead of a wall.** Recommended: take it.

## The two cards

The full set, 368 matches a side: the same maps, modes, seeds, rosters and sides. "Every limit held (20 measures)" on both.

| All 368 matches | Without | With |
|---|---|---|
| Failed route searches | 0.24 % | 0.24 % |
| Idle out of a fight | 6.9 % | 7.0 % |
| Frozen | 1.1 % | 1.2 % |
| Stuck, a bot and minute | 1.26 | 1.27 |
| Deaths just after a start | 1.4 % | 1.4 % |
| Kills a minute | 30.5 | 30.3 |
| Capture the Flag: captures, takes, returns a match | 1.3, 5.7, 2.6 | 1.2, 6.0, 2.8 |
| King of the Hill: hill held, contested | 66.9, 6.4 % | 67.1, 6.2 % |
| Elimination: seconds a round | 33 | 34 |
| Bomb: plants a match | 0.8 | 0.7 |
| Hostage Rescue: idle out of a fight (limit 16 %) | 15.1 % | 14.2 % |

## Match against match

**263 of the 368 pairs are the same to the last number:** all 174 on maps without a turned start, and 89 of the 194 on maps with one.

| The 194 pairs on maps with a turned start | Without | With | Difference and its standard error |
|---|---|---|---|
| Kills a match | 96.6 | 95.6 | −1.0 ± 0.6 |
| Deaths just after a start, a match | 0.79 | 0.92 | +0.12 ± 0.09 |
| Idle, share of life | 11.06 % | 11.13 % | +0.07 ± 0.11 |
| Stuck, a bot and minute | 1.047 | 1.073 | +0.026 ± 0.015 |
| Failed searches | 2.43 % | 2.45 % | +0.02 ± 0.19 |
| The two sides apart, share of points | 44.9 % | 44.4 % | −0.5 ± 1.6 |
| Captures (Capture the Flag) | 1.36 | 1.19 | −0.17 ± 0.09 |

Mode by mode some 90 numbers were compared; four lie beyond two standard errors, about what chance gives: King of the Hill idle in
calm 5.8 → 6.2 %, Hostage Rescue stuck +0.04, Team Deathmatch deaths just after a start 0.22 → 0.36 a match, and their share. All four lean
the worse way, and the last two are one finding. It is the one that touches the rule itself; the arrivals below, counted at the turned
starts themselves, don't repeat it (Team Deathmatch, dead within 5 s: 3.5 → 2.7 %).

(Failed searches read ten times higher here than on the card, 2.43 against 0.24 %: here every match counts the same, there every search does.)

## Arrival by arrival

The 15 maps with three or more turned starts, Team Deathmatch and Deathmatch, four seeds of three minutes a side: 21,891 arrivals. They hold 67 of the 106 turned starts.

| Within 5 s of arriving at a turned start | Without (1,294) | With (1,263) | Difference, 95 % |
|---|---|---|---|
| First contact | 53.2 % | 50.9 % | −5.5 to +1.0 |
| Hit by somebody | 34.9 % | 33.4 % | −5.1 to +2.0 |
| Hits somebody | 43.4 % | 42.8 % | −3.6 to +2.7 |
| Strikes first | 28.7 % | 28.4 % | −3.0 to +2.3 |
| **Dead** | **8.0 %** | **7.0 %** | −3.0 to +0.9 |

**What this can rule out:** a rise of more than 0.9 points in deaths, or of 2 points in being hit, within 5 s of a turned start. A smaller one would not show.

Time to the first contact, the middle one: 4.6 s without, 4.9 s with. **Deathmatch by itself** (808 and 775 arrivals): contact 70.9 → 67.2 %, hit
47.0 → 45.3, dead 10.6 → 9.7. **Team Deathmatch** (486 and 488): contact 23.9 → 25.0, hit 14.6 → 14.5, dead 3.5 → 2.7. The other
fixed starts of these maps: dead 5.4 → 5.2; all arrivals: 5.4 → 5.1.

**The maps that stood out.** On four seeds two maps looked worse with the rule. Sixteen more seeds of each, 6,063 arrivals, took it back
(read the middle column: the first four seeds are what picked these two maps, so they lift the last one):

| At a turned start, within 5 s | Seeds 1 to 4 | Seeds 5 to 20 | All 20 |
|---|---|---|---|
| Market Town, Deathmatch: hit | 7.7 → 18.0 % | 10.9 → 8.6 % | 10.3 → 10.6 % |
| dead | 2.6 → 6.2 % | 5.0 → 2.9 % | 4.5 → 3.6 % |
| Diamond Park, Team Deathmatch: hit | 7.1 → 17.8 % | 8.0 → 7.2 % | 7.8 → 9.7 % |
| dead | 2.4 → 3.3 % | 1.0 → 1.4 % | 1.3 → 1.8 % |

The other way, on four seeds: Capitol Mall (hit 4 of 20 → 0 of 20) and Silo Complex (108 of 242 → 89 of 241 in Deathmatch); not played further.

## What a person gets from it

Bots turn at once, whatever they face; a person has to. Over the 105 turned starts that have a route, the mean angle to the way out goes from 82° to 64°, and it lies
within 45° of the view at 51 % instead of 22 %. Fifteen turn by more than 90°: none looked at a door, a gate or a window. Fifteen end more than 30° further from the way
than before, though no longer at a wall. Four of all of them are better turned by hand with their maps' reworks: Ironhold Prison 744, Hollowmere Manor 151 and 158, Ravenscroft
Hall 123. Each one: docs/coordination/2026-12-24-starts-facing-walls/the-six-questions.md, and its pictures.

## What to know about these numbers

- The starts' own places are exact. A squadmate who comes in beside a teammate stands where that teammate is and looks at that moment, so those places can differ
  between the two sides; that is counted under "elsewhere", not at a turned start.
- The rule was changed once while it was tested (stairs no longer count as walls, breakable things and doors stand before it looks). The two
  rules differ on three maps; their 12 matches were played again with the final one and came out as before.
- Bots only. Nobody has measured how much faster a person finds the way.

Scripts: `arrivals.ts` (one map and mode, one side), `arrsum.py` (rates with a bootstrap over matches), `pairs.py` (match against match).
