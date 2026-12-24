# St. Jasper's: three places for the flags (STJ-FLAGS)

Lane B's core-feel session, 24 December 2026. **A comparison on copies: no map in the repository is edited and nothing lands. The owner decides.**

## Recommendation

**Keep today's flags:** they are the only layout of the three in which neither side has a clear advantage. The gym's court works as a flag place, but moving only that flag gives Embers 19 of 24 matches, so before it is chosen it needs a second trial with Tide's starts nearer to it. Harlan Pryce's third floor isn't held by campers and has three stairs, but with the starts as they are Tide wins 20 of 24, so I would not use it now.

## The layouts

"Centre court" is the gym's basketball court (the owner, 24 December).

| | Embers flag | Tide flag | Flag to flag on foot |
|---|---|---|---|
| **A**, today | (-123.6, -2.4) | (134, -7.9) | 258 m |
| **B**, centre court | as today | gym court (132, 16) | 262 to 269 m |
| **C**, centre court against Pryce | Pryce, third floor, middle of the hallway (-108, -76) | gym court (132, 16) | 299 to 301 m |

![The three layouts](plan.jpg)

## What the matches say

24 matches a layout, 72 in all: seeds 101 to 112, each once as it stands and once with whole sides swapped (flags and starts change colour together). 12 against 12, the game's own rules (first to 3, 15 minutes, overtime, tie-break), bots dealt per side. "Embers" is always the west side, "Tide" the east. ± is the 95 % range.

| | A, today | B, gym court | C, gym against Pryce |
|---|---|---|---|
| Matches won, Embers : Tide | 9 : 15 | **19 : 5** | **4 : 20** |
| Chance of so uneven a score between equal sides | 31 % | 0.7 % | 0.2 % |
| Captures a match, Embers | 1.4 ±0.4 | 2.0 ±0.4 | 1.0 ±0.4 |
| Captures a match, Tide | 1.5 ±0.5 | 0.8 ±0.4 | 2.3 ±0.3 |
| Embers' lead in captures | -0.2 ±0.7 | +1.1 ±0.5 | -1.2 ±0.5 |
| Draws / went to overtime / settled by the tie-break | 0 / 5 / 3 | 0 / 5 / 2 | 0 / 3 / 1 |
| Embers flag brought back by its side, a match | 3.7 ±0.8 | 3.9 ±0.8 | 6.3 ±1.4 |
| Tide flag brought back by its side, a match | 3.4 ±0.8 | 4.0 ±0.9 | 5.2 ±0.7 |
| Fallen flag to its return, Embers / Tide | 3.7 / 3.9 s | 3.5 / 3.4 s | 2.6 / 2.9 s |
| Takes that end in a capture, Embers / Tide | 20 / 20 % | 23 / 12 % | 11 / 17 % |

- **The advantage belongs to the places, not to the bots:** in B and C it is the same with the colours swapped (B +1.2 and +1.1 captures, C -1.0 and -1.5).
- Every return was by touch; no flag ever lay long enough to go home by itself.

## Ways and times

The mean way from a side's starts, in metres on the bots' floor. The times are worked out from the measured pace of carriers who ran home without a break (they run at 85 % of full speed).

| | Embers to own flag | Embers to Tide's flag | Tide to own flag | Tide to Embers' flag | Flag home, unbroken (measured, middle value) |
|---|---|---|---|---|---|
| A | 70 m, 10 s | 280 m, 42 s | 58 m, 9 s | 287 m, 43 s | 44 to 45 s |
| B | 70 m, 10 s | 286 m, 43 s | **82 m, 12 s** | 287 m, 43 s | 46 to 47 s |
| C | **134 m, 20 s** | 290 m, 43 s | **82 m, 12 s** | 316 m, 47 s | 51 to 55 s |

**The likely reason for the uneven scores:** the side whose flag moves away from its starts loses. In B only Tide's defenders come back farther from their flag; in C Embers' do so far more, because their starts lie round the drill field and the game keeps two of them, inside Pryce itself, shut (no one starts within 20 m of their own flag). This fits the numbers but isn't proven: it would take the same matches with moved starts, which this comparison was to leave alone.

**Every body size reaches every flag.** All 24 starts have a way to every flag and back, for bots of ordinary height (small and standard use the same ways) and for large ones, which avoid low roofs. In the matches each size took each flag from its base (the least: 8 takes by large bots, on Embers' flag in A).

## Where carriers fall

![Where carriers fall](carriers.jpg)

In all three layouts nearly everyone runs through the gap by the tall flagpole, between DeVarne and Aldergrove. Moving the flags does not change that. In C, 85 of the 264 Tide carriers who fell did so inside Pryce, 61 of them in the east stairwell.

## Harlan Pryce's stairs (layout C)

| | Middle stair | East end | West end |
|---|---|---|---|
| Tide's climbs from the second to the third floor | 377 | 733 | 6 |
| Tide's deaths in the stairwell, below the third floor | 64 | 247 | 0 |
| All deaths in the stairwell, both sides | 173 | 515 | 0 |
| Time a defender stood on the third floor watching it | 2.0 % | 0.2 % | 0 % |

- **Three ways lead up,** one in the middle and one at each end. All three end in the hallway where the flag stands.
- **No camping by bots:** a defender stood watching a stair for 2 % of the time, never longer than 6.4 s at a stretch.
- **But the east stairwell is where most of the fighting on the stairs happens:** 1.6 deaths a minute, more than a third of all those in the building. It isn't shut: about three climbs succeed for every Tide death there. It lies nearest to the gym.
- **No new way in is needed;** the west stair is free and bots hardly use it, because it is the longest way round.

## What this doesn't say

- These are bots. They don't camp as people do, and people will hold a stair or a gym door longer.
- The gym's ways in are still to change (the street entrance and the doors to the pool are on the campus session's list); B and C are measured before that.
- The copy is the finished campus, built from the campus session's six step lists on `wip/campus-pieces` 3fd2a8999; it counts as docs/map-briefs/st_johns/CAPACITY.md says (2,769 solid blocks, 1,488 props without plants, 216 lights). `play.ts` is the script as it ran, with this machine's paths; it is no tool of the game.
- Fifteen matches with a flag on the open lawn were played before the owner's answer; they aren't used here.
