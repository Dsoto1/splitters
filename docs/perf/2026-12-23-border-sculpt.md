# Does the border follow when a map's edge is sculpted? MapMaker, 2026-12-23

The campus session, for lane B's lead: the independent look at MM-BORDER-SCULPT. Core-feel's repair (`wip/fix-border-sculpt`, 4402f4653,
3c31ab1b3 and f658f2161) in MapMaker's real page, beside main 0405fcfc8. Software drawing, Medium, one page at a time. Our own maps were
opened as copies in the page only; no map was changed.

![Before, main after the strokes, the repair after the same strokes, the repair opened on a new page](2026-12-23-border-sculpt/sheet.jpg)

## In short

- **With the repair the border follows the ground, whatever its kind.** After strokes on the edge it is exactly the border of the same map
  opened on a page loaded anew: the same pieces, points and copies, each at the same place. So on 14 small maps (every kind there is, two
  mixtures, and none), on 6 of our own maps on uneven ground, and with each of the five walls on a copy of Rockfall Canyon.
- **On main it stays where it was:** up to 5.28 m off, as high as my strokes, and 9.50 m with water outside, until the map is opened again
  or a stroke digs the map's lowest ground.
- **Undo and redo are exact,** step by step, and so is the map saved and opened again.
- **A stroke in the middle leaves the border alone;** it isn't even drawn again. (One map does draw it again, the same shape: below.)
- **The plain land further out was right on main and is the very same with the repair,** at every moment, on all of them.
- **Two faults found, both mended since:** each new drawing of a wooded edge left its trees' materials and files behind, 2 MB a stroke
  (mended by 3c31ab1b3: nothing stays); and a city's house fronts and the five walls were missing for one picture after each stroke
  (mended by f658f2161: whole in every picture, never twice).

## Small maps, one for each kind

A new blank map, 160 x 160 m, its border set under Environment, Sky, Border. Four strokes on the edge with MapMaker's own brush (8 m), up
to 5.28 m each: the west side raised; then lowered beside that and the north-east corner raised, with no picture drawn in between; two
pictures later the south side lowered. A point or copy counts as off from half a millimetre on.

| Border | Drawn | On main, after the strokes, off by |
|---|---|---|
| Cliffs | 1 piece, 6,204 points | 1,507 of 6,204 points; up to 5.28 m |
| City | 34 pieces, 8,881 points, 1,853 copies | 1,124 of 8,881 points, 419 of 1,853 copies; up to 5.28 m |
| Electric fence | 3 pieces, 16,172 points, 196 copies | 3,840 of 16,172 points, 45 of 196 copies; up to 5.23 m |
| Forest | 9 pieces, 1,100 points, 2,214 copies | 275 of 1,100 points, 537 of 2,214 copies; up to 5.28 m |
| Water | 2 pieces, 1,728 points | 957 of 1,728 points; up to 9.50 m |
| Coast west and north, water south | 13 pieces, 6,069 points, 429 copies | 3,490 of 6,069 points; up to 6.16 m; 10 of 13 pieces of another size |
| Brick wall | 4 pieces, 144 points, 648 copies | 146 of 648 copies; up to 5.28 m |
| Picket fence | 2 pieces, 382 points, 540 copies | 131 of 540 copies; up to 5.28 m |
| Wooden fence | 2 pieces, 364 points, 580 copies | 137 of 580 copies; up to 5.28 m |
| Dry stone wall | 4 pieces, 278 points, 1,272 copies | 310 of 1,272 copies; up to 5.28 m |
| Concrete wall | 2 pieces, 240 points, 404 copies | 97 of 404 copies; up to 5.28 m |
| Cliffs north, city east, electric fence south, forest west | 44 pieces, 8,990 points, 891 copies | 1,408 of 8,990 points, 212 of 891 copies; up to 5.28 m |
| Forest north, coast east, water south, brick wall west | 17 pieces, 3,027 points, 596 copies | 2,454 of 3,027 points, 160 of 596 copies; up to 6.42 m; 1 of 17 pieces of another size |
| No border: the land outside | 2 pieces, 4,726 points | nothing |

