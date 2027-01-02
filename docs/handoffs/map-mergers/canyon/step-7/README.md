# The Canyon, play file 6: Canyon 5 with its drawn playable area

2 January 2027. **The file: [the-canyon-6.json](../the-canyon-6.json)**, map format 84, revision 4, name "The Canyon — Valley Road 6", id `map_cny6wd84kq`. It opens on main from f2d90d2b93 on. Canyon 5 is unchanged and stays at format 83.

It is Canyon 5 plus the line of [the trial copy](../step-6-outline/README.md): an outline of 57 points and 16 closed areas that shut the way up onto the cliffs. Hard edge, shots pass. Only the area, the map's rectangle, the name and the id differ. Made with main's MapMaker commands (`area.mts`), then taken through MapMaker's own page in the browser; the file is that page's export.

To play: import it in MapMaker, save, PLAY TEST (capture the flag).

## Results on this exact file

**On foot.** The way-out finder ran from every place it found, in 12 directions, until nothing new was left.

| Body | Places | Outside | Highest | Places a player is fetched back from |
| --- | --- | --- | --- | --- |
| small (0.78) | 55,171 | 0 | 10.9 m | 0 |
| standard (1) | 56,081 | 0 | 10.9 m | 4 |
| large (1.18) | 57,234 | 0 | 10.9 m | 6 |

- 10.9 m is the watch tower. The places a player is fetched back from are the known crack at (-99, 104).
- The large body also reached the small ledge behind the spur at (66, 85), which the trial copy's page already names. Bots know no way back from 59 places there. A player does get down: from every one of the 59, in all three sizes, one straight run with hops ends in the valley. The standard body reached that ledge in the trial's search, not in this one.

**Thrown against the line** (`force.mts`; the strongest blast in the game pushes about 14 m/s):

| Body | Throws | Past the line |
| --- | --- | --- |
| small | 36,690 | 1 |
| standard | 36,385 | 4 |
| large | 35,205 | 0 |

All five came from three pushes of 45 m/s in a row, about three times the strongest blast each. At that speed a body moves 1.5 m in a tick and passes the 1 m wall. At the narrowest spot, (-97, 105), nobody passed at 14 or 30 m/s.

**Vehicles** (`drive.mts`): gun jeep, troop buggy and tank, 25 full-throttle runs each, none past the line, no rider either.

**Shots and grenades.** 54,032 of 65,493 shots cross the line; 1,011 of 1,040 grenades flew over it. They end where they end in Canyon 5, with one exception: the map's rectangle is now the outline's (-159..155, -119..119, before -170..168, -134..156), and it stops shots and grenades. 15,347 shots and 148 grenades end there instead of further out. No difference was found anywhere else.

**Hanging at a closed area's lid:** no longer happens on main.

## Clicked through in MapMaker (browser, Low)
- Drew the outline by hand on Canyon 5 and put it into the map.
- Opened this file: "Nothing of the match is left out", 57 points, 16 closed areas. Dragged a point (MapMaker says "4 pickups out of play"), undid it, switched the edge and back.
- Saved, exported, opened the export again: no differences. PLAY TEST, back to MapMaker, reload, File → Open: the same, but for the time it was saved.
- No page errors; two warnings, both known from Canyon 5 (starts near a flag).

One thing about the tool: a click within 16 pixels of the first point closes the line. With the whole map in view that is about 7 m, so the last corner has to be set zoomed in.

## Draws and frame times
Software drawing in a container, 960 × 540: the times compare the two files with each other and say nothing about a real machine. Each file was measured twice, in the order open, drawn, drawn, open. "Open" is Canyon 5, "drawn" is this file.

| Players, graphics | Place | Draws, open | drawn | Million triangles, open | drawn | Frame, ms (two runs), open | drawn |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1, Low | middle of the valley | 126 | 126 | 0.46 | 0.46 | 283, 283 | 267, 267 |
| 1, Low | against the line | 57 | 57 | 0.20 | 0.20 | 250, 250 | 250, 250 |
| 1, Low | from the east end | 134 | 134 | 0.52 | 0.51 | 300, 300 | 300, 300 |
| 1, Medium | middle of the valley | 142 | 142 | 0.72 | 0.72 | 467, 450 | 467, 450 |
| 1, Medium | against the line | 75 | 76 | 0.44 | 0.44 | 433, 383 | 450, 450 |
| 1, Medium | from the east end | 157 | 157 | 0.85 | 0.85 | 450, 433 | 500, 450 |
| 1, High | middle of the valley | 172/175 | 175 | 0.87 | 0.89 | 583, 650 | 617, 617 |
| 1, High | against the line | 88 | 89 | 0.46 | 0.46 | 533, 567 | 567, 550 |
| 1, High | from the east end | 160 | 160 | 0.77 | 0.77 | 583, 583 | 567, 583 |
| 2, Low | middle of the valley | 303 | 303 | 1.51 | 1.51 | 467, 483 | 450, 500 |
| 2, Low | against the line | 132 | 132 | 0.57 | 0.57 | 367, 350 | 367, 350 |
| 2, Low | from the east end | 304 | 304 | 1.62 | 1.61 | 483, 467 | 467, 483 |
| 2, Medium | middle of the valley | 350/351 | 350 | 2.57 | 2.55 | 750, 733 | 750, 750 |
| 2, Medium | against the line | 167 | 169/171 | 1.32 | 1.32 | 583, 616 | 617, 633 |
| 2, Medium | from the east end | 333 | 333 | 2.35 | 2.34 | 733, 733 | 717, 733 |
| 2, High | middle of the valley | 413 | 413 | 3.32 | 3.32 | 900, 933 | 867, 883 |
| 2, High | against the line | 199 | 198/199 | 1.60 | 1.60 | 733, 817 | 750, 750 |
| 2, High | from the east end | 367 | 367 | 2.68 | 2.67 | 917, 983 | 867, 950 |

With two players the second stands somewhere else, and both views are counted together. The draws differ by 4 at most and the averaged frame times by 10 % at most, in both directions; two runs of one file differ as much. The pictures of both files, taken from the same places on High, look the same, but for the far hills, which stand a little differently.
