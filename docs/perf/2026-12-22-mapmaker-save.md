# MM-SAVE: MapMaker's redraw after a structure edit

Lane A's helper, 2026-12-22 (owner: "Profile the full-map redraw and pursue incremental updates benefiting both MapMaker
Save and St. Jasper's. Preserve existing performance thresholds"). **On main since 22 December, 08:46 UTC**
(`e15482852`, CI run 51005274925, green the first time); it was branch `wip/fix-mm-save`, its code final at `25116f989`.
Which commit each number was measured on: the table in section 9. **▢ marks a number still to be measured** (both mains
in turn on one machine, the match's own steps).

CI's MapMaker gate times one thing here: the Structure Designer's Save of a one-bay house with ten linked copies on St.
Jasper's, its undo step taken back and done again (`design_save_ms`, at most 600 ms times the runner's speed). What it
times is one redraw of the map after an edit (`EditorApp.refresh`, most of it `EditorView.setMap`), the same redraw
every edit makes: moving a set piece, a Build tool room, a breakable wall.

**In short**
- **The gated Save takes half as long**: 458 ms before, 170 to 243 in five runs since, on CI (section 3). The 600 ms
  budget, the gate and how it is timed are as they were.
- So do the other edits that redraw the map: a set piece moved on St. Jasper's 431 → 235 ms, a structure with ten linked
  copies edited where it stands 199 → 119. A breakable wall takes what it took, about 157 ms.
- **Pressing Save in the designer and going back to the map is no quicker**: 1,260 ms before, 1,126 to 1,523 since
  (1,343 in the middle; whether that is a little slower or chance, five runs do not tell: ▢). That is what a map maker
  waits for after a Save. The view drops the map while the designer is open and draws all of it again on return. It is
  the first thing left to gain (section 8).
- Nothing drawn differs, in MapMaker or in a match (section 4).
- Memory: what the view holds is about what it was (237 MB against 241). The whole browser, both mains in turn: ▢.
- All times are the page's own script, with software drawing. What a graphics card still has to show is at the end of
  section 3.

## 1. What the redraw was made of

CI's own times that started this (a run of 21 December, on a slow runner: 2,170 ms) were 686 ms for the Save's redraw,
586 of it in `setMap`; 715 (589) for moving a set piece on St. Jasper's; 238 (182) for a breakable-wall edit. The
profiles below are of main on this machine, the page's script slowed 2.5 times (about CI's runners; how: section 9). The
Saves are the gate's: undone, then done again.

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
- half of part 5, a grid of the places the roads keep clear, kept between two layings: 1 to 2 ms. Taken out
  (`582dc70f2`).

## 3. Before and after

### On CI: the runs with the change against 86 before it

The gate has run on code with this change five times: before it landed (run 51005274925, `cc94180a7`), on the next check
that carried it (51014357128, `730b467e6`), in main's nightly (51033893465, `0a3a04951`) and on the two joint checks of
22 December (51040937005, `12fadc3ed`, and 51053349029, `02c058eef`). The four later ones carry other changes too.
Before it: 90 timings in 86 runs since 20 December. One runner can be half as quick as the next, so each time stands
twice: as measured, and for a runner of 1,500 ms by its job's own speed baseline (the one the gate uses; it calls 1,800
usual, the five had 1,467, 1,626, 2,053, 2,283 and 1,689). The runs stand in that order.

