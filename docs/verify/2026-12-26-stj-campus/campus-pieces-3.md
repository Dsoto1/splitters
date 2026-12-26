# The combined map of `wip/campus-pieces-3`: open dorm halls, drill course, red tower

26 December 2026. Commit 60681937a, map content `eb8097f434b6`, against today's map (`de9c985e4a38`). 160 bot matches of five minutes with 32 bots; nothing on the map was changed for it. The branch has moved on since (1e66081feb): its map is the same file, the new parts are a palette card, main's rounds and a rule about bots and mines.

**In short: no fault found.** Every way stands, nobody is trapped, every body size gets everywhere it should, and matches play as before. Bots go to the drill field more, and hesitate there for a moment more often.

## Ways and walks

| Check | Result |
|---|---|
| Bots' ways, 41 starts to 46 goals | 1,888 of 1,888; 188 changed, longest gain 14.4 m (`spawn_2896` to `pickup_2881`), longest saving 13.5 m |
| Traps | 0, as today |
| Floor with no way to the flag | 790 m² on both maps, in Harlan Pryce 44.9 m² on both: no room closed that was open |
| Map check | OK, the same three remarks |
| Counts | 2,857 solid blocks (2,793), 1,447 props (1,444), 220 lights (222), 132 draws (131) |
| Too low for the largest body | the pool's two places as today, both passed ducked; none new |

Walks between named places, walking and running, in the small, the standard and the large body; then 144 small and 144 large bodies let loose for 20 s:

| Place | Walks that arrive, each size | Shut in or caught |
|---|---|---|
| Red tower, all landings and the platform | 220 of 220 | 0 |
| Drill course, before and after each obstacle | 312 of 312 | 0 |
| Harlan Pryce, three halls, four rooms, the lounge | 312 of 312 | 0 |
| West wing's new foot (step 43), lawn, arch, hall | 40 of 40 | 0 |

## Matches

16 seeds each of TDM, CTF and DM on both maps, and TDM on 16 fresh seeds. ± is the 95 % range of the difference.

| | Today | Combined | Difference |
|---|---|---|---|
| Kills, TDM, seeds 1 to 16 | 124.7 | 142.8 | +18.1 ± 15.5 |
| **Kills, TDM, fresh seeds 17 to 32** | 131.2 | 135.0 | **+3.8 ± 18.9** |
| Kills, CTF | 265.4 | 260.6 | -4.8 ± 8.3 |
| Kills, DM | 249.2 | 254.3 | +5.1 ± 8.5 |
| Captures, CTF | 0.38 | 0.31 | -0.06 ± 0.38 |
| West's share of kills, TDM; CTF | 48.4 %; 50.8 % | 49.1 %; 51.7 % | +0.7 ± 2.4; +0.9 ± 1.2 |
| Killed within 5 s of arriving, all modes | 1.50 % | 1.58 % | +0.08 ± 0.29 |

The TDM rise did not repeat; the rule for that was written down before the run (commit `386033424d`).

**Drill course and red tower**
- Nobody who had just arrived was killed from the course or the tower. At the three starts by the field 6 of 580 arrivals died within 5 s, today 6 of 596.
- Time on the field goes from 1.2 to 2.0 % of all living time (+0.76 ± 0.27), mostly in DM (2.4 to 3.9 %).
- Over 64 matches bots stood on the platform in four, 24 s at the most in one. No kill came from the tower and nobody died on it.
- Short stuck moments on the field: 57 in 48 matches, today 7. Fourteen are on the course, spread over its obstacles. The most at one place are ten in four matches on the north wall's flat top round -152.4, 0.2, 43.4, hopping half a metre at a time; it is open there and every body size walks off it in all 16 directions, on both maps. More bots come by. Nobody was over 20 s on one metre on the course.
- In CTF there are 8.1 ± 7.1 more stuck moments a match over the whole map (71.8 to 79.8). The lower end is close to zero; being asked once more (below).

**CTF's stuck moments, fresh seeds 17 to 32** (rule written down first, `e605f93863`): 73.2 today, 73.8 on the combined map, +0.6 ± 7.1. Not repeated.

**Harlan Pryce's open floors**
- Bots use them. Ground floor 4.2 to 4.1 % of all living time, second 0.86 to 0.68 % (-0.18 ± 0.17), third 0.36 to 0.68 % (+0.31 ± 0.16).
- Kills along a hall 59 to 48; over 20 m 2 to 7, the longest 26 to 30 m.
- The hall's two starts: `spawn_2902` 2 of 310 killed within 5 s (today 2 of 283), `spawn_2903` 4 of 601 (3 of 628).
- Bots that hold a place before the front now do it round -130, 0, -65 instead of -90, 0, -65 (TDM and CTF, 25 to 50 s at a time): another post on the same front, not a snag.

**The new foot (step 43):** bots pass it as before; 6 stuck moments within 3 m in 48 matches, today 5.

## What this doesn't show

Bots don't show what a person does who wants to hold the platform or a hall's end. Not run: the browser, pictures, the map's own test files.

Scripts: `comb-matches.mts` (a match, written down by place), `comb-table.mjs` (the table), `shut.mts` (floor without a way), `spot.mts` (can a body leave a spot), `places-course.json`, `places-foot.json`.

## On main

Looked at once on main f2f110fb50 (26 December): the map file there is the one tested above, no difference. Eighteen views on Low and on High: the three dorm halls from both ends (open to the far end), two of the new rooms, the lounge, the red tower from outside, on its stairs and on its deck, both halves of the drill course, the west wing's corner. Nothing wrong seen.
