# MM-SAVE: MapMaker's redraw after a structure edit

Lane A's helper, 2026-12-22 (owner: "Profile the full-map redraw and pursue incremental updates benefiting both MapMaker
Save and St. Jasper's. Preserve existing performance thresholds"). Branch `wip/fix-mm-save`; main is `4032b904c`.

CI's MapMaker gate times one thing here: the Structure Designer's Save of a one-bay house with ten linked copies on St.
Jasper's, its undo step taken back and done again (`design_save_ms`, at most 600 ms times the runner's speed). The gate, its
limit and how it is timed are as they were. What it times is one redraw of the map after an edit (`EditorApp.refresh`, most of
it `EditorView.setMap`), the same redraw every edit makes: moving a set piece, a Build tool room, a breakable wall.

<!-- RESULT -->

## 1. What the redraw was made of

<!-- PROFILE -->

## 2. What changed, and what each change buys

<!-- COMMITS -->

## 3. Before and after

<!-- COMPARE -->

## 4. The same picture: every map, main against this branch

Six of the changed files are also used by a match, by the host and by every page (`mapMeshes`, `pathMeshes`, `foliage`; shared
`paths`, `propFaces`, `facesUpdate`), and versions mix (a page of one version joins a host of another). So every map in `maps/` (90) was drawn from nothing twice in one process, by main's code
(`4032b904c`) and by this branch's, and compared number for number: every mesh's positions, normals, texture places, colours
and corner order (as the 32-bit numbers the graphics card takes), its material, its place in the world, its instances.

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
- the ground of the four maps with cuts (buried tunnels, basements: St. Jasper's, Iron Maw, Sandfall Colosseum, the coverage
  map) is the same triangles in other meshes: a cut square keeps its place, shut, and what is left of it is drawn beside it
  (`…_cut`);
- the faint outlines of the levels above are the same lines, piece by piece.

## 5. The match itself

<!-- MATCH -->

## 6. Memory over a long session (measured only, nothing changed for it)

<!-- MEMORY -->

## 7. What is left

<!-- LEFT -->

## 8. How it was measured

- **Builds in turn on one machine.** `tools/perf/mapmaker-compare.mjs` (new, in this branch) opens each build in its own browser,
  one after another, the order turned round every pass, and makes the gate's own edits: the Save of a one-bay house (a basement
  and an upper room added) with ten linked copies, or one, undone and done again; the last set piece moved a cell and back; an
  opening made with the Build tool; a set piece's walls made breakable and whole again. It times `EditorApp.refresh` and
  `EditorView.setMap`, as `mapmaker-times.mjs` does. `THROTTLE=2.5` slows the page's script 2.5 times (Chromium's own throttle),
  about CI's runners.
- **The profiles** (section 1 and 2) are Chromium's, five samples a millisecond, of builds that keep their function names
  (`vite build --minify false`), at 2.5x.
- **The machine:** a container with 4 cores and 15 GB, software drawing, shared with the other lanes' builds and tests. Absolute times
  are this machine's; the ratio between builds run in turn is what counts.
