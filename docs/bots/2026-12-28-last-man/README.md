# Last Man Standing: how long rounds take with bots

Weapons, 2026-12-28. Bots only, normal, each map's own weapon set; every map that offers Deathmatch, at the sizes it is meant for:
143 pairs of map and size, two seeds, three rounds each, 858 rounds. Revision 02aed5cd6 (before the bots' survival rules).
`rounds.mts` plays them, `table.mjs` makes this table.

| players | maps | rounds | middle | 9 in 10 under | longest | on the clock | nobody won | the last two, middle | left at 30 s | at 60 s | at 90 s |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 8 | 49 | 294 | 45 s | 66.4 s | 120 s | 3 (1 %) | 3 | 8.5 s | 3 | 1 | 1 |
| 16 | 63 | 378 | 58 s | 90.9 s | 120 s | 3 (1 %) | 1 | 9.9 s | 6 | 1 | 1 |
| 32 | 24 | 144 | 71.6 s | 113.8 s | 150 s | 4 (3 %) | 0 | 9.8 s | 9 | 2 | 1 |
| 64 | 7 | 42 | 82.5 s | 122.6 s | 150 s | 1 (2 %) | 0 | 10.5 s | 14 | 4 | 1 |

On the clock (how many were left): 16 apex_ring ×1 (2); 16 fernwood_moon ×1 (2); 16 vinefall_sanctum ×1 (2); 32 eagle_spires ×1 (2); 32 fernwood_moon ×1 (2); 32 iron_maw ×2 (2, 2); 64 riot_junction ×1 (2); 8 apex_ring ×1 (2); 8 backwoods ×1 (2); 8 hollowmere_manor ×1 (2)

Won by: core.marksman 302, core.wanderer 133, core.coward 104, core.berserker 65, core.warlord 56, core.dapper 43, core.elder 36, core.visitor 32, core.ember 31, core.hyena 22, core.boglurker 22, core.knight 8

**The clock is the exception:** 11 of 858 rounds (1.3 %) ran out, each with two bots left that didn't meet in time. The limit set
beforehand was one round in ten, so the clock (120 s, 150 s from 24 players) and the hunt stay as planned. Four rounds went to
nobody: the last two fell together.

A match of two rounds won, up to 16 players, therefore takes a few minutes; above that one round is the match.

- Only bots: people hide better and longer than bots do, so with people the clock will end more rounds than here.
- "Won by" is a count, not a rate: how often each character was dealt isn't in it.

## With the bots' survival rules

Three builds, the same 143 pairs, seeds and rounds (858 rounds each): the first table above (every bot hunts after 30 s); the
careful ones hunting up to 30 s later; and that with the one-life rules (`BotWorldView.lastLife`), which is what ships.

| | middle: 8 | 16 | 32 | 64 players | on the clock |
|---|---|---|---|---|---|
| hunt after 30 s for all | 45 s | 58 s | 72 s | 83 s | 11 (1.3 %) |
| the careful hunt later (`LIFE=0`) | 54 s | 69 s | 87 s | 99 s | 27 (3.1 %) |
| and the one-life rules | 58 s | 77 s | 99 s | 112 s | 44 (5.1 %) |

- Bots live longer: at 60 s, 3 of 16 stand instead of 2, 5 of 32 instead of 4, 8 of 64 instead of 6 (last two rows).
- 5.1 % on the clock is under the one in ten set beforehand (8 players 1 %, 16 to 64 players 7 % each). `iron_maw` alone has 7 of its
  18 rounds on the clock; the next, `fernwood_moon`, 4 of 18.
- Who wins hardly moves: marksman 291 (288 without), wanderer 140 (134), coward 109 (107), berserker 74 (73), warlord 39 (60).

**Time** (St. Jasper's, 64 bots, alone on the machine): 3.45 ms a tick with the rules, 3.59 without (6 rounds each, the arms by turns).
Slowest single thought (`thoughts.mts`, two seeds, 110 s, 400,000 thoughts each, the fastest of three goes): 14.7 and 8.2 ms with, 11.2
and 11.8 without; 999 in 1000 under 0.5 and 0.9 ms with, 0.4 and 0.6 without. No cost to see in the tick; the slowest thought differs
more between seeds than between arms.

**Every other mode is as it was:** 103 matches of 14 modes, 60 s each, the same tick for tick on f525a2bb4 and on 23fb322ce, the
revision before the mode (`same.mts 60` and `same.mts 60 rest`).
