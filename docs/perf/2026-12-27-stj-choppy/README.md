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
