# STJ-FRAMES: fewer draws at St. Jasper's (28 December 2026)

The owner's aim (28 December, 02:54 UTC): 45 frames a second and fewer stutters in a crowded fight on St. Jasper's, on High, with the same
picture. Their recording (32 against 32, Chaos, CTF, a laptop with an M1 Pro, 2400 × 1197) has 28.1 frames a second. The page's own work is
the limit there, 32 ms a picture, and its scene part follows the number of things drawn almost alone (0.94). So these steps draw fewer
things. The fight's own effects are lane B's part (STJ-FIGHT).

**Not known yet: what they give on a real graphics card.** This machine has none. Draws and triangles carry over, times don't; the answer is
the owner's next recording on the same settings. Each step has a switch (`?perfoff=<name>`) for that comparison.

## The steps

| Step | Switch | What it does |
|---|---|---|
| 1. Drawing round 10 | `lightsquares` | Light kinds of props and plants are drawn whole, not cut by map squares ([its page](../2026-12-26-coi01-draws/README.md)) |
| 2. The belt's shadows | `beltshadows` | The trees past the map's edge cast from the kept part of the shadow map. They were cast anew in every picture |
| 3. Furniture in one material | `kitgrain` | A square's furniture is one mesh on Medium and High too, as on Low; the surfaces' grain comes from the layers of one picture. WebGL2 only |
| 4. Paths drawn whole | `wholepaths` | A kind of road or walk there is little of (up to 30,000 triangles, on Low 5,000) is one mesh: 34 pieces become 14 |
| 5. One wood | `onewood` | The map's own trees, the forest round the map and the belt behind it had a renderer each, so the same oak was drawn up to three times a level. They share one now, each with its own shadow sets and levels |
| 6. The fronts' shadows | `frontshadows` | The brick fronts, window trims and cornices of a room never move, and were cast anew in every picture. They cast from the kept part now. The water's depth map and the sun's shafts ask each copy where it stands, of the fronts, the map's fittings, the far ground and its ridge |
| Beside them | | A tree is two crossed cards from 140 m on. Toward the picture's sides, where the shadows still reach, its own full shape striped them; those cards take no shade now, as straight ahead |

## Counted

`walk.mjs.txt`: every start of the map, four ways round (41 × 4 = 164 views), nobody else about, High, 2400 × 1197. Draws a picture:

| | Middle | 95 of 100 | Mean |
|---|---|---|---|
| Before | 345 | 533 | 346 |
| With step 1 | 304 | 468 | 306 |
| With 1 and 2 | 271 | 425 | 265 |
| With 1, 2, 4 and 5 | 238 | 377 | 231 |
| With 1 to 5 | 222 | 345 | 213 |
| **All six** | **194** | **310** | **195** |

One step left out, to see that each does its part: 1, 2 and 5 without 4: 246, 397, 242; 1, 2 and 4 without 5: 261, 405, 252.

Step 6 by pass, the mean: the sun's shadow maps 17.6 → 8.4 draws, the water's depth map 13.5 → 6.7, the sun's shafts 7.8 → 5.5; the
picture itself 166. At a run, where the kept shadows are drawn again as one moves, step 2 alone takes the mean from 317 to 289.

## Looked at, on against off

Every step on against every step off (`?perfoff=` with all six names), the same places, side by side and by difference:

- High: 16 views (seven rooms' insides, the four sides of the grounds, from above, the avenue, the court and the halls); Medium: 8 of them.
- Equal but for what the wind moves, and one place that is meant to change: a far spruce at the picture's side is paler, because its card
  takes no shadow any more ("Beside them" above).
- High after a lost graphics context (the browser takes the graphics card away and gives it back): five views, nothing missing.
- High with a low sun (17:36): four views, equal but for leaves in the wind. High with two players on one screen: four places, both views
  whole, nothing missing.

## Garbage

The owner's recording has four long memory clean-ups in 76 seconds, each beside a picture of 73 to 88 ms. What a picture throws away leads to
them. In a drawn fight of 64 (Chaos, High, software) these went:

| What was made anew in every picture | Now |
|---|---|
| Working lists (the shadow maps' casters, a node's parents), emptied and grown again | Kept, written over from the front |
| Each player between two of their messages, with a small object for each thing they may be doing | Written field by field |
| A text of each player's look, to see whether it changed | The looks compared field by field |
| An array for each prop, a set for the dropped weapons | None |
| The index list of a merged square of props, when a level in it changed | Written into the same room, with a quarter to spare |

Before, our own code made about 200 kB of the 950 kB a picture there; most of the rest is made inside the engine while it draws.

## The shadow map's list of casters

In that fight the list holds 2,000 to 2,400 meshes, and it changed in 107 of 120 pictures: bodies, guns and effects come and go. Each time
the whole list was looked at again, twice (for the shadow map's depth range and for the sort by distance). Now it is looked at once every 60
pictures, for both; a mesh that comes in between goes with the moving ones until then. What is switched off (550 to 900 of the moving ones) is
neither measured nor sorted, and the effects' 319 templates, which never cast, are no longer in it.

## Tried and left out: what stands behind walls

At St. Jasper's about two thirds of the props stand wholly behind the level's walls, and are drawn all the same. A step that leaves them out
was built and measured (`wip/stj-behind-walls-20261228`), switched on and off every 11 pictures inside one drawn fight of 64 (High, software):

| | with it | without |
|---|---|---|
| draws a picture | 249.9 | 270.8 |
| players drawn | 43.3 | 50.3 |
| the page's own drawing work | 24.8 ms | 22.4 ms |

Finding out what is hidden costs more (2.4 ms a picture on average) than not drawing it saves, with few players in view and with many. It
stays off main. Props are drawn many at a time here, so a hidden one saves little; a hidden player saves a draw and a pose, so a much smaller
rule for players alone, one flat wall at a time, is measured by itself.
