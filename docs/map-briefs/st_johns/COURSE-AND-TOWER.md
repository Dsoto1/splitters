# Drill course and red rappelling tower, together: checks and bot matches

26 December 2026, on a copy only; nothing of it is on the map. The copy: `wip/stj-steps-37-39` 2f16fda2c7, then the order in the Architecture session's `TOWER.md` (`wip/stj-architecture` eea13d2ca).

**In short: the platform does not rule the field.** In 64 matches bots were on it five times, 16 seconds at the longest. No shot and no kill came from it, nobody died on it, nobody stayed stuck. **What bots cannot show:** what a person does who wants to hold it. It sees 18 of the 41 starts, four of them within 62 m.

## The steps

All apply on that map; none was refused. `rappel-tower.patch`, then `pnpm content:rebuild` (8 min 38 s, "content OK", one palette picture made new), then:

| List | Seed | What it changes alone | Everything so far | Whole map after it |
|---|---|---|---|---|
| before | | | | `de9c985e4a38` |
| `steps-drill` | 205 | `ac770d6ffd7c` | `ac770d6ffd7c` | `279288d802b8` |
| `steps-rappel-tower` | 206 | `e6bd334c3cc0` | `be6638e6dd56` | `15a5c7c21b5f` |
| `steps-rappel-start` | 208 | `85c182a16e35` | `6d56c5df3748` | `da532992d2b3` |

The two middle columns are own numbers as `landing.sh` counts them; the last is good for this map only. The lists change nothing beyond the field's west edge (x -185 to -154).

## The usual checks

| Check | Result |
|---|---|
| Counts | blocks 2,791 to 2,854 of 3,000, draws 131 to 132 of 136; props 1,444, kinds 120, lights 222 as before |
| Bots' ways | 1,888 of 1,888; the longest gain 21 m (from the moved start), the longest saving 14 m |
| Traps, shut rooms | 0 traps; no floor out of the bots' reach that was not before |
| Stairs, small, standard and large body | 220 of 220 walks each; least room over the head 2.19 m, the large body stands 2.12 m |
| Bodies let loose for 20 s (144 small, 144 large) | none shut in, none caught |
| Starts | all three bodies fit at the same 39 of 41 as before; the other two (`spawn_2898`, `spawn_2927`) are flagged with or without the two |
| Map check | OK, the same four remarks |

`check.sh` ends with one fault, `pairs`: it still lays an old Harlan Pryce draft that this map already has. The building is untouched here. Not run: the map's own test files, the browser.

## The matches

32 bots, five minutes, no score limit, normal difficulty, sides dealt per side. The same 16 seeds with and without the two in each mode; then 16 fresh seeds of team deathmatch both ways, and the course alone and the tower without the moved start on the first 16. ± is the 95 % range of the difference.

| A match | Without | With | Difference |
|---|---|---|---|
| **Team deathmatch** (32 seeds), kills | 141.5 | 130.0 | -11.4 ± 11.1 |
| first 16 seeds | 143.6 | 119.2 | -24.4 ± 16.4 |
| fresh 16 seeds | 139.3 | 140.9 | +1.6 ± 12.4 |
| **Capture the flag** (16), kills | 268.3 | 256.1 | -12.2 ± 6.7 |
| flags taken; captured | 1.75; 0.31 | 2.06; 0.38 | within chance |
| **Deathmatch** (16), kills | 250.8 | 259.8 | +9.0 ± 8.0 |

| Asked | All 64 matches with the two |
|---|---|
| On the platform | 5 visits (8, 11, 12, 12 and 16 s), 59 s of 162 hours of bot life |
| Kills from it, shots from it, deaths on it | 0, 0, 0; none on the stairs either |
| Deaths within 5 s of a start | 228 of 14,363 arrivals (1.6 %), without the two 218 of 14,778 (1.5 %); **from the platform none** |
| the same at the starts it sees | 122 of 6,168 (2.0 %), without 121 of 6,376 (1.9 %; 19 starts, the moved one among them) |
| Stuck in, on or beside it | 10 short moments, all freed; nobody over 20 s on one metre |
| Between the sides | even: the west side's share of the kills 49.1 % both ways in team deathmatch |

**Do matches change otherwise? A little.** Bots spend more time on the west field: 1.1 to 3.0 % in team deathmatch, about 1.5 points more in the other two. The course alone does that (2.5 %).
The fall in kills in the first 16 seeds did not come back with fresh ones, so it is mostly chance; a small drop, in capture the flag about 5 %, may be real. In the fresh seeds bots were also less in the north halls (38 to 28 % of their time) and more on the chapel's side (13 to 19 %); the first seeds lean the same way more weakly. I have no cause for that.

## The moved start (list 208)

**(Lead, 00:09 UTC 12-26: the owner was told of this move with the tower's sheet, 22:24 UTC 12-25, and nothing speaks against it since; it is laid with the tower. If they say no, the list stays out.)** It is the only list that moves a start, and **the owner's standing word is that starts stay fixed until they have seen it.** The landing works without it. What it brings: unmoved, 18 m from the platform, a standing player can be seen from about a quarter of it; moved, a standard body is hidden and only the top of a large body's head shows.
In 16 matches without the move nobody was killed from the platform either.

## Again

`scripts/tower-matches.mts` (with tsx: tree, output file, mode, seeds, `label=map` …; labels `before` and `after`), then `scripts/tower-table.mjs` on the output.
