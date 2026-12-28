# St. Jasper's stutters now and then: the doors' part (perf session, 27 Dec 2026)

One player on High, three minutes from the end of the loading screen, set down at the same twelve places in turn, 15 s each. Four builds:
main c87cbf7ed; d9a44c17c (the build of the good recording of 22 December); main's code with that day's map; main with lane A's
DOOR-SHADOWS (74b93c572 merged). Software renderer, draw calls left out but counted: **counts, not times on a graphics card.**
The first 5 s and 1.2 s after each move are left out. Two matches each with 24 fighters, one with 64.

**In short:** two automatic doors of one building (map building `bld_fwkzvq3isc`, parts 5 and 54, steps 21 to 23, 25 December) had
every kept shadow drawn anew at each start and stop, wherever the player stood. Lane A's mend takes that away. It isn't the whole stutter:
the owner's recording has most of its lost time in the browser's layout, which the lead has.

| Per minute | main | with the mend | 22 December | main's code, old map |
|---|---|---|---|---|
| all three cascades drawn again at once, 24 fighters | 27, 26 | 0, 0 | 9, 6 | 7, 9 |
| the same, 64 fighters | 19 | 0 | 6 | |
| pictures of more than 250 shadow draws, 24 | 27, 26 | 3, 2 | 7, 4 | 6, 10 |
| the same, 64 | 19 | 2 | 4 | |
| pictures of more than 1.2 million shadow triangles, 24 | 19, 19 | 4, 2 | 4, 4 | 2, 4 |
| the same, 64 | 14 | 1 | 3 | |

- Usual draws and triangles of a picture are not up since 22 December (24 fighters: 340 and 337 against 357 and 382 draws; 1.46 and 1.56 against
  1.60 and 1.66 million triangles). The fuller campus makes a full redraw dearer, not the usual picture.
- With the mend pictures of 0.8 million shadow triangles and more are as frequent as before with 24 fighters (about 40 a minute): the same work, one cascade a picture.
- The page's own work: no difference between the builds that holds from match to match (pictures over 50 ms: main 103, 19 and, with 64, 22;
  with the mend 56, 16, 92; 22 December 11, 13, 71). What the long ones hold is the same on each: memory clean-ups, blast marks, bodies made.
- A first round (deleted from the count) let the software renderer clear and copy; its queue hid everything after the first minute.
- `stutter.mjs.txt` counts redraws from the cache itself; on the mended build that class is different, so the rows of 250 draws and of 1.2 million triangles, from the
  drawing calls alone, are the ones to compare.
- Not covered: the menu before the match (the page is opened straight into it), a real graphics card, f2ce184ec (the same mend on newer code).

# The page's part: restyling, and what MapMaker leaves behind

All with 64 fighters on High, the match started inside the page as the menu does; one match each; software renderer.

**Restyling isn't the browser's 22 ms.** MapMaker's page in the match: 24,861 elements on c87cbf7ed, 2,374 with EDITOR-PAGE-STAYS (3eae6c455), 2,513 on a fresh page. A
large restyle 4.6, 1.6 and 1.7 ms in the middle, 4 to 5 a second: 2 % of the time with the page, under 1 % without. Asked for by whatever
puts something into the HUD or takes it out (`setPowerups`, `setStatus`, `setTeamScore`, `kill`, `trimFeed`), and made page-wide by the
`:root:has(…)`, `html:has(…)`, `body:has(…)` rules (14 lines of style.css, 2 on 22 December); the dearest is `:root:has(#hud.sb-final) #message`.

