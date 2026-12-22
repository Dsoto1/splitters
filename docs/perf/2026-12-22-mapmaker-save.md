# MM-SAVE: MapMaker's redraw after a structure edit

Lane A's helper, 2026-12-22 (owner: "Profile the full-map redraw and pursue incremental updates benefiting both MapMaker
Save and St. Jasper's. Preserve existing performance thresholds"). Branch `wip/fix-mm-save`; main is `4032b904c`.

CI's MapMaker gate times one thing here: the Structure Designer's Save of a one-bay house with ten linked copies on St.
Jasper's, its undo step taken back and done again (`design_save_ms`, at most 600 ms times the runner's speed). The gate,
its limit and how it is timed are as they were. What it times is one redraw of the map after an edit
(`EditorApp.refresh`, most of it `EditorView.setMap`), the same redraw every edit makes: moving a set piece, a Build
tool room, a breakable wall.

**In short.** `setMap` takes about half as long for a Save with ten linked copies (its undo 737 → 399 ms, its redo 984 →
443, page slowed 2.5 times), 45% less with one copy and a third less for a moved set piece. Nothing drawn differs, in
MapMaker or in a match (section 4). The time went on parts of the map the edit had not touched; what is left is mostly
outside the view (section 7).
<!-- RESULT -->

## 1. What the redraw was made of

CI's own times on main (runs of 21 and 22 December) were 686 ms for the Save's redraw, 586 of it in `setMap`; 715 (589)
for moving a set piece on St. Jasper's; 238 (182) for a breakable-wall edit. The profiles below are of main on this
machine, the page's script slowed 2.5 times (about CI's runners; how: section 8). The Saves are the gate's: undone, then
done again.

**How much of the map the edit really changed**, of all the redraw went through:

| | Set piece moved a cell | Save, one copy | Save, ten copies |
|---|---|---|---|
| Boxes drawn | 93 new, 202 gone of 21,954 | 34 new, 112 gone of 22,097 | 340 new, 1,120 gone of 8,850 |
| Their faces | 682 new, 1,423 gone of 110,753 | 302 new, 1,007 gone of 111,796 | 3,122 new, 10,172 gone of 26,746 |
| Points of the ground | 39 of 19,481 | 47 | 256 |
| Cuts in the ground (basements, tunnels) | none of 24 | 1 new, 3 gone of 25 | 20 gone of 34 |
| Entities | 33 changed of 5,154 | 46 gone, 18 changed of 5,172 | 460 gone, 180 changed of 5,334 |
| Beds of plants | 12 of 416 | 6 | 34 |

(The undo; the redo is the same turned round. The ten-copy Save is timed on the copies' own level, which draws fewer
boxes.)

**Where main's `setMap` spent it** (ms at 2.5x, undo / redo; the median of three each, five for the move):

| Part | Save, ten copies | Save, one copy | Set piece moved | What it did on main |
|---|---|---|---|---|
| All of `setMap` | 737 / 984 | 394 / 372 | 755 | |
| Plants (`foliage.grow`) | 157 / 137 | 62 / 58 | 162 | grew every plant again in the 32 m squares the edit touched |
| The ground's meshes | 112 / 104 | 81 / 81 | 131 | made all of them again, soft borders too |
| Roads laid into the ground | 40 / 41 | 1 / 1 | 0 | measured every point near every road again |
| The roads' ribbons | 57 / 121 | 2 / 2 | 1 | made a road's meshes again when a point under it moved |
| Which faces show | 45 / 177 | 29 / 46 | 99 | sorted and joined lists of all the map's faces |
| Outlines of the levels above | 55 / 67 | 39 / 31 | 32 | worked out for every box above |
| Entities | 39 / 34 | 21 / 21 | 12 | made the nodes again that the undo had just taken away |
| The flush props' check | 2 / 2 | 1 / 2 | 97 | asked every prop which faces it stands against |
| Build limit, boundary, bay names | 36 / 28 | 35 / 34 | 35 | drawn again whatever changed |
| The level's meshes | 26 / 57 | 11 / 17 | 25 | |
| Boxes and trim out of the tiles | 6 / 4 | 7 / 9 | 51 | |
| Ground kept under floors | 8 / 16 | 10 / 11 | 11 | |
| Glass, backdrop, buried outlines | 22 / 38 | 13 / 12 | 33 | |
| Asking what the edit reached | 29 / 31 | 17 / 18 | 20 | |
| The rest of `setMap` | 22 / 23 | 13 / 12 | 19 | |
| Garbage collection | 38 / 30 | 12 / 5 | 35 | two of the six ten-copy samples held a full one: 380 and 434 ms |

