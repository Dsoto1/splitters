# Three replacement maps beside today's: matches, ways, starts, draws

Asked for by lane B's lead, 26 Dec 2026. Each replacement was put in the official map's place on a copy outside the repository (`intoSlot`) and compared with today's map, on main 045f9d8a4 with the drawing round fdf9a56ac. Only ids, modes, numbers and faults stand here; nothing of what is on the maps, no picture. Times and pictures are software in a container: compare them with each other, never with a player's machine. Bots are normal ones, dealt per side as the game deals them.

## `jungle_steps`

**Nothing found that stops a player.** Loads clean, every mode of today's map starts, Capture the Flag and Fort Wars come on top.

| Mode (16 matches each) | Map | Players | Minutes, median | Ended by | Wins, side 1 : side 2 | Kills a player in 10 min | Killed within 3 s of starting | Bots stuck, each in 10 min |
|---|---|---|---|---|---|---|---|---|
| Team Deathmatch | today | 10 | 4.8 | score 16 | 10 : 6 | 18.7 | 0.4 % | 8.0 |
| | new | 12 | 4.7 | score 16 | 10 : 6 | 19.7 | 0.4 % | 6.1 |
| Capture the Flag | today | – | – | not offered | – | – | – | – |
| | new | 12 | 3.8 | score 16 | 8 : 8 | 21.6 | 0.2 % | 8.4 |
| Deathmatch | today | 6 | 6.8 | score 15, time 1 | – | 24.3 | 0.9 % | 6.7 |
| | new | 6 | 8.0 | score 15, time 1 | – | 23.5 | 0.2 % | 5.2 |
| Elimination | today | 10 | 5.7 | score 16 | 8 : 8 | 9.5 | 0 | 8.1 |
| | new | 12 | 5.7 | score 16 | 10 : 6 | 10.3 | 0 | 5.7 |
| Roulette | today | 6 | 9.0 | score 13, time 3 | – | 24.8 | 3.4 % | 5.9 |
| | new | 6 | 10.0 | score 5, time 11 | – | 20.9 | 0.5 % | 5.1 |
| Zombies | today | 6 | 20.0 | runner's 20 min 14, over 2 | – | 0.5 | 0 | 4.3 |
| | new | 6 | 11.3 | runner's 20 min 2, over 14 | – | 2.2 | 0 | 4.7 |
| Fort Wars | today | – | – | not offered | – | – | – | – |
| | new | 12 | 8.3 | mode 16 | **16 : 0** | 12.4 | 0.5 % | **52** |

10 : 6 in 16 matches is no proof of a better side; today's map gives the same.

**Fort Wars, 16 : 0: it goes with the end of the map.** Corrected 07:02 UTC: this page first said the ground had no part in it, from 8 matches with the sides swapped (7 : 1 for side 1); those were too few. Over more seeds, counted by lane B's lead by captures: as it is, side 1 wins 18, side 2 none, 5 level (of 23); swapped, 15 to 12, 13 level (of 40). Capture the Flag on the same ground is 8 : 8, so it shows only with forts; whether the bots' own forts make the difference is being counted by the lead. Four matches looked at closely: side 1 took the flag 15 times, side 2 twice, though a way to either flag exists once the forts stand. `fort_meadow` gives 8 : 7 (one without a winner) and no capture in 16; `vinefall_sanctum` today 2 : 4 in six. The bots get stuck 52 times each in 10 minutes, 18 to 19 on those two, mostly within their own fort's pieces. The cause isn't found yet.

**Ways and traps.** Bots' ways: 0 traps, 0 errors on both. A body sent walking, jumping and ducking from every start reached 22,117 places on the new map; none kills, none lies out of bounds, and **from every one there is a way back to a start**. (Today's map: 24,375 of 24,598 places tried when its time was up, so its rest is open.) 1,549 tries over the edges, no escape.

- **Ledge at (±6, 8.1, -34), one on each side:** a player gets onto it and off it, but the game takes it for out of play and puts somebody who stays there back into play after 6 s. Taking away either of the two larger pieces beside it opens it (tried on copies); moving them up to 1.5 m or making them smaller doesn't. Small.
- (15, 0, 30): one spot of the same kind on the ground, nobody was moved in 25 s. Nothing to do.

**Starts.** None tight, for a normal and a large body. Starts of the two sides in sight of each other: today 6 of 36 pairs (60 to 71 m), new none. Without sides: today 31 of 66 pairs, new 56 of 325; the nearest are 1 m apart, a shared start beside a side's own at (±40, 0, ±18), and the game already spreads players over them (killed within 3 s: see the table).