With the repair every row reads 0: after the strokes, all of them undone, redone, after a stroke in the middle, opened again. The coast
changes its kind with the height of the ground (raised, a beach becomes a wooded bank), so there main lacked whole trees: 429 stood where
706 belong.

## Our own maps on uneven ground

The same strokes, but the second digs only where that side stands well above the map's lowest ground, and the south side is raised: main
draws its border anew when the lowest ground changes, and that would have hidden the fault.

| Map and border | Drawn | On main, after the strokes, off by |
|---|---|---|
| Backwoods Lodge: forest all round | 9 pieces, 1,090 points, 2,231 copies | 260 of 1,090 points, 107 of 2,231 copies; up to 5.28 m |
| Rockfall Canyon: cliffs | 1 piece, 7,612 points | 1,507 of 7,612 points; up to 5.28 m |
| Apex Ring: city north and east, forest south and west | 44 pieces, 9,917 points, 3,905 copies | 772 of 9,917 points, 446 of 3,905 copies; up to 5.20 m |
| Primeval Park: cliffs north, electric fence | 4 pieces, 18,837 points, 212 copies | 2,785 of 18,837 points, 28 of 212 copies; up to 5.28 m |
| Iron Coast: forest north, coast east and west, water south | 22 pieces, 8,206 points, 1,718 copies | 1,830 of 8,206 points, 404 of 1,718 copies; up to 5.28 m |
| Fort Meadow: no border, the land outside | 2 pieces, 4,406 points | nothing |

With the repair 0 in every row again. The five walls and fences stand on none of our maps, so I gave each to a copy of
Rockfall Canyon: exact with the repair as well, on main 93 to 306 pieces of wall up to 5.28 m off.

## The hard moments

On a small wooded map unless it says otherwise; the tree files were held back on their way for as long as I liked.

- **A stroke while the forest's first trees are still loading:** no trees meanwhile, then all of them, as on the map opened afresh.
- **A stroke, and the new trees held back:** the old 2,194 stand, also through two more strokes; then the new ones come and the old go.
  Undone meanwhile: afterwards the very trees from before the stroke. Another border chosen meanwhile: none left over.
- **MapMaker left in that moment:** the new trees come and the old go behind the menu. Back in MapMaker, the blank map has no tree, no
  piece of the border, and as many watchers and tree files as the very first one.
- **The tree files can't be fetched after a stroke:** the forest stays bare until the next stroke on the edge that can fetch them, on the
  last commit too, though its comment says that the old trees stay (main keeps them, where they no longer belong). Rare, and nothing breaks.
- **With the real pointer:** Raise held on the edge and dragged 16 m. While the button is down nothing outside moves, on main as with the
  repair; let go, and the border follows (main: not); Ctrl+Z gives back the very same border.
- **The map's own water at a shore** (sea to the west, coast to the north): put there, raised by 1 m, moved 35 m inland, undone, redone.
  The sea and shore outside follow each time, as on a page opened anew. Main keeps the first shore: 2,110 of 2,658 points up to 4.26 m
  off, and nine pieces of beach and trees that no longer belong there.

## What a stroke left behind, and the mend

Ten strokes on a wooded edge, then the ten undone and redone, one by one; the garbage collected before each count.

| | Before | After ten strokes | Ten undone | Ten redone |
|---|---|---|---|---|
| Watchers called for every picture: main | 9 | 9 | 9 | 9 |
| ... repair, 4402f4653 | 9 | 19 | 29 | 39 |
| ... **with the mend, 3c31ab1b3** | 9 | 9 | 9 | 9 |
| Script memory, MB: main | 121.8 | 123.2 | 123.5 | 123.8 |
| ... repair, 4402f4653 | 122.0 | 142.9 | 162.9 | 182.7 |
| ... **with the mend, 3c31ab1b3** | 121.5 | 125.6 | 126.4 | 126.5 |
| Thrown-away roots of tree files still held: main | 13 | 13 | 13 | 13 |
| ... repair, 4402f4653 | 13 | 93 | 173 | 253 |
| ... **with the mend, 3c31ab1b3** | 13 | 13 | 13 | 13 |