So no one part was the Save: it was a dozen, each doing the whole map's work for a hundredth of it.

## 2. What changed, and what each change buys

Thirteen parts, a commit each, tests first (`editorRedraw.test.ts`, `pathsRedraw.test.ts`, `terrainDraw.test.ts`,
`foliage.test.ts`, `buildAreaParts.test.ts`, `facesUpdate.test.ts`, `editRegion.test.ts`, `paths.test.ts`): what an edit
may make again, counted, and that the view is a new view's after any run of edits (section 4).

`setMap`'s ms at 2.5x, main → the branch, undo / redo; the same profiles as above.

| Commit | What it does | Code | Save, ten copies | Save, one copy | Set piece moved |
|---|---|---|---|---|---|
| 1 `43407b71d`, `7ef2992db`, `d41055086` | The ground's meshes stay: the points that moved are written where they are, the squares a cut goes through are shut and their remains drawn beside them | `mapMeshes` (MapMaker's way only) | 112 → 36 / 104 → 47 | 81 → 21 / 81 → 22 | 131 → 11 |
| 2 `31a9fbff4`, `2848ce527` | An entity's last two looks are kept, so an undo shows them again (never a lake's) | editor | 21 → 2 / 17 → 0 | 4 → 1 / 4 → 0 | 0 |
| 3 `e88dff0b0` | Build limit, boundary and bay names are drawn again each for its own reason | editor | 36 → 1 / 28 → 0 | 35 → 1 / 34 → 0 | 35 → 1 |
| 4 `5460c5299`, `eec4732f0` | Only the plants of the cells that changed are grown again, and a square whose plants come out the same keeps its meshes | `foliage` (MapMaker's way only) | 157 → 82 / 139 → 66 | 62 → 54 / 58 → 28 | 166 → 81 |
| 5 `202bcd8c5` | Laying the roads: what depends only on the road and the grid is worked out once | shared `paths` | 40 → 8 / 41 → 8 | 1 → 1 / 1 → 2 | 0 |
| 6 `8c24de556` | Asking whether a point is where the edit changed something looks at the rectangles near it | shared `editRegion`, MapMaker only | 20 → 13 / 24 → 11 | 11 → 8 / 12 → 13 | 9 → 11 |
| 7 `2b9f9c4ee` | The faces are kept box by box, so an update costs what the edit touches; those above the level shown are not worked out | shared `facesUpdate`, MapMaker and breakable walls | 45 → 32 / 177 → 69 | 29 → 19 / 46 → 32 | 99 → 72 |
| 8 `df1ab2cde`, `25116f989` | The outlines of the levels above only for the pieces that changed | editor, `mapMeshes` | 68 → 35 / 78 → 41 | 51 → 22 / 40 → 24 | 40 → 35 |
| 9 `25f0ff471` | The level's vertices are written straight into the arrays the graphics card takes | `mapMeshes`, matches too | 5 → 8 / 19 → 17 | 3 → 2 / 6 → 7 | 8 → 6 |
| 10 `be4030327` | A road's meshes move with the ground under them | `pathMeshes` (MapMaker's way only) | 51 → 28 / 112 → 8 | 0 | 0 |
| 11 `4c781bfc7`, `3c07459a1` | A fault put right: after going up a level, a light's panel hung 3.5 cm under the ceiling until its next edit | editor | 0 | 0 | 0 → 19, then about 4 |
| 12 `a3d5a4128` | Only the entities where the ground or a box changed are placed again | editor | 11 → 11 / 6 → 4 | 3 → 0 / 5 → 0 | 4 → 1 |
| 13 `e59c966a3` | The flush check keeps each prop's own contact faces | shared `propFaces` | 2 → 1 / 2 → 1 | 1 → 2 / 2 → 1 | 97 → 33 |
| All of `setMap` | | | 737 → 399 / 984 → 443 | 394 → 212 / 372 → 205 | 755 → 494 |