**Draws and a picture's time**, at every start, six ways round, 12 in the match:

| | Views | Draws, median | Most | Views over 650 | A picture, median |
|---|---|---|---|---|---|
| Low, one player, today | 72 | 149 | 224 | 0 | 167 ms |
| Low, one player, new | 156 | 205 | 355 | 0 | 263 ms |
| Low, two players, today | 72 | 336 | 398 | 0 | 258 ms |
| Low, two players, new | 156 | 438 | 602 | 0 | 431 ms |
| High, one player, today | 72 | 312 | 466 | 0 | 684 ms |
| High, one player, new | 156 | 503 | **906** | **35** | 876 ms |
| High, two players, today | 66 of 72 | 821 | 971 | 66 | 1.4 s |
| High, two players, new | 36 of 156 | 1,043 | **1,432** | 36 | 4.4 s, with matches running beside it; alone, while the match starts, 4.3 s against today's 1.6 s |

On High one player is over the limit in 35 of 156 views, most of all at (-22, 0, -16) towards 240° (906), (-34, 0, 24) towards 120° (843) and (-41, 0, 19) towards 120° (794 to 804). Of 764 draws at the last on a second look, shadows make 30 and the water's mirror 22; the rest is many different pieces and plants in one view. With two players on High both maps are over 650 in every view counted; the new one's most is 1,432, at (42, 0, -6) towards 240°.

**Story.** 6 against 6 is the Team Deathmatch above. In a browser, on an empty profile: started from the Atlas, played to its own end (lost 45 : 60, nobody at the controls), card, Back to Story; and won, lost and played again with the end set by hand (the `story` flow). No error.

**Not proven:** a person playing it; a real graphics card; 120 of the 156 High views with two players; two players for a whole match.

## `vinefall_sanctum`

Athletics.

## `step_temple`

**Nothing found that stops a player.** Loads clean; Capture the Flag and Fort Wars can't be played on this file (known, not tested). For its place in the menus its tier has to be Core.

| Mode (16 matches each) | Map | Players | Minutes, median | Ended by | Wins, side 1 : side 2 | Kills a player in 10 min | Killed within 3 s of starting | Bots stuck, each in 10 min |
|---|---|---|---|---|---|---|---|---|
| Team Deathmatch, 6 v 6 | today | 12 | 6.0 | score 16 | 7 : 9 | 14.8 | 0.2 % | 7.1 |
| | new | 12 | 6.3 | score 16 | 12 : 4 | 15.0 | 0.3 % | 8.6 |
| Team Deathmatch, 14 v 14 (Story) | today | 28 | 8.4 | score 16 | 4 : 12 | 17.7 | 0.1 % | 8.0 |
| | new | 28 | 8.5 | score 16 | 9 : 7 | 16.4 | 0.2 % | 11.0 |
| Deathmatch | today | 6 | 10.0 | score 8, time 8 | – | 16.7 | 0 | 6.1 |
| | new | 6 | 10.0 | score 6, time 10 | – | 16.6 | 0.1 % | 7.7 |
| King of the Hill | today | 12 | 6.9 | score 16 | 14 : 2 | 33.2 | 1.3 % | 7.3 |
| | new | 12 | 7.1 | score 16 | 16 : 0 | 28.3 | 4.2 % | 6.8 |
| Elimination | today | 12 | 4.5 | score 16 | 12 : 4 | 10.9 | 0.3 % | 6.5 |
| | new | 12 | 5.8 | score 16 | 13 : 3 | 9.6 | 0 | 6.2 |
| Roulette | today | 6 | 10.0 | score 1, time 15 | – | 14.6 | 0.1 % | 5.8 |
| | new | 6 | 10.0 | time 16 | – | 14.7 | 0.1 % | 8.7 |
| Zombies | today | 6 | 10.5 | over 15, runner's 20 min 1 | – | 2.3 | 0 | 5.1 |
| | new | 6 | 11.4 | over 15, runner's 20 min 1 | – | 3.1 | 0 | 5.9 |

**Sides, with more matches and the two sides swapped on a copy:**

| | As placed, side 1 : side 2 | Swapped |
|---|---|---|
| Team Deathmatch, new | 18 : 14 (32) | 7 : 9 (16) |
| King of the Hill, new | **28 : 4** (32) | 19 : 13 (32) |
| King of the Hill, today | 14 : 2 (16) | 9 : 7 (16) |