| What is drawn again (`EditorApp.refresh`), ms | Before, as measured: the middle (10th to 90th percentile) | With it, as measured | Before, on a runner of 1,500 | With it, on a runner of 1,500 | Beside runs on as quick a runner |
|---|---|---|---|---|---|
| **Save with ten copies, undone and done again (gate: 600)** | 562 (441 to 754) | **227, 202, 233, 370, 232** | 458 (387 to 548) | **232, 186, 170, 243, 206** | ×0.45 |
| Set piece moved (reported) | 516 (401 to 739) | 230, 252, 336, 421, 255 | 431 (344 to 501) | 235, 233, 245, 277, 226 | ×0.57 |
| A structure with ten linked copies edited where it stands (gate: 600) | 251 (185 to 361) | 98, 127, 173, 181, 156 | 199 (153 to 268) | 100, 117, 126, 119, 139 | ×0.60 |
| An opening in a one-bay building, Build tool (gate: 200) | 155 (114 to 206) | 114, 105, 138, 177, 137 | 123 (101 to 151) | 117, 97, 101, 116, 122 | ×0.87; by chance in 2.5% |
| Breakable walls on a set piece (reported) | 197 (150 to 248) | 152, 170, 194, 241, 208 | 157 (134 to 196) | 155, 157, 142, 158, 185 | ×1.00 |
| **Save pressed in the designer and back on the map** (reported) | 1,550 (1,254 to 2,077) | **1,101, 1,380, 1,888, 2,317, 1,512** | 1,260 (1,152 to 1,443) | **1,126, 1,273, 1,379, 1,523, 1,343** | ×1.04; by chance in 18% |

(The last column: a line through the 90 timings before, time against the runner's baseline, and how far from it the five
are on average. "By chance": how often five timings picked at random from those before are as far off on that side; for
the first three rows never, in 40,000 picks.)

**The budget is kept.** `package.json`'s limits, `mapmaker-times.mjs` and CI's workflow are the same files as before the
change. As the gate read the five runs, its limits grown by the runner's speed (×1.00, ×1.00, ×1.19, ×1.27, ×1.00):

| ms, and the limit of that run | 51005274925 | 51014357128 | 51033893465 | 51040937005 | 51053349029 |
|---|---|---|---|---|---|
| Save with ten copies | 227 of 600 | 202 of 600 | 233 of 712 | 370 of 765 | 232 of 600 |
| Structure edited where it stands | 98 of 600 | 127 of 600 | 173 of 712 | 181 of 765 | 156 of 600 |
| Build tool's opening | 114 of 200 | 105 of 200 | 138 of 237 | 177 of 255 | 137 of 200 |
| Test pressed to the match ready | 5,489 of 10,000 | 5,987 of 10,000 | 8,366 of 11,867 | 9,052 of 12,750 | 7,885 of 10,000 |