Two things held them, both older than the repair: the tree materials' step before each picture ended only with the scene, which in MapMaker
never ends, and a loaded tree file's materials stayed on the scene's grade. So main leaves one such set for every wooded map opened (a
second one: 11 watchers, 29 roots, 129.5 MB); with the mend that is gone too (9, 13, 125.8 MB). Ten strokes on cliffs, city, brick wall,
electric fence and water left nothing before the mend either.

**The land outside leaves nothing on main:** MapMaker gives it no tree files (`editorView.ts`, `new BackdropVisuals` without a model
library); its far trees are plain cones. On Primeval Park, which has them and no wooded border, the count stays at 1 through every stroke.

## The first picture after a stroke, and the last mend

House fronts and wall panels come from model files and were placed only after the picture in which the rest was drawn anew. Pieces and
copies of the border standing in the scene, picture by picture:

| | Before the stroke | First picture, before the mend | First picture, **f658f2161** | From then on |
|---|---|---|---|---|
| City, small map | 34 / 1,809 | 1 / 0 | 34 / 1,809 | 34 / 1,809 |
| Brick wall, small map | 4 / 648 | 0 / 0 | 4 / 648 | 4 / 648 |
| Dry stone wall, small map | 4 / 1,272 | 0 / 0 | 4 / 1,272 | 4 / 1,272 |
| Apex Ring (city north and east, forest south and west) | 38 / 1,927 | 2 / 0 | 38 / 1,927 | 38 / 1,927 |

With the mend the last fronts and panels stand until the new ones are placed, never both. Right too: two strokes one after the other, both
undone, another border or none chosen in that very moment; every material alive in every picture. In a city a raised house shows a black
band for that one picture, between its new upper part and its old front.

![The first four pictures after a stroke in a city: 3c31ab1b3 above, f658f2161 below](2026-12-23-border-sculpt/first-pictures.jpg)

## Why that first picture is lighter, and a sky that blinks

The lead's next question. Two things are missing in the first picture, both on main too. A small mend for each, tried on 753eed2bf in a
throwaway build, takes both away: [the patch](2026-12-23-border-sculpt/shade-and-sky.patch), with its tests.

![The first picture after a stroke: as it is, with the mends, and from then on](2026-12-23-border-sculpt/first-shade.jpg)

- **The clouds' shade.** Babylon tells the game of a new material a task later, and only then does it get the clouds' shade. What is made
  and drawn in the same picture stands in full light for that one picture (1.2 to 1.3 times as much), and its shader is made twice. The
  game has a call for exactly this, `cloudReady(material)`; the border's own pieces, the electric fence's posts and signs, the coast, the
  far ridge outside and a forest's newly drawn trees don't use it.
- **The sky.** When a stroke digs the map's lowest ground, at the edge or anywhere else, everything outside is thrown away and made again,
  the sky and its picture file too. Until that file is loaded again the whole sky is plain pale grey: one or two pictures here. A pond dug
  stroke by stroke blinks at every stroke that goes deeper. `applySky` already leaves a sky alone that is the same; `build` threw it away
  just before. With the mend it stays.

How much of the view is off in the first picture (by more than 6 of 255 from the settled one), and in how many pictures the sky is missing:

| Stroke | Border | As it is | Sky missing | With the mends | Sky missing |
|---|---|---|---|---|---|
| on the edge | cliffs | 44.6 % | 0 | 3.3 % | 0 |
| | water | 9.2 % | 0 | 2.9 % | 0 |
| | forest | 8.3 % | 0 | 7.1 % | 0 |
| | city | 5.3 % | 0 | 4.0 % | 0 |
| | electric fence | 3.8 % | 0 | 3.0 % | 0 |
| | none; brick wall | 2.5 %; 3.1 % | 0 | 3.1 %; 3.4 % | 0 |
| a new lowest ground | cliffs | 43.1 % | 1 | 7.8 % | 0 |
| | water | 41.4 % | 2 | 7.4 % | 0 |
| | brick wall | 36.8 % | 2 | 8.3 % | 0 |
| | electric fence | 36.3 % | 2 | 7.3 % | 0 |
| | none | 36.1 % | 2 | 7.7 % | 0 |
| | city | 5.7 % | 1 | 10.1 % | 0 |

