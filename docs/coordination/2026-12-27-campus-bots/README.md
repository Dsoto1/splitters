# St. Jasper's steps 94 to 98 in bot matches

27 December 2026, lane B's lead. The map on main (step 92) against `wip/stj-rooms-20261226` 0101c9760 (steps 94 to 98), the same code, 32 bots, 300 s a match, the same seeds in each column. Without the six look-outs, which come later.

| | Flags, 16 seeds: main | steps 94–98 | Team Deathmatch, 8 seeds: main | steps 94–98 |
|---|---|---|---|---|
| Kills | 4,178 | 4,192 | 1,148 | 1,126 |
| Kills, tide : embers | 2,086 : 2,092 | 2,095 : 2,095 | 568 : 579 | 583 : 542 |
| Times a bot was stuck | 963 | 945 | 540 | 539 |
| Killed within 5 s of a start | 114 of 4,639 | 99 of 4,667 | 16 of 1,396 | 23 of 1,373 |
| Time in the dorm's upper floors by the lounge's stair | 847 s | 82 s | 1,065 s | 741 s |

**Nothing breaks:** no more stuck bots, no side gains, the closed recess (step 96) holds nobody up. With that wall alone on main's map the upper floors are used as before (951 s).

**But in the flag mode bots go up less.** Above 3.2 m over the whole map: 1.84 % of their time on main, 0.54 % with the steps (8 seeds). It is there from step 94 on, the brick walk to the chapel, far from the dorm (0 s in 8 matches, main 657 s).

**Why:** a bot that holds a place picks from 72 spots, and those come from every n-th of the map's 3,212 walkable places (`bots/vantage.ts`, `computeVantage`). A new path makes 3,213 of them, and the picked places shift all over the map. The dorm's spot is on the list in every version, but now better ones stand before it. On main one bot held the dorm's top floor, and its teammates started their next lives beside it.

So it is luck of the draw, not the campus. Lane A's look-outs don't change it in the flag mode (docs/bots/2026-12-27-upstairs.md: 0.2 %). A steady choice, one that an edit elsewhere doesn't move, would change bots on every map; it waits for the mode passes (owner, 20:19 UTC 27 Dec: broad balance later).

Scripts: `high.mts` (the matches; from `docs/map-briefs/st_johns/scripts/tower-matches.mts`, its box set round the dorm's stair), `top.mts` (the best snipers' spots of a map).