(Corrected on 22 December: earlier versions of this note held the breakable wall against the 200 ms. That limit is the
Build tool's opening; the breakable wall has none.)

**Save pressed and back is what a map maker waits for** after changing a structure. This change does nothing for it: the
view drops the map while the designer is open and draws all of it again on return (section 8, 1). What got quicker is
every redraw after that: undoing the Save, doing it again, editing the structure on the map.

### On one machine, the builds in turn

**Main before the change and main with it, both on today's St. Jasper's** (`ab42c360f` and `e15482852`; GPT's ask, 22
December): before, with, with, before, each in a browser of its own, the page's script at full speed. ▢ rounds of edits
and ▢ of Tests. **These are not the numbers of the two commits as they landed:** CI's builds of both hold the St.
Jasper's of that morning (`78ca6b16d`), and main's current file (`bff8777e5`) was put into both in its place.

| ms: the middle (least to most) | Before, as measured | With it, as measured | Before, on a runner of 1,500 | With it, on a runner of 1,500 | With it less before, round by round | Do the ranges meet |
|---|---|---|---|---|---|---|
| **Save pressed in the designer and back on the map, one copy** | ▢ | ▢ | ▢ | ▢ | ▢ | ▢ |
| **The same, ten copies** | ▢ | ▢ | ▢ | ▢ | ▢ | ▢ |
| That Save undone and done again, one copy | ▢ | ▢ | ▢ | ▢ | ▢ | ▢ |
| That Save undone and done again, ten copies (what the gate times) | ▢ | ▢ | ▢ | ▢ | ▢ | ▢ |
| Test pressed to the match ready | ▢ | ▢ | ▢ | ▢ | ▢ | ▢ |
| Back from a Test to MapMaker drawn | ▢ | ▢ | ▢ | ▢ | ▢ | ▢ |
| The first edit after a return (a set piece moved) | ▢ | ▢ | ▢ | ▢ | ▢ | ▢ |

**18 December, 22 December and this change**, on the map before its repairs (ms; the page's script slowed 2.5 times; six
edits each: the middle, least to most):

| | 18 December (`3930f828b`) | 22 December (`4032b904c`) | With the change (`25116f989`) |
|---|---|---|---|
| Save with ten copies, undone and done again | 786 (525 to 954) | 791 (599 to 939) | 365 (285 to 454) |
| The same with one copy | 497 (294 to 587) | 422 (324 to 523) | 199 (129 to 221) |
| Set piece moved | 935 (633 to 1,320) | 916 (538 to 965) | 326 (273 to 409) |

So nothing had crept in between the two dates: the older build is as slow as the newer one on the same machine, with one
copy and with ten. The rise in CI's numbers over those days (`docs/perf/2026-12-20-mapmaker-save-ci.md`) was not the
code's.

**A breakable wall, alone on the machine** (GPT's ask: the first pass had read 154 ms against 94 without the slowdown,
with another test starting beside it). Main `4032b904c` and this change in turn, the whole redraw in ms:

| | Main: the middle (10th to 90th percentile) | With the change | Load before each round |
|---|---|---|---|
| No slowdown, 24 edits each | 92 (79 to 129) | 98 (74 to 131) | 3.4 and 2.1; 2.5 and 1.9 |
| Slowed 2.5 times, 12 each | 259 (182 to 329) | 230 (183 to 350) | 2.7; 2.4 |

Edit by edit the change is 1 ms quicker in the middle, slower in 11 of the 24: noise. It gives this edit nothing,
because main already kept everything the edit does not touch; its time goes on every tile's boxes and trim and all the
window glass (section 8, 2 and 5).

### What this measured, and what a graphics card still has to show

**Measured, and the same on any card:** how long the page's script works after an edit (`refresh`, `setMap`), how much
of the map is made again, what is kept in memory by the page, and that the vertices handed to the card are the same
numbers. All of it with software drawing (SwiftShader), on CI's runners and on this machine.

**Not measured; a real card has to show it:**
- the time from the edit to the picture. After the script the changed meshes go to the card and a frame is drawn;
  software drawing takes longer over one frame than the script over the whole redraw, so the difference drowns in it;
- whether the frame after an edit stutters. Less goes to the card now (of the ground only the points that moved, of the
  plants only the squares that changed); that should be easier on it, but nobody has seen it yet;
- the card's own memory over a long session. The engine's own counts are in section 6; what a driver keeps behind them
  is not visible from here;
- the owner's own times: how quick their PC is beside a CI runner is not known here.

To see it on a PC: St. Jasper's in MapMaker, a house with ten linked copies, a change in the designer, **Save and go
back**, then Ctrl+Z and Ctrl+Y a few times. Undo and redo are what should feel quicker; going back should not.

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
were drawn again at `5df0065e5`: the same result. Since then only what an edit keeps changed.)

