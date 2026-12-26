# The small bot batch: five repairs together (26 December 2026)

Both lanes. Measured as one piece of code (26843e30e, on main f2f110fb5). Bots only; what people do is unchanged.

| Repair | From | In a sentence |
|---|---|---|
| WAY-ROUND-INDOORS (408308de7) | lane A; found and measured by lane B's Athletics session | A bot off its ground finds the way round under a low ceiling too. It felt for the ground from 4 m over its feet, which indoors is inside the floor above. |
| AMMO-BOX-IN-FLOOR (e8c985b84) | lane A | Bots walk round an ammo box instead of into it. The match puts the crate there; the bots' own map doesn't know of it. |
| SIDE-MIX (2f8b2457e, e8d64bb57) | lane B | Both sides' bots are dealt the same characters, whatever the size of the teams. |
| BOT-CRAWL-STUCK (c9dcbb5dd) | lane B's campus session | A sniper that creeps back to its post isn't "stuck" for being slow; more than 4 m off it walks back by its route. |
| LADDER-FROM-BEHIND (26843e30e) | lane A; found by the campus session | A ladder's foot counts only from in front of its rungs ([its own page](2026-12-26-ladder-from-behind.md)). |

## The whole row: 368 matches, 75 maps, three minutes each

**Every limit held (20 measures, `packages/server/src/tools/bot-limits.json`).** The scorecard's own table:
[2026-12-26-small-batch-scorecard.md](2026-12-26-small-batch-scorecard.md). Parts 0 to 7 were played by lane A, 8 to 27 by lane B. Beside it
the same matches with the same chance numbers on lane B's round 12 (bbb02470e, 26 December):

| | Round 12 | With the five repairs |
|---|---:|---:|
| Stuck, times a bot-minute | 0.97 | **0.91** |
| ... on the 61 maps with ammo boxes (304 matches) | 0.95 | **0.88** |
| ... on the 14 without (64 matches) | 1.06 | **1.01** |
| The worst bot of a match, stuck times | 9.6 | 9.4 |
| Bots stuck 20 times or more | 31 | 33 |
| Bots stuck 40 times or more | 3 | 5 |
| Failed route searches | 27,818 | **22,552** |
| Kills a minute | 30.2 | 30.5 |
| Flags brought home, flags taken | 112, 455 | 111, 455 |
| Deaths within 3 s of a start | 1.41 % | 1.45 % |

Match by match, stuck went down in 211, up in 118 and stayed the same in 39: 0.078 fewer a bot-minute, give or take 0.017.
(Counted over the whole match here. The scorecard counts only the time a bot is alive: 1.02, and 1.10 in last night's run on main
3a606c4e2.)

The five bots stuck 40 times or more stand at places we know: Reactor's start `spawn_065` (155), three at Iron Tide's niche at
(-2, 43) behind the parked tank (94, 51, 42); the fifth, on Saltmarsh Harbor (42), was held up in many places, in fights.

**Computing time** can't be read off the whole row, as two busy machines played it. In the ten parts where lane B's was free (130
matches) a tick took 2.07 ms before and 2.07 ms now, the bots' thinking in it 0.84 and 0.79.

## One number is worse, on one map

Serene City, Capture the Flag, deaths within 3 s of a start: 4.2 % of all deaths before, 6.6 % once bots walk round the ammo boxes
(eight matches of three minutes, 58 of 1,367 and 96 of 1,460). Without that map's Capture the Flag the row went from 1.39 to 1.35 %.

- **It comes with the ammo box.** Played repair by repair on two seeds: 4 and 8 such deaths before, 4 and 8 with WAY-ROUND-INDOORS, 10
  and 18 with AMMO-BOX-IN-FLOOR, 21 and 18 with all five.
- **Why:** an ammo box (`pickup_486`) stands in the 5 m corridor in front of the lower hall, and four of one side's starts stand in
  that hall. Bots ran into the box and stood there; now they walk past it into the hall. 81 of the 96 fall there.
- **What follows:** a matter of where the four starts and the box stand, for the map's own review (docs/QUEUE.md, map notes). No rule for
  starts was changed for it.

## The repairs by themselves

- **WAY-ROUND-INDOORS:** a small bot set down behind an open door of Brennock's north classrooms (St. Jasper's) was held longer than 5 s
  in 38 of 41 tries, now in none of 65 (the Athletics session's count). From places beside the bots' map on 89 map files, 986 pairs of a
  start and a goal: 664 arrive with and without the rule, one only with it, none only without; the time is the same in the mean.
- **AMMO-BOX-IN-FLOOR:** on an open yard a way past a box took 1.0 s longer than without one, now 0.03 s. Bots short of ammunition still
  go up to one and refill.
- **SIDE-MIX:** with 5, 6, 7 or 10 a side the first side had one Berserker more. `bot-report` deals its bots in a way of its own, so this
  row can't show it; lane B counted it on the replacement for `jungle_steps`.
- **BOT-CRAWL-STUCK:** 12 maps, two matches each of five minutes (lane B's count): posts given up for being stuck 36 before, 12 now; by a
  bot that was creeping 24 and none. Kills the same.
- **LADDER-FROM-BEHIND:** one bot sent up from twelve places round thirteen ladders: ten places it never got up from on today's maps, none
  now; sixteen matches on the finished St. Jasper's, none hung (29 hangs in 80 matches before).

## Tests

`botPerches` (the ceiling), `botAmmoBox`, `botSides`, `botCreepStuck`, `botLadderBehind`; each new one fails on the code before it.
`botParkedHull` plays sixteen matches now, dealt as the game deals.

## Not proven

- The row ran before our MapMaker round and lane B's drawing round 8 were joined in; neither changes a rule, a map's ground or a bot.
  On the join with both (fcf091cca) the whole local check passed on 26 December: 12,459 unit tests, the types, the content check.
- St. Jasper's course, tower and open dorm halls lie between the two columns as well.
- All of it is bots among bots, without players, in Node; no browser, no phone.