What is left with the mends is the grass growing again on the changed ground and, in a city, the one old house front that stands a picture
longer until the new one is there; that is also why the city's last row is no smaller, with its sky back. (Strokes follow one another on the
same map, so the second hill in the picture is higher.) Nothing lit is drawn without the clouds' shade any more, in any picture, on any of
these. In play the border is drawn once, as the map loads.

The patch: four files of the client, 21 lines more and one less; `cloudReadyLint`'s list of exceptions gets shorter by six. Eleven new
tests (six kinds of border, the four materials of its trees, the sky on a new lowest ground) fail without it and pass with it, and so do the
126 others about borders, backdrop, trees and clouds; types pass. Not run: the browser flows and the other maps.

## Seen on the way, nothing that stands in the way

- **A border drawn anew is a little lighter for one picture,** on main too: a city's upper storeys go from grey 45 to 66 and back to 45,
  cliffs from 112 to 115 and back. The cause and a small mend: the section above.
- **The first steep slope made on a freshly loaded page has a hole for two pictures:** houses and sky show through the ground. The same on
  main, and only the first time; in the picture above it is there on both rows.
- **A city or wall left standing in MapMaker keeps its last set of thrown-away pieces in memory** (8 fronts, 4 panels) once it is
  left and come back to; the same set on main (city), and it doesn't grow.
- **Backwoods Lodge draws its border again after a stroke in the middle,** the same shape. The stroke raises the ground into the lodge's
  rooms; the game then lays the ground 12 cm deeper under their floor (-0.40 to -0.52 m), which is the map's new lowest point, and the
  border is drawn from that too. A stroke beside the house leaves it alone. It costs one drawing, nothing else.
- **How finely a tree is drawn can differ** right after a stroke from the map opened afresh (260 of 2,227 trees on the Lodge, 90 once the
  camera has come the same way): the game keeps a tree's level within 10 % of the limit, so it depends on where the camera came from.
  Places and kinds are the same.
- **MapMaker's own ground leaves one thrown-away mesh in memory for each time it is drawn,** on main too (0.3 to 1.4 MB in ten strokes):
  the styler's list `styleOf` keeps them. The moved-wall repair (9d875b094, not on main yet) takes thrown-away ground off that list by its
  code; not measured here.

## How it was done

Main 0405fcfc8, and on top of it 4402f4653, then 3c31ab1b3, then f658f2161, each built and served on this machine (scratch builds, never
pushed). Strokes with MapMaker's own brush code at fixed places, so every build got the same ones. Compared: every mesh outside the map, by
name, with all its points, faces, colours and copies, and every tree's file and place. No page error in any run.

- **4402f4653:** all 14 small and 6 own maps, and the hard moments. The sheet's pictures are from here.
- **3c31ab1b3:** forest, coast, the first mixture and Backwoods Lodge again, every moment the very same as on 4402f4653; ten strokes, trees
  held back, leaving MapMaker; and, only here, the five walls on Rockfall Canyon, the real pointer, the map's own water, and the land
  outside Fort Meadow and Backwoods Lodge under their own names (the copies got a new name, and the far ridge takes its shape from it).
- **f658f2161:** city and brick wall again, every moment the very same; ten strokes, undone and redone, on forest (as with 3c31ab1b3), city
  and brick wall (nothing left behind); leaving MapMaker with a city and a brick wall; the first pictures after a stroke.

The scripts are in [the folder](2026-12-23-border-sculpt/).

Not shown: a graphics card, other quality levels, and how long a stroke takes on a real machine (core-feel's own numbers).