**Against a view drawn from nothing, not only against main** (GPT's ask, 22 December). Main made most of the map again
after an edit; this branch keeps most of it, so what is kept has to be right however it came about.
`editorRedraw.test.ts` takes a small campus (hills, paths, rooms, kit set pieces, four linked copies of a house seated
on the ground) through runs of edits, and after each step compares everything the view shows (every mesh's vertices,
triangles, material, place and instances) with a new view of the same map:
- undo and redo: a set piece moved, turned and deleted; a structure saved with its linked copies, then a copy moved,
  turned and deleted; a style changed, another level, every level, a copy edited in place; the level below, with what
  stands over it moved and turned ("the view after edits is what a fresh view draws", five tests);
- a Test and back, again and again ("a Test and back"): four edits, each also undone, with a Test after every one, eight
  in a row. Each Test is a match's own view (`GameView.buildMap` of the map as played) on MapMaker's engine, closed
  again. Back in MapMaker none of the map's parts is made again, its scene holds as many meshes, nodes, geometries,
  materials and textures as before the Test, and the view is a new view's. No fault was found. Four were planted, one at
  a time, to see that the test can fail: it caught the match writing into the ground the two share, dropping one of
  MapMaker's meshes and moving one; the match using up MapMaker's own face lists changes nothing drawn, and passed;
- what is kept for an undo stays the same size however long a slider is dragged or the ground is sculpted ("what is kept
  for an undo").

**Random runs** (a one-off script on the same campus, not kept as a test): 22 series, 1,560 steps in all (934 edits, 205
times up to three undos, 41 redos, 351 changes of what is shown). The edits: set pieces, copies, props, lights, blocks,
rooms, paths, water, brush strokes with their live preview, a Save with other storeys, themes, paints, movers, breakable
walls, several at once, another map opened in the same view and back; levels, every level, hidden parts, see-through
ground and a copy edited in place in between. After every step the view, and the boxes it says are shown, were compared
with a new view's: the same each time. The same runs on two real maps with ten copies of a house placed on them (St.
Jasper's 14 and 36 steps, Iron Maw 30 and 30): the same each time. Three things were left out of the comparison because
main kept them too:
- plants stay as they are while a piece moves without its outline changing to the metre (main's rule, on purpose);
- a block with no material of its own that is drawn by itself (a breakable one, say) keeps the old theme's paint after
  the Structure theme changes, until the block is edited;
- the ground past the border keeps the edge's old heights after the edge is sculpted, until the map is opened again.

The last two are small faults from before this change (seen on `4032b904c`), on the bug list for a fix batch.

**In the browser:** main's nightly run with the change (51033893465, `0a3a04951`) passed every MapMaker flow it has (15,
and the save recovery's). Its one red job is `splitpose`, which ran out of its job's time on a slow runner.

### Two faults found in review

Both came from the lead's reading of the change, not from the tests there were. Each was a plain sum used to say
"nothing changed over the level being edited", and a plain sum can stay the same while what it adds up moves:

| What stayed wrong on screen, a level below ground being edited | Since | Test (failing first, `f3e9ca2b7`) | Put right (`25116f989`) |
|---|---|---|---|
| The wash on the floor being edited, which shows where a building stands over it: a long house turned about its middle left the wash as it was | part 8 of this branch | "from the level below: a long house over it turned about its middle; the wash on the floor being edited turns with it" | the bays are compared one by one |
| The faint outline of a wall on the level above, moved 12 m one way and 7 m the other: it stayed where it had been | main | "from the level below: a wall over it moved 12 m along and 7 m across; its outline goes with it" | the corners are mixed into a hash, not added up |

Every other key and sum the branch uses to keep something was read again for the same weakness, by the lead and by me:
none found. Both tests are in `editorRedraw.test.ts`.

## 5. The match itself

▢ (loading a map, a joining player, walls broken: script only, both mains in turn)

## 6. Memory (measured only, nothing changed for it)

**What the view itself holds.** MapMaker's view of St. Jasper's (the map of the morning of 22 December), in Node (the
models are boxes there, so their own size is not in it; the same each time):

| | Before | Now |
|---|---|---|
| Script heap, map open → after 12 edits | 225 → 238 MB | 213 → 222 MB |
| Arrays outside it | 16 → 17 MB | 24 → 24 MB |
| Together | 241 → 254 MB | **237 → 246 MB** |
| Vertices and indices on the graphics card | 22.6 MB | 22.6 MB |

The level's vertices are now written as the arrays the card takes, which live outside the script heap; before they were
plain lists inside it, at twice the size.

**The whole browser on CI, while the map opens and its navigation check runs** (resident memory of all its processes, as
the gate reads it). The peak goes with how quick the check runs (11 MB more for each second less), so each run stands
beside a line through the 90 readings before it, memory against the check's time:

| Run | Its check took | Peak, MB | off the line | Left after the check, MB | off the line |
|---|---|---|---|---|---|
| The 86 before: the middle (least to most) | 21.6 s (13.0 to 36.2) | 2,521 (2,342 to 2,652) | ±42 | 2,292 (2,210 to 2,495) | ±53 |
| 51005274925, `cc94180a7` | 16.6 s | 2,687 | +108 | 2,558 | +215 |
| 51014357128, `730b467e6` | 16.2 s | 2,577 | −8 | 2,365 | +19 |
| 51033893465, `0a3a04951` | 23.3 s | 2,439 | −53 | 2,224 | −73 |
| 51040937005, `12fadc3ed` | 29.3 s | 2,474 | +41 | 2,344 | +78 |
| 51053349029, `02c058eef` | 18.6 s | 2,582 | +32 | 2,317 | −10 |

The first run read above every run before it, and that raised the question. The four since are 3 and 4 MB above the line
on average, where one run is off it by 42 and 53: nothing to see. (All five: 24 and 46 MB, most of it the first run's.)
What made the first one high is not known.

**The whole browser here, both mains in turn** (GPT's ask; the rounds of section 3, read the same way). ▢

| MB: the middle (least to most) | Before | With it | With less before, round by round | Do the ranges meet |
|---|---|---|---|---|
| Peak while the map opens, ▢ opens each | ▢ | ▢ | ▢ | ▢ |
| of it the page / the graphics process | ▢ | ▢ | ▢ | ▢ |
| Left after the check | ▢ | ▢ | ▢ | ▢ |
| Left after a forced collection | ▢ | ▢ | ▢ | ▢ |
| Peak over Saves pressed, one copy / ten copies | ▢ | ▢ | ▢ | ▢ |
| Peak over that Save undone and done again, one copy / ten copies | ▢ | ▢ | ▢ | ▢ |
| Peak over a Test and back | ▢ | ▢ | ▢ | ▢ |

**After repeated Test and return** (five of each main; a set piece moved a cell and back between them; read after a
forced collection). **Neither build has lane B's fixes of 22 December for what an ended match leaves behind**
(LOADORDER-DISPOSE, ENDED-SCENE, LEAVE-PROMPT-HOLDS). So what is left after a return can hold a whole ended match, on
both sides alike: one left while its files were still coming for up to 90 seconds, one whose shaders were still being
made until the next match ends. The table says how many there were and how long after the return it was read; the last
return was read once more, when the 90 seconds were over. (The leave prompt's fault cannot show here: a page driven by a
script leaves the prompt out.)

| After each of the five returns | Before | With it |
|---|---|---|
| All processes, MB | ▢ | ▢ |
| The page's script heap and arrays, MB | ▢ | ▢ |
| Read so many seconds after it | ▢ | ▢ |
| Ended matches still held then | ▢ | ▢ |
| The last return, read again: seconds after it / all processes / heap and arrays / ended matches held | ▢ | ▢ |

What one more return leaves, from the second on:

| MB a return | Before | With it |
|---|---|---|
| All processes | ▢ | ▢ |
| The page's script heap | ▢ | ▢ |
| Arrays outside it | ▢ | ▢ |
| The page, the rest | ▢ | ▢ |
| The graphics process | ▢ | ▢ |
| The browser and its other processes | ▢ | ▢ |

**Seven Tests and returns in one session, with the change only** (lane A's lead, 22 December, build `853afde93`, one
run). Script heap after a forced collection, MB: MapMaker empty 72, the map open 392, back from each Test 469, 568, 538,
539, 540, 540, 615. The page's process at rest: 1.48 to 1.51 GB after returns 2 to 6, 1.62 after the seventh. One ended
match's scene stays held from the second return on, never two. By reading, nothing this change keeps can hold it:
MapMaker's view is parked for a Test, not thrown away, and what the change keeps there is MapMaker's own; the four
stores it added outside the view hold ids and numbers (`editorView.ts` `makers`, `makersById`; `pathMeshes.ts` `liftOf`
and `paths.ts` `layPlans`, both weak); it added no listener, observer or timer. Older than this change: the faces
MapMaker hands to the match it tests (`facesUpdate.ts` `handed`, lines 365 and 386; 264 and 285 before it), a second
full set, no meshes, from the match's start until the return. Whether the main before it does the same: the table above.
(Between two versions the heap alone misleads: the level's vertices are now arrays outside it, `mapMeshes.ts:94`.)

**What a long drag leaves in the undo history** (St. Jasper's; the heap let go when the steps are dropped, after forced
collections, in Node; the history's own code was not touched). However long the drag, it is one step, and the
history keeps the last 500:

| A drag | What its step holds | Size |
|---|---|---|
| A slider (time of day, weather, haze, a copy's Height) | one change, made when it is let go: while it moves the view only previews it | 0.6 to 1.7 KB |
| A sculpt or ground paint stroke | the box of the ground it touched, before and after | 10 KB for 100 m with an 8 m brush; 300 KB for one over the whole map |
| Paint, Walls, Scatter or Erase dragged | every thing it changed, before and after | about 0.5 KB each: 150 KB for 300 |

So 500 slider drags hold under 1 MB. What could add up is hundreds of strokes over the whole map (145 MB for 500).

## 7. What a Save still goes through whole, and why

Undone or done again, a ten-copy Save on St. Jasper's makes 60 to 70 of the view's 3,900 meshes again; the copies' own
parts come back as they were, and the ground, the roads, the build limit and every other entity stay. What is still done
whole for a small change (ms at 2.5x, undo / redo, ten copies):

| What | ms | Why still whole |
|---|---|---|
| The plants of every 32 m square a copy stands in | 82 / 63 | a square's plants of a kind are one mesh, made by copying the model's: one plant fewer and it is made again (section 8, 4) |
| Finding what changed: every drawn box, and every box above, against the last ones | 61 / 104 | an edit does not say which boxes it changed. Looking cannot be wrong; being told would need every command to be right about it. Only the changed boxes' faces are worked out |
| The level's meshes of every 48 m square a copy stands in | 24 / 52 | a square's faces of a material are one mesh; smaller squares would be more meshes to draw every frame |
| The ground kept under the floors, all 19,481 points | 28 / 31 | `terrainUnderFloors` is the one a match plays by (`settle.ts`): MapMaker shows what is played because it is the same call |
| The remains of the ground's cut squares, the outlines of buried pieces, the city kit's shared box | a few | one mesh each for the whole map, only when a cut or the ground changed; too small to be worth more code |
| Round the view: "My pieces", the inspector, the selected pieces' outlines | 90 to 130 | outside `setMap`, not touched here (section 8, 3) |

A moved set piece also has every tile's boxes and trim worked out again (45 of `setMap`, and as much again outside it)
and all the map's window glass, because some of its parts are tiles (section 8, 2 and 5).

## 8. What is left to gain

First what a map maker would notice most, then what each would give a moved set piece or a Save (ms at 2.5x):

1. **Save and Back to map: 1.1 to 1.5 s on a CI runner of 1,500, the whole map drawn again.** The designer's little map
   is drawn by the same view, in place of the map, so the map's meshes are gone when the designer closes. If the
   designer drew in a view of its own and the map's stayed hidden as it was, Back would redraw the copies only: about
   what doing the Save again takes, some 230 ms. An `EditorView` already is a scene with all its own state. What stands
   in the way: five tools take hold of the one there is when MapMaker starts (paths, routes, measuring, the map test's
   overlay, the plan view) and the walkable overlay when it is first shown, and what the View menu switches would have
   to follow from one view to the other. While designing, memory would be the map's plus the little one's. Not started:
   an item of its own.
2. **`buildMapGeometry` and `buildMapDecor`: about 95 ms of a moved set piece** (70 for the boxes, asked for twice, 26
   for the trim). One tile changed, and every tile's boxes are worked out again. Keeping each tile's own while the tile
   is the very same object would take most of it. They are in `geometry.ts`, which the friezes'
   branch held while this was made; it has landed since.
3. **The editor round the view: 90 to 130 ms of every edit** (`EditorApp.refresh` outside `setMap`): the selected
   pieces' outlines (`selectedPieceOutlines`, 19 for ten copies; one definition's outline is worked out for each copy),
   the inspector and "My pieces" drawn again whole (27 and 23).
4. **Plants, 50 to 80:** a square of plants that did change makes its mesh again by copying the model's mesh (15 to 20
   of it); the kept mesh could take the new places instead.
5. **Window glass, 30 to 40 of a moved set piece:** all 415 panes of St. Jasper's are drawn again when one changed; by
   32 m square, as the plants are, it would be a few. `glassVisuals.ts` is a match's file too.
6. **Which faces show, 30 to 70**, and **the ground kept under floors, 13 to 30:** both walk all 22,000 boxes once.

## 9. How it was measured

**Which commit each number is of:**

| Numbers | Before | With the change |
|---|---|---|
| The profiles, and what each part buys (1, 2, 7) | `20dff45d2` | `258090237` |
| CI's gate (3) | 86 runs of 86 commits, 20 to 22 December, all without the change | `cc94180a7`; and, with others' changes, `730b467e6`, `0a3a04951`, `12fadc3ed`, `02c058eef` |
| Today's St. Jasper's, both mains in turn (3) | `ab42c360f` | `e15482852` |
| The first pass, on the map before its repairs (3) | `3930f828b` (18 December) and `4032b904c` | `25116f989` |
| Every map drawn (4) | `4032b904c` | `2848ce527`; six maps again at `5df0065e5` |
| The match's own steps (5) | `ab42c360f` | `e15482852` |
| Memory (6) | `ab42c360f` | `e15482852` |

`ab42c360f` is the main this change landed on, `e15482852` that main with it: nothing else differs between them but
notes. The two clients are CI's own builds of those commits (release page `main-latest`, their checksums compared),
alike in every file that is no script. One file was exchanged in both, the same bytes in each: CI's builds hold the St.
Jasper's of that morning (`78ca6b16d`); in its place stands the one on main since 22 December, 13:30 UTC (`bff8777e5`,
with that day's walks and the level way in to the pool). So the comparison is of the two versions of the code on today's
map, not of the two commits as they landed. What the view holds in Node (6) was read on that morning's map
(`78ca6b16d`); the profiles and the first pass were made on the map as it was from 18 December until then.

- **Both mains in turn** (GPT's ask): a one-off script. A round opens the two one after the other, each in a browser of
  its own, the order turned round every round; it reads the browser's memory while the map opens and its navigation
  check runs, as the gate does (resident memory of every process, ten times a second), then makes the edits or the
  Tests, reading again after each kind, before and after a forced collection, and counting the scenes of ended matches
  still in the heap (as `tools/perf/memory-probe.mjs` does). The runner's baseline is taken before and after, as the
  gate takes it.
- **The first pass, builds in turn.** `tools/perf/mapmaker-compare.mjs` (new with this change) opens each build in its
  own browser, one after another, the order turned round every pass, and makes the gate's own edits: the Save of a
  one-bay house (a basement and an upper room added) with ten linked copies, or one, undone and done again; the last set
  piece moved a cell and back; an opening made with the Build tool; a set piece's walls made breakable and whole again.
  It times `EditorApp.refresh` and `EditorView.setMap`, as `mapmaker-times.mjs` does. `THROTTLE=2.5` slows the page's
  script 2.5 times (Chromium's own throttle), about CI's runners.
- **The profiles** (section 1 and 2) are Chromium's, five samples a millisecond, of builds that keep their function
  names (`vite build --minify false`), at 2.5x.
- **The machine:** a container with 4 cores and 15 GB, software drawing, shared with the other lanes' builds and tests.
  Absolute times are this machine's; the ratio between builds run in turn is what counts.
