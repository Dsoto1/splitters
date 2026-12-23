# Bots running and sidestepping off the edge (SIDESTEP-EDGE): a candidate for a later round

Lane B's weapons session, 23 December 2026. Branch `wip/fix-sidestep-edge` (built on 0278b9d15, `brain.ts` only, failing test first).

**It works where there is an edge and changes nothing else that can be measured. I recommend it for a later play round.**

| | today | with it | a match |
|---|---|---|---|
| Void Yard, 12 matches: falls | 87 | 11 | -6.3 ± 2.1 |
| Void Yard: kills by somebody else | 1326 | 1404 | +6.5 ± 4.4 |
| Void Yard: stuck | 150 | 126 | -2.0 ± 2.4 |
| Void Yard: bots killed by a blast of their own | 4 | 3 | |
| the 62 maps without Void Yard and Erosion, 124 matches: falls | 6 | 6 | 0.0 ± 0.1 |
| the same: kills | 14837 | 14827 | -0.1 ± 1.3 |
| the same: stuck, loops | 14213, 1957 | 14266, 1966 | +0.4 ± 4.5, +0.1 ± 1.5 |

92 of the 128 matches on the 64 maps in play are the same in every number.

## What it was

The first seed made it look like two falls in 64 matches. Twelve seeds on Void Yard showed something else: of its 87 falls 14 are sidesteps
in a fight, but **57 are bots running from a grenade, in every case one they had thrown themselves**. A bot runs from where a grenade comes down along one
heading for up to 3 s, at a sprint, and never looked where that led: 193 such runs, 57 (30 %) end off the edge. 14 more are bots knocked off, 2 something else.

## What it does

- A run clear looks for an edge at 0.6, 1.4 and 2.4 m and turns along it by the least that keeps the bot on the floor, or holds.
- A sidestep over an edge is held and turns the other way, during a hop as well.
- An edge is a fall out of the world, or one that hurts where fall damage is on. A lower floor it lands on unhurt is none.

Of the 11 falls left on Void Yard 10 are bots knocked off.

## Erosion

Its 137 falls in two matches are mostly the map's own idea: 103 its crumbling floor going under them, 22 a flight from a jump
pad that ends in nothing, 12 a blast or a push. None is a sidestep. The pads are worth a line on that map's list. Express Lobby is the only map in play with fall damage: one hurting landing today, two with the change, too few to say anything.

## Open

**The 368 matches (16:00 UTC): all 20 limits hold**, on the play round's 9d670cb84 with this alone (5d004f7bb), beside a control that holds them too. Control → this: kills a minute 30.1 → 30.0, stuck 1.33 → 1.31 a bot-minute,
idle out of a fight 7.2 → 7.1 %, deaths just after a start 1.3 → 1.4 % (Elimination 15.4 → 17.1 %, 16 matches), captures 1.2 a match in both. The thinking times aren't comparable (other work ran beside both).

How: `walk.ts` (5 minutes of Team Deathmatch, normal bots) on every map in play, seeds 1 and 2, and 1 to 12 on Void Yard; `BOT_OFF=edges` is today's arm, on the same code. Rows and
scripts: [2026-12-23-sidestep-edge/](2026-12-23-sidestep-edge/).
