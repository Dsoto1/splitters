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
- Zombies: the count is of the bots; whether a wave that never ended now ends isn't measured (all eight games ran their full 8 minutes).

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

**Vinefall Sanctum again, on fresh seeds (19:00 UTC): the rise does not repeat.** Seeds 3 to 10 in the same three modes, 180 s, 24 pairs: stuck 4850 → 4227 (−26.0 ± 26.1 a match, fewer in 19), idle out of a fight 5774 → 5091 s (−28.5 ± 23.5, less in 18), downed 2517 → 2461 (−2.3 ± 5.8). By mode, stuck: TDM −38.9 ± 63.6, KOTH +2.4 ± 53.7, CTF −41.4 ± 29.0. Around −12, 0, −12 more got stuck (80 → 186 of the listed moments) while the total fell; not looked into.

## The other ladders

Only Express Lobby (10 ladders), the coverage map (1) and Vinefall Sanctum (2 one-way links) have such a ledge. The ladders with no walkable ground at one end are unchanged, bots simply have no route over them: Iron Tide 6 (their feet are in the sea),
Vinefall Sanctum 2 tops, the coverage map 2 tops.

## Seen on the way

Already on main, 19 of 31 places on Express Lobby's 24 m floor count as out of play and cut off. The cure doesn't change that. Its cause is not looked into.

How: `hop.ts <map> <seeds>`, `in.ts <map>`, `zombies.ts`, run from packages/server.