(Profiled at `258090237`. Five small changes came after: the lamps' look at the ceilings (part 11), the plants' look at
the floors near them, some 15 ms more off part 4, the ground's bounds, some 10 ms more off part 1, two sums in part 8
(section 4), and `582dc70f2`, below. Parts that were not touched read some ms higher on the branch, the glass and the
ground under floors most: they share code with what is no longer run thousands of times a redraw, and the compiler warms
it up less. The totals hold both.)

**Left out, or not worth it in shared code:**
- `dc5586527`, the city kit's facades kept when an edit left them alone: 2.5 → 0.8 ms on Maple Court, 0.8 ms on St.
  Jasper's. Taken out (`258090237`; `cityVisuals.ts` is main's; docs/perf/TRIED.md).
- half of part 5, a grid of the places the roads keep clear, kept between two layings: 1 to 2 ms. Taken out (`582dc70f2`).
<!-- DROP -->

## 3. Before and after

Being measured: the build of 18 December, main and this branch in turn on one machine.
<!-- COMPARE -->

## 4. The same picture: every map, main against this branch

Six of the changed files are also used by a match, by the host and by every page (`mapMeshes`, `pathMeshes`, `foliage`;
shared `paths`, `propFaces`, `facesUpdate`), and versions mix (a page of one version joins a host of another). So every
map in `maps/` (90) was drawn from nothing twice in one process, by main's code (`4032b904c`) and by this branch's, and
compared number for number: every mesh's positions, normals, texture places, colours and corner order (as the 32-bit
numbers the graphics card takes), its material, its place in the world, its instances.

| Way of drawing | Meshes | The very same | The same triangles, another order or split | Different |
|---|---|---|---|---|
| A match, High | 2,924 | 2,924 | 0 | 0 |
| A match, Low | 2,743 | 2,743 | 0 | 0 |
| The same with breakable walls put on every map (up to 12 tiles and 4 set pieces each), High / Low | 3,230 / 3,049 | 3,230 / 3,049 | 0 | 0 |
| Those walls, every other one broken, High / Low | 482 / 482 | 482 / 482 | 0 | 0 |
| MapMaker, Ground | 76,640 | 76,624 | 10 looks | 0 |
| MapMaker, below ground (maps with something there) | 9,220 | 9,169 | 45 looks | 0 |
| MapMaker, every level | 110,091 | 110,075 | 10 looks | 0 |

Also the same number for number on every map: the map as loaded for a match (`loadMap`: the ground's heights, paints and
plants with the roads laid), the same map read again by a joining player, the level's boxes and trim, where every plant
stands, and the flush props' lifts.

The two differences in MapMaker are on purpose, and neither shows:
- the ground of the four maps with cuts (buried tunnels, basements: St. Jasper's, Iron Maw, Sandfall Colosseum, the
  coverage map) is the same triangles in other meshes: a cut square keeps its place, shut, and what is left of it is
  drawn beside it (`…_cut`);
- the faint outlines of the levels above are the same lines, piece by piece.

(All 90 maps at `2848ce527`. The code changed after that only in what an edit does in MapMaker, and by putting two files
back to main's (`cityVisuals.ts`, and the laying in `paths.ts` but for its plan); six maps, those with cuts among them,
were drawn again with the final code: the same result.)

