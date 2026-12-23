# LADDER-HOP: bots hop behind a ladder's rail (2026-12-23)

**`wip/fix-ladder-foot` 6c4d821a3, from main a749d4fb7. Built, with tests that failed first; all 507 bot and zombie tests and 133 of navigation, ladders and movement pass; the 368 matches are played (below): every limit holds.**

**Cause.** On Express Lobby 10 of 12 ladders start on a ledge over the lift shaft, outside the hallway's 1 m rail. The ledge is too small for the navmesh, so the
ladder's link was joined to the hallway behind the rail, and the route went from there straight up through the ceiling: bots walked at the rail and hopped.

**Not the cure: leaving such links out** (the first idea). It stops most hopping, but the upper floors then count as cut off: places out of play on the 24 m floor go from 19 of 31 to 27, on
the 32 m floor from 2 of 11 to all 11. Taken back.

**The cure.** The link stays, and keeps the ledge with it; a route goes hallway, over the rail, ledge, ladder, and back the same way. Places in and out of play are as on main. A bot held under the edge of the floor
above (it got on too close to the wall) pushes itself off with a press of jump; that part works on every map's ladders. Browsers build their saved navmeshes again once (key version 3).

## Numbers

12 normal bots, 5 minutes, seeds 1 to 4 added up. Hopping: on one spot (1.2 m) for 10 s or more and a quarter of the time off the ground. Own deaths: deaths less kills (falls, own blasts).

| | hopping, main → cure | kills | own deaths |
|---|---|---|---|
| Express Lobby, Team Deathmatch | 1356 s → 136 s | 123 → 261 | 12 → 20 |
| Express Lobby, Deathmatch | 447 s → 27 s | 770 → 773 | 19 → 8 |
| Vinefall Sanctum, both, seeds 1 and 2 | 96 s → 83 s | 372 → 378 | 4 → 5 |
| Express Lobby, Zombies, 4 bots, 8 minutes | 1019 s → 42 s | 143 → 139 | not counted |

- In Team Deathmatch bots now also fight on the 32, 40 and 48 m floors, where they hardly came before.
- **Own deaths in Team Deathmatch, one by one (12 → 20):** the map's lifts run over 11 of the 12 on main and 17 of the 20 with the cure; the rest are own blasts and mines. Nobody dies of a fall. Two of the 17 had come off a ladder's rungs just before
  (they dropped into the shaft, onto or under a lift); the others stood in or beside a lift. Bots now ride and cross the shafts more, since they reach more floors.
- What is left on Express Lobby are single bots hanging or meeting on a ladder, 11 to 66 s a match.
- Zombies: the count is of the bots (all eight games ran their full 8 minutes). Games played to the end are below.

## The 368 matches

The ladder commits alone on 9d670cb84 (8406f5263), against 9d670cb84 itself, same matches and seeds. **All 20 limits hold on both.**

- **Maps without a ladder: 210 matches, all 210 identical** (times apart).
- **Maps with a ladder: 158 matches on 24 maps, 99 identical, 59 changed.**

| Map (matches, changed) | stuck | idle out of a fight, s | kills |
|---|---|---|---|
| **Express Lobby (4, 4)** | **2918 → 833** | 3125 → 1884 | 200 → 281 |
| Vinefall Sanctum (6, 6) | 1007 → 1248 | 1351 → 1413 | 672 → 635 |
| Saltmarsh Harbor (6, 6) | 1553 → 1535 | 1329 → 1294 | 572 → 624 |
| the other 12 with a change (84, 43) | 5655 → 5693 | 22909 → 22871 | 7720 → 7720 |

Without Express Lobby a changed match has 4.7 more stuck moments, give or take 8.8: not distinguishable from chance. Vinefall Sanctum's rise is six matches, all of it unproven either way; it is the one to look at if anybody sees bots stick there.

**Vinefall Sanctum again, on fresh seeds (19:00 UTC): the rise does not repeat.** Seeds 3 to 10 in the same three modes, 180 s, 24 pairs: stuck 4850 → 4227 (−26.0 ± 26.1 a match, fewer in 19), idle out of a fight 5774 → 5091 s (−28.5 ± 23.5, less in 18), downed 2517 → 2461 (−2.3 ± 5.8). By mode, stuck: TDM −38.9 ± 63.6, KOTH +2.4 ± 53.7, CTF −41.4 ± 29.0. Around −12, 0, −12 more got stuck (80 → 186 of the listed moments) while the total fell: one bot in one match, with and without the ladders' change (next section).

## Zombies on Express Lobby, played to the end (20:37 UTC)

9d670cb84 without and 8406f5263 with the ladders' change, normal bots, seeds 1 to 6, no end by the clock, stopped after 30 minutes if still on:

| | without | with it |
|---|---|---|
| Four bots: games that ended | **0 of 6** | **6 of 6**, after 1.1 to 11.9 minutes |
| waves cleared in all | 15 in 180 minutes | 15 in 37 minutes |
| time a cleared wave took | 47 to 1,117 s | 67 to 297 s |
| zombies taken back as lost, the wave that never ended | 46 to 424 | none such |
| One bot: games that ended | 6 of 6, 0.4 to 5.8 minutes | 6 of 6, 0.4 to 3.9 minutes |

- Without it one or two bots stand at a ladder on the 16, 24 or 32 m floor to the end, and in three of the six games the last one or two zombies never reach them. **So waves do finish now.**
- They are still slower than on a flat map: Riot Junction's four-bot games cleared a wave in 31 to 80 s and lost one zombie in all (three games). On Express Lobby each cleared wave still had 1 to 18 taken back.
- Bots only; people who climb by themselves weren't tried.

## The other ladders

Only Express Lobby (10 ladders), the coverage map (1) and Vinefall Sanctum (2 one-way links) have such a ledge. The ladders with no walkable ground at one end are unchanged, bots simply have no route over them: Iron Tide 6 (their feet are in the sea),
Vinefall Sanctum 2 tops, the coverage map 2 tops.

## Vinefall Sanctum, −12, 0, −12: a gap one body wide

The 24 pairs again with every stuck moment kept (the list above keeps only a match's twelve worst places): 246 → 359 there, +4.7 ± 9.4 a match. **100 of the 113 more are one bot**, King of the Hill seed 6, bot 12: it stood at
−11.17, 0.05, −11.62 for 70 s before the change and to the end of the match (167 s) with it, on the very same spot from second 13. The ladders didn't put it there. The others there (77 and 79 visits) mostly got away within seconds, the longest 17 s.

- **What it is:** the end of a Relief Wall and a corner column of the Ruined Court beside it leave 0.80 m. A body is 0.80 m wide.
- **A player can be held there too, seldom.** With a player's keys from the bot's spot: walking, sprinting, jumping and lying down in 16 directions, 2 s each: nothing moves. Crouched and walking, two of four directions got out, after 4 and 8 s.
  Of 294 approaches on the ground (walk, sprint, jump) one ended held (walking and jumping 16 ways, 1 s each); nearly all others stop at the gap and can step back. Of 768 runs off the landing above, 5 came down in the gap and none was held.
- Vinefall Sanctum is the only shipped map with the Ruined Court beside such walls; it has 18 of the courts and 4 Relief Walls. Only this one gap was tried.
- **Not built.** Smallest cure: the court's columns 10 cm further in, or that corner of the map. The tile would also change in players' own maps. Freeing a held body in the movement code would help everywhere, but both sides of an online match must agree on it.

## Express Lobby: the 19 places are roofs outside the map; the walkways are the real finding

**The first note here was wrong.** "19 of 31 places on the 24 m floor out of play" came from my script rounding heights to 8 m. The 24 m floor has 11 places and all are in play. The 19 are at 20 m, on the roofs of the buildings around the tower,
outside the map's boundary: out of play is right there.

**What a player does notice:** a steel walkway crosses the atrium on five floors (8, 16, 24, 32, 40 m). On main:

| | 16 and 32 m | 8 and 40 m | 24 m |
|---|---|---|---|
| Standing on it | out of play, all along, always | out at first; in for good once somebody stood near its end | in play |

- Out of play means: after 1 s "Outside the play area", after 6 s you are put back in the hallway. Merely crossing (2 s) shows the message on 16 and 32 m.
- You get there by one jump over the hallway's 1 m glass rail, which runs across most of the walkway's end (0.54 m stays open, a body needs 0.80). Walking, you stop at it. So the navmesh has the walkway cut off, and bots have no route over it.
- Why 8, 24 and 40 m can count as in play and 16 and 32 m never do isn't worked out. That the answer hangs on where somebody stood first comes from `NavWorld.escapes` keeping "found" for a whole polygon and "none" for a metre.
- **Cure tried on a copy of the map, not built:** the ten rails end where the walkway begins (2.8 m long instead of 4.6). Then you walk on from both sides on all five floors, all 25 spots tried are in play for good, and the only places out of play are the roofs outside.
  How bots then play the map isn't measured.

How: `hop.ts <map> <seeds>`, `in.ts <map>` (rounds heights to 8 m), `zombies.ts`, `waves.ts <map> <bots> <minutes> <seeds>`, `wedge.ts`, `bridge.ts <folder with maps/>`, run from packages/server.
