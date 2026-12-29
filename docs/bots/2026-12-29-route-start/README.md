# A route that starts beside the bot (ROUTE-START, 2026-12-29)

Branch `wip/route-start`: 69880033a (the campus walk, on main) with `wip/jam-lobby`. Every comparison below is the same code with the old rule switched back on by the script, same seeds.

**Two parts, and the first alone is no good.**
1. `followPath`: a route's first corner was skipped as the place the bot stands on. Now a start more than 0.6 m off, or on another level, is gone to first, unless the way
   straight on to the second corner is clear and has a floor (`straightOn`).
2. `pastRungs`: the way off a ladder's landing back over its rail led through the ladder's rungs, which took hold of the bot, let go and took hold again. It goes along the
   landing past them, then over the rail. Only on maps with such landings: on the six other maps below, part 1 alone and both parts give the same matches.

## Express Lobby, King of the Hill, seeds 1 to 20, 300 s, 15 bots, a match

| | before | part 1 alone | both |
|---|---|---|---|
| falls of over 3 m | 32.8 | 22.0 | 16.5 (fewer in all 20) |
| of them under an open canopy | 29.6 | 19.5 | 13.9 |
| health lost in falls | 0 | 0.2 | 0.2 |
| stands of 10 s and more | 13.6 | 15.9 | 9.8 (fewer in 12, more in 6) |
| time in them | 182 s | 232 s | 134 s |
| kills | 182 | 179 | 175 (-7.4, standard error 5.0) |
| points from the hill | 167 | 171 | 167 |

Part 1 alone turns falls into stands on the landing at (12, 16, -6): 35 s a match there.
**The falls do next to no harm**, before or after: bots open their canopy. This mends clumsiness, not deaths.

## Other maps, before → both, a match

| map, mode | seeds, time | falls | stands ≥ 10 s | time in them | kills |
|---|---|---|---|---|---|
| St. Jasper's, CTF, 31 bots | 6, 300 s | 0 → 0 | 9.7 → 9.0 | 217 → 210 s | 167 → 169 |
| Iron Maw, KotH | 6, 180 s | 73.5 → 73.7 | 0.3 → 0.2 | 4 → 2 s | 63 → 61 |
| Diamond Park, CTF | 6, 180 s | 0 → 0 | 0 → 0 | 0 → 0 | 200 → 197 |
| Riot Junction, KotH | 20, 180 s | 4.0 → 4.1 | 0.7 → 0.6 | 10 → 8 s | 240 → 238 |
| Fernwood Moon, TDM | 20, 180 s | 9.1 → 9.9 | 12.1 → 13.4 | 293 → 305 s | 106 → 99 (-6.5, standard error 4.4) |
| Flatpack Depot, KotH | 20, 180 s | 7.1 → 7.4 | 0.30 → 0.75 | 5 → 10 s | 136 → 136 |

The last three looked worse in falls after six seeds; fourteen more seeds took most of that away.
**Two maps still lean the wrong way, neither clearly.** Fernwood Moon: kills -6.5 (standard error 4.4), stands +1.4 (1.0); not looked into further.
Flatpack Depot: stands +0.45 (0.22). Each of the 17 was looked at: in 15 the new rule had never held that bot back in the match, in 2 it had
over 30 s earlier. Most are guards at their post on the hill or bots in a fight there.

## Cost

St. Jasper's, CTF, 32 against 32, 300 s, seeds 1 and 2: `straightOn` was asked 9 and 27 times in 6,001 and 6,924 route searches, 0.7 and 1.0 ms in all of 69 and 75 s of ticks.
On Express Lobby about 72 times a match, 2 ms in all.

## Again
From packages/server: `npx tsx ../../docs/bots/2026-12-29-route-start/walks.mts <seed> <map> <mode> <seconds> <bots> now|a|was` (`a`: part 1 alone; `was`: neither).