**What is alive during the match** (3eae6c455; fresh page, against MapMaker with St. Jasper's open and left by the menu):

| | fresh | after MapMaker | |
|---|---|---|---|
| scenes | 4 | 6 | the owner's recordings: 4 on 22 December, 6 on 27 December |
| textures the engine holds | 718 | 821 | theirs: 829 |
| script memory, collected | 502 MB | 953 MB | |
| arrays outside it | 551 MB | 665 MB | |
| GL buffers made in MapMaker | 0 | 17,744 (48 MB) | |
| shader programs made in MapMaker | 0 | 50 | |
| page nodes held by script | 5,731 | 36,591 | |
| listeners | 509 | 7,486 | 28 on window |
| workers | 1 | 2 | the second is MapMaker's navigation check, idle; its own memory isn't counted here |
| GL textures, by where they were made (own estimate, too high for packed formats) | menu 33, match 1,395 MB | menu 33, MapMaker 192, match 1,307 MB | |

- **The two scenes:** MapMaker's own (6,889 meshes, 466 materials, 4,053 geometries), held by `App.editor` → `EditorApp.view`; and the little pictures' (6 meshes, 27 materials, 30
  textures), held by MapMaker's `ModelThumbnails` (`frontend/modelThumbs.ts`). Neither draws during the match.
- **What still runs each picture: nothing of MapMaker's.** Two animation-frame loops on both pages, both the match's; no timer of MapMaker's; its observers never fired in 10 s.
- **After the game's work in a picture** the browser does no more here than on a fresh page (commit, paint, layout: under 1.5 ms). Collecting
  garbage in steps adds 1.0 ms a picture after MapMaker, none on the fresh page. The fixed 22 ms isn't seen here.
- **The same still pictures** (six places, nobody else, clock held): script 35 to 38 for the six together on a fresh page (two starts), 44 and 47 after MapMaker: about a quarter more, 1.5 ms a
  picture. Throwing MapMaker's scene away in mid-match gave back 270 MB but not that time (42, 45). One start.
- **Letting go:** MapMaker emptied of its map keeps 174 of 498 MB of script memory and 190 of 6,889 meshes; the textures stay (its materials keep them). It takes 0.3 s.
  Opening St. Jasper's again holds the page 3 to 4 s and settles after 7 to 11 s.

- **Left while the navigation check still runs** (`EDWAIT=busy`): the check goes on through the loading screen and ends by itself, 9.0 s from its start; the match began to play about 40 s later here. During play its worker
  does nothing: one worker is busy (the match's), on a fresh page too. Memory, scenes and textures as in the table (934 MB, 6). On a computer that loads faster than the check it could reach into the first seconds.

Scripts: `page`, `left`, `still`, `openmap` (`.mjs.txt`), `workers.py.txt`, `why.py.txt`.

# What High draws, and Chaos (27 to 28 December)

All in software, 64 fighters, High; c87cbf7ed (today) beside d9a44c17c (22 December).

- **The list of passes is the same on both** (`passes.mjs.txt`, 2400 × 1197, Military, calm start and a minute of fighting): 27 a picture, same sizes and formats;
  only the lamps' mask is 64 × 704 against 64 × 512. Medium has 5 to 7.
- **The parts of a held picture** (`parts.mjs.txt`, 1200 × 600, Military, the spot where the owner's recording turned slow, three views): whole picture 2,123, 1,838 and
  1,540 ms today, 2,072, 1,715 and 1,379 on 22 December: 2 to 12 % more. No part grew much. An empty picture takes 40 to 55 % of it (High's own passes). Lamps
  off: little or nothing. Repeats differ by up to 5 %. Main's code with the old map was stopped after the first view (2,019).
- **Chaos** (`chaos.mjs.txt`, nine held pictures in 133 s of fighting): armed Inverters grow from 1 to 10 on the map today, 1 to 7 in the 22 December build's match. One picture, with
  two of them a few metres ahead, was 13 % cheaper without them; everywhere else, on both builds, no difference beyond the noise. One at the feet, camera nearly
  level: 2 %. Looking down at one wasn't measured. The only pass that comes and goes is heat haze, once for about 3 s. The last of the old build's nine samples and
  both Standard matches weren't run to their end. In the held pictures the surroundings' light is missing (dark walls): times only, not pictures.
- **So software shows nothing that doubles a picture.** The owner's chip has to say it: GPU-TIMES (`wip/gpu-times`; docs/PERF_TOOLS.md there, "The graphics chip's time"). Tried in
  a real Chaos match with the browser's timer switched on (`gpu.mjs.txt`, 640 × 320, 83 pictures): whole picture 1,098 ms on the (software) chip, its parts
  together 1,096; a picture 1,217 ms long in timed seconds, 1,196 in the others; no reading disturbed, no graphics error.