Team Deathmatch is level. In King of the Hill side 1 wins far more often as placed, and today's map shows the same, so the replacement brings nothing new there. Swapped it is much closer on both, so the end of the map has a part in it, and side 1 still leads, which may be chance. The cause isn't looked for. Elimination (13 : 3, today 12 : 4) wasn't swapped.

**King of the Hill, starts:** killed within 5 s of starting 13.3 % on the new map, 7.8 % today (within 3 s: table). Playable; for the list.

**Ways and traps.** Bots' ways: 0 traps, 0 errors on both. 17,607 places reached, all tried, none kills, **every one has a way back to a start**. 1,536 tries over the edges, no escape. (The way back wasn't run on today's map.)

- **Two small rooms at (32, 0, -25) and (-32, 0, 25):** one walks in and out through an alley 1.0 m wide, but the game takes them for out of play: whoever stays 6 s is put elsewhere. A large body doesn't fit through, bots never go. Tried on copies: turning that one tile by 90, 180 or 270 degrees opens the room, with no trap; 180 puts its doorway to the open side.

**Starts.** None tight, for a normal and a large body. Starts of the two sides in sight of each other: today 3 of 36 pairs (35 to 37 m), new none.

**Draws and a picture's time**, at every start, six ways round, 12 in the match:

| | Views | Draws, median | Most | Views over 650 | A picture, median |
|---|---|---|---|---|---|
| Low, one player, today | 168 | 212 | 318 | 0 | 205 ms |
| Low, one player, new | 144 | 196 | 365 | 0 | 266 ms |
| Low, two players, today | 168 | 412 | 560 | 0 | 282 ms |
| Low, two players, new | 144 | 466 | 694 | 4 | 451 ms |
| High, one player, today | 168 | 455 | 612 | 0 | 723 ms |
| High, one player, new | 144 | 365 | 936 | 1 | 835 ms |
| High, two players, today | 162 of 168 | 1,062 | 1,295 | 162 | 1.1 s |
| High, two players, new | 30 of 144 | 1,146 | 1,462 | 30 | **6.4 s** |

The one view over with one player on High is (-8, 0, 32) towards 300°; the next is 617. On Low with two players: (-38, 0, -10) towards 60° (694), (-10, 0, 33) towards 120°, (38, 0, -10) towards 240°.

**Two players on High: the second view's shadows, our drawing and not a fault of the map.** *(Corrected at 11:00 UTC: the numbers of shadow draws below were too high, and the still things are not the cause; it is the leaves of the border's trees. [The count](../2026-12-26-second-view-shadows/README.md) replaces them.)* With shadows switched off, the new map's picture falls from about 7.1 s to 0.65 s, today's from 1.3 s to 0.45 s. The first view keeps the shadows of what stands still and draws only the rest (about 190 draws a picture on either map). The second view has no such store (`atmosphere.ts`, "the static shadow cache is the first map's alone") and draws all of it for every picture: 1,032 draws on today's map, 866 on the new one, which is most of what puts two players over 650. The new map suffers more in time because trees with full leaves are among the heaviest things drawn there (about 4 of its 7.8 million triangles in two pictures); that this is why is a conclusion, not measured. How much of it is left on a real graphics card is open. `jungle_steps` shows the same jump (4.3 s against 1.6 s); its shadows weren't looked at by themselves.

**Not proven:** a person playing it, a real graphics card, Capture the Flag and Fort Wars.

## Doing it again

`scripts/`: put them (the `_*.ts` and `runners.patch`) into `tools/bots/` of a tree of your own, `SLOTS` is a folder outside the repository with `maps/<id>.json` (today's) and `maps/zz_<id>.json` (the replacement, made with `slotted.ts`).

- `modes.ts --mode=core.tdm <id> zz_<id> --seeds=1,…,16 --out=<folder>`, then `sum.py <folder> <id>` for the table; `--story=10,12` plays Story's sizes.
- `_flood.ts <id> <seconds>` (`OUT=<folder>`): every place a body reaches and the way back. Only a run that says `left 0` counts; 26 minutes for this map.
- `_starts.ts <id> [flood's file]`: starts in sight of one another, tight starts, what happens on out-of-play places. `_forts.ts <id> <seeds…>`: Fort Wars, side by side.
- `draws.mjs <address> <id> <low|high> <1|2>` on a served build with the replacement in it (`START`, `CAP`: seconds it may take); `start.mjs` shows how a match comes up, `what.mjs` what a picture is made of, `prof.mjs` its time with parts switched off, `cast.mjs` what goes into the shadow maps. Alone on the machine, or the times are worth nothing.