**Against a view drawn from nothing, not only against main** (GPT's ask, 22 December). Main made most of the map again
after an edit; this branch keeps most of it, so what is kept has to be right however it came about.
`editorRedraw.test.ts` takes a small campus (hills, paths, rooms, kit set pieces, four linked copies of a house seated
on the ground) through runs of edits, and after each step compares everything the view shows (every mesh's vertices,
triangles, material, place and instances) with a new view of the same map:
- undo and redo: a set piece moved, turned and deleted; a structure saved with its linked copies, then a copy moved,
  turned and deleted; a style changed, another level, every level, a copy edited in place; seen from the level below, a
  long house turned about its middle and a wall moved 12 m one way and 7 m the other ("the view after edits is what a
  fresh view draws", five tests). The last two came from the lead's reading of the change and found a fault each: the
  wash on the floor below and the outlines above were left as they were, because plain sums said nothing had changed
  (the outlines' on main too). Put right in `25116f989`: the bays are compared one by one, the corners mixed;
- a Test and back, again and again ("a Test and back"): four edits, each also undone, with a Test after every one, eight
  in a row. Each Test is a match's own view (`GameView.buildMap` of the map as played) on MapMaker's engine, closed
  again. Back in MapMaker none of the map's parts is made again, its scene holds as many meshes, nodes, geometries,
  materials and textures as before the Test, and the view is a new view's. No fault was found. Four were planted, one at
  a time, to see that the test can fail: it caught the match writing into the ground the two share, dropping one of
  MapMaker's meshes and moving one; the match using up MapMaker's own face lists changes nothing drawn, and passed;
- what is kept for an undo stays the same size however long a slider is dragged or the ground is sculpted ("what is kept
  for an undo").

## 5. The match itself

Being measured.
<!-- MATCH -->

## 6. Memory over a long session (measured only, nothing changed for it)

Being measured.
<!-- MEMORY -->

## 7. What is left

In the order of what each would give a moved set piece or a Save (ms at 2.5x):

1. **`buildMapGeometry` and `buildMapDecor`: about 95 ms of a moved set piece** (70 for the boxes, asked for twice, 26
   for the trim). One tile changed, and every tile's boxes are worked out again. Keeping each tile's own while the tile
   is the very same object would take most of it. They are in `geometry.ts`, held by ART02-G2 (`wip/art02-frieze`):
   after the friezes land.
2. **The editor round the view: 90 to 130 ms of every edit** (`EditorApp.refresh` outside `setMap`): the selected
   pieces' outlines (`selectedPieceOutlines`, 19 for ten copies; one definition's outline is worked out for each copy),
   the inspector and "My pieces" drawn again whole (27 and 23).
3. **Plants, 50 to 80:** a square of plants that did change makes its mesh again by copying the model's mesh (15 to 20
   of it); the kept mesh could take the new places instead.
4. **Window glass, 30 to 40 of a moved set piece:** all 415 panes of St. Jasper's are drawn again when one changed; by
   32 m square, as the plants are, it would be a few. `glassVisuals.ts` is a match's file too.
5. **Which faces show, 30 to 70**, and **the ground kept under floors, 13 to 30:** both walk all 22,000 boxes once.

## 8. How it was measured

- **Builds in turn on one machine.** `tools/perf/mapmaker-compare.mjs` (new, in this branch) opens each build in its own
  browser, one after another, the order turned round every pass, and makes the gate's own edits: the Save of a one-bay
  house (a basement and an upper room added) with ten linked copies, or one, undone and done again; the last set piece
  moved a cell and back; an opening made with the Build tool; a set piece's walls made breakable and whole again. It
  times `EditorApp.refresh` and `EditorView.setMap`, as `mapmaker-times.mjs` does. `THROTTLE=2.5` slows the page's
  script 2.5 times (Chromium's own throttle), about CI's runners.
- **The profiles** (section 1 and 2) are Chromium's, five samples a millisecond, of builds that keep their function names
  (`vite build --minify false`), at 2.5x.
- **The machine:** a container with 4 cores and 15 GB, software drawing, shared with the other lanes' builds and tests.
  Absolute times are this machine's; the ratio between builds run in turn is what counts.
