# Bots standing at a Gravity Inverter (OWN-MINE-WAIT and MINE-ABOVE, 24 December 2026)

Branch `wip/fix-own-mine-wait`, code at 7a1f8ed23, from main 9f8429ea4. `bots/brain.ts` only.

## Two faults
- **Its own side's mine (OWN-MINE-WAIT).** A bot looks for a mine twice: along its way, then at the step it really takes
  (a teammate's nudge, a strafe). Only the first look counted the 4 s after which it shoots a teammate's mine. Stopped by
  the second look alone, bots stood for good: seven of them, up to 90 s, on Neon Spire (King of the Hill, seed 7, on
  lane A's b1ba70750). Now both looks share one wait.
- **A mine it is walking away from (MINE-ABOVE).** Between a mine's reach (1.4 m) and that plus its own body (1.75 m), every
  direction counted as "onto it", straight away included. Two bots stood 39 s and 16 s that way beneath a mine behind a
  wall, shooting the wall. Now a mine stops a bot only on a way toward it.

Tests (`botMines.test.ts`): four new; three of them failed first (the fourth passed on main too).

## The scorecard: 368 matches a side
All 20 limits hold on both sides. 308 matches are the same in every number but the timings. The other 60 are all in weapon
sets that lie Inverters out (Sci-fi 41, Chaos 11, Mixed bag 8). In those 60, per match, with the 95 % range of the difference:

| | main | branch | difference |
|---|---|---|---|
| kills a minute | 30.5 | 31.4 | +0.9 ± 0.9 |
| idle out of a fight | 8.8 % | 8.2 % | -0.6 ± 0.6 |
| longest stand at a danger | 17.4 s | 12.4 s | -5.0 ± 4.1 |
| stands of 10 s and more | 1.58 | 1.42 | -0.17 ± 0.43 |
| idle at a danger | 2.80 % | 2.65 % | -0.16 ± 0.38 |
| stuck | 66.3 | 65.9 | -0.4 ± 6.1 |

The very long stands go (Undergate Transit 90 and 72 s, Serene City 61 s); shorter ones stay about as common.

## The five Proximity Mine comparisons
Riot Junction, Runway Nine and Iron Compound (King of the Hill), Riot Junction and Runway Nine (Capture the Flag); eight
mines, seeds 25 to 32, sides swapped, 80 matches a side: **the same in every number**. That is no evidence for or against
the change: Proximity Mines go by a rule of their own, and no Inverter lies in those matches. Checked by counting the
calls in one of them: the branch's code runs, and no look ever finds a mine of its kind.

## Left
- **A bridge, not a mine:** on Fernwood Moon (seed 2) bots stand 32 to 46 s on the rope bridge at (-13, 9.4, 64), on both sides.
  Two of its planks crumble when stepped on and come back after 10 s; the bots stop at the gap (`holeStops`).
- A bot may still shoot at a mine behind a wall when its way leads toward it.
