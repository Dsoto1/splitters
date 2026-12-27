# MM-SAVE: MapMaker's redraw after a structure edit

Lane A's helper, 2026-12-22 (owner: "Profile the full-map redraw and pursue incremental updates benefiting both MapMaker
Save and St. Jasper's. Preserve existing performance thresholds"). **On main since 22 December, 08:46 UTC**
(`e15482852`, CI run 51005274925, green the first time); it was branch `wip/fix-mm-save`, its code final at `25116f989`.
Which commit each number was measured on: the table in section 9. Not timed apart: the match's own steps (section 5).

CI's MapMaker gate times one thing here: the Structure Designer's Save of a one-bay house with ten linked copies on St.
Jasper's, its undo step taken back and done again (`design_save_ms`, at most 600 ms times the runner's speed). What it
times is one redraw of the map after an edit (`EditorApp.refresh`, most of it `EditorView.setMap`), the same redraw
every edit makes: moving a set piece, a Build tool room, a breakable wall.

**In short**
- **The gated Save takes half as long**: on CI 458 ms before, 235 in the middle of thirteen runs since (170 to 318;
  section 3). Before, 13 of 90 timings were over the gate's limit; since, none has passed 57% of it. The 600 ms budget,
  the gate and how it is timed are as they were.
- The other edits that redraw the map gain less: a set piece moved on St. Jasper's 431 → 246 ms (×0.59), a structure
  with ten linked copies edited where it stands 199 → 125 (×0.62), an opening made with the Build tool 123 → 114
  (×0.86). A breakable wall takes what it took, about 158 ms.
- **Pressing Save in the designer and going back to the map: no difference established.** On CI 1,260 ms before, 1,273
  since (1,126 to 1,523); both mains in turn on one machine, 2,400 ms before and 2,258 with it for one copy, 2,993 and
  2,451 for ten, ranges that meet (section 3). That is what a map maker waits for after a Save. The view drops the map
  while the designer is open and draws all of it again on return. It is the first thing left to gain (section 8).
- Every mesh is drawn as before, in MapMaker and in a match (section 4).
- **One thing broke: an edited lamp keeps its old light on beside the new one**, so in MapMaker a lamp turned down
  lights its room more than before. That is new with this change. A lamp hidden by a change of level or taken away shone
  on before it too; now more of them do. A match is not touched. Found on 23 December in the pictures of both mains, not
  by a test (section 4, "Hidden lamps shine on"); put right by `9f1a60780` (section 10).
- Memory: what the view holds is about what it was (237 MB against 241), and no difference was established in the whole
  browser while the map opens, or in what is left after an edit or after a Test and return.
- **The browser's memory peak while Saves are pressed in the designer** was 173 to 508 MB higher in all four pairs of
  visits (3,704 to 3,835 MB against 3,324 to 3,651). Measured again on 27 December, on a machine left alone: it was
  garbage the browser had not collected yet; both mains peak alike, and nothing is to be repaired (section 6, "The cause,
  measured"). The first Test of a session peaked higher too, 5,618 MB against 5,029, but that is one Test each.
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
| 2 `31a9fbff4`, `2848ce527` | An entity's last two looks are kept, so an undo shows them again (never a lake's). A kept lamp shines on, which is a fault: section 4 | editor | 21 → 2 / 17 → 0 | 4 → 1 / 4 → 0 | 0 |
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
- part 9 gives an edit nothing. It stays for the memory: 18 MB less script heap for 8 MB more arrays outside it (section
  6). Whether a match builds its level quicker with it was not timed.

## 3. Before and after

### On CI: thirteen runs with the change against 86 before it

Thirteen runs started until 22 December, 22:00 UTC timed code with this change. Five were on the St. Jasper's it landed
with (`78ca6b16d`): the check it landed on, 51005274925 (`cc94180a7`), then 51014357128 (`730b467e6`), main's nightly
51033893465 (`0a3a04951`), 51040937005 (`12fadc3ed`) and 51053349029 (`02c058eef`). Eight were on today's map
(`bff8777e5`): 51076555839, 51098517176, 51117161164, 51132589685, 51149028624, 51163940691, 51173641834 and
51178767873. All but the first carry others' changes too. Before it: 90 timings in 86 runs since 20 December. One runner
can be half as quick as the next, so each time stands twice: as measured, and for a runner of 1,500 ms by its job's own
speed baseline (the one the gate uses; it calls 1,800 usual, the thirteen had 1,467 to 2,645).

| What is drawn again (`EditorApp.refresh`), ms | Before, as measured: the middle (10th to 90th percentile) | With it, as measured: the middle (least to most) | Before, on a runner of 1,500 | With it, on a runner of 1,500 | of it the first five; the eight on today's map | Beside runs on as quick a runner |
|---|---|---|---|---|---|---|
| **Save with ten copies, undone and done again (gate: 600)** | 562 (441 to 754) | **283 (202 to 429)** | 458 (387 to 548) | **235 (170 to 318)** | 206; 258 | ×0.52 |
| Set piece moved (reported) | 516 (401 to 739) | 269 (230 to 521) | 431 (344 to 501) | 246 (218 to 295) | 235; 263 | ×0.59 |
| A structure with ten linked copies edited where it stands (gate: 600) | 251 (185 to 361) | 143 (98 to 256) | 199 (153 to 268) | 125 (100 to 172) | 119; 126 | ×0.62 |
| An opening in a one-bay building, Build tool (gate: 200) | 155 (114 to 206) | 134 (87 to 182) | 123 (101 to 151) | 114 (88 to 131) | 116; 107 | ×0.86 |
| Breakable walls on a set piece (reported) | 197 (150 to 248) | 195 (152 to 303) | 157 (134 to 196) | 158 (142 to 247) | 157; 167 | ×1.05; by chance in 10% |
| **Save pressed in the designer and back on the map** (reported) | 1,550 (1,254 to 2,077) | **1,380 (1,101 to 2,317)** | 1,260 (1,152 to 1,443) | **1,273 (1,126 to 1,523)** | 1,343; 1,182 | ×1.00; by chance in 42% |

(The last column: a line through the 90 timings before, time against the runner's baseline, and how far from it the
thirteen are on average. "By chance": how often thirteen timings picked at random from those before are as far off on
that side; for the first four rows less than once in 1,000 picks.)

The gated Save reads higher in the eight later runs than in the first five, 258 ms against 206, nearly all of it in
`setMap`; by chance in 2.5%. Others' changes and today's map came in between; which of them it is was not looked for.

**The budget is kept.** `package.json`'s limits, `mapmaker-times.mjs` and CI's workflow are the same files as before the
change. Each timing in percent of the limit of its run, which the gate grows by the runner's speed (×1.00 to ×1.50):

| Gate | Before: the middle of 90 (least to most) | over the limit | With it: the middle of 13 (least to most) | over the limit |
|---|---|---|---|---|
| Save with ten copies, 600 ms | 87% (58 to 127) | **13** | 45% (33 to 57) | **0** |
| Structure edited where it stands, 600 ms | 37% (20 to 79) | 0 | 24% (16 to 34) | 0 |
| Build tool's opening, 200 ms | 70% (46 to 105) | 2 | 59% (44 to 78) | 0 |
| Test pressed to the match ready, 10,000 ms | 73% (50 to 98) | 0 | 70% (55 to 96) | 0 |

The last one gets no room from this change: on a slow runner it came to 11,959 ms of 12,494 (51076555839), as it had
before (12,123 of 12,361).

(Corrected on 22 December: earlier versions of this note held the breakable wall against the 200 ms. That limit is the
Build tool's opening; the breakable wall has none.)

**Save pressed and back is what a map maker waits for** after changing a structure. This change was not made for it and
no gain is established: the view drops the map while the designer is open and draws all of it again on return (section
8, 1). What got quicker is every redraw after that: undoing the Save, doing it again, editing the structure on the map.

### On one machine, the builds in turn

**Main before the change and main with it, both on today's St. Jasper's** (`ab42c360f` and `e15482852`; GPT's ask; 22
December, 22:26 to 23:13 UTC): two rounds of edits (before, with, with, before) and one of Tests (before, with), each
visit in a browser of its own, the page's script at full speed. An edit visit is five Saves pressed and back, then six
steps of undo and redo, with one copy, and the same with ten; a Test visit is five Tests and returns. The machine was
left alone for it: 97 to 100% idle before each visit, a quarter of a core of other programs during it, its speed
baseline 1,326 to 1,453 ms. **These are not the numbers of the two commits as they landed:** CI's builds of both hold
the St. Jasper's of that morning (`78ca6b16d`), and main's current file (`bff8777e5`) was put into both in its place.

| ms: the middle (least to most) | Before, as measured | With it, as measured | Before, on a runner of 1,500 | With it, on a runner of 1,500 | Difference, round by round | Do the ranges meet |
|---|---|---|---|---|---|---|
| **Save pressed in the designer and back on the map, one copy** | 2,400 (2,079 to 2,815) | 2,258 (1,987 to 2,409) | 2,713 (2,350 to 3,018) | 2,404 (2,157 to 2,727) | −136, −326 | yes |
| **The same, ten copies** | 2,993 (2,625 to 3,454) | 2,451 (2,344 to 2,896) | 3,295 (2,967 to 3,874) | 2,764 (2,421 to 3,277) | −459, −685 | yes |
| That Save undone and done again, one copy | 171 (116 to 470) | 96 (67 to 115) | 189 (132 to 504) | 103 (74 to 130) | −78, −84 | no: quicker |
| That Save undone and done again, ten copies (what the gate times) | 370 (289 to 517) | 203 (146 to 400) | 408 (312 to 554) | 219 (165 to 452) | −150, −201 | yes, in one step |
| Test pressed to the match ready | 3,373 (3,211 to 3,633) | 3,185 (3,040 to 3,402) | 3,501 (3,333 to 3,771) | 3,314 (3,163 to 3,540) | −188 | yes |
| Test pressed to the loading screen gone | 48,206 (43,748 to 57,403) | 46,117 (43,770 to 56,228) | 50,041 (45,413 to 59,588) | 47,989 (45,546 to 58,510) | −2,089 | yes |
| Back from a Test to MapMaker drawn | 496 (450 to 988) | 539 (426 to 623) | 515 (467 to 1,026) | 561 (443 to 648) | +43 | yes |
| The first edit after a return (a set piece moved) | 385 (371 to 503) | 241 (228 to 261) | 400 (385 to 522) | 251 (237 to 271) | −144 | no: quicker |
| The second (moved back) | 356 (332 to 370) | 183 (172 to 228) | 370 (344 to 384) | 191 (179 to 237) | −173 | no: quicker |

(Of 8 Saves and 12 steps of undo and redo on each main; the first Save of a visit, which adds a basement and an upper
room, is left out: 2,830 and 2,841 ms with one copy, 3,413 and 3,019 with ten. Of 5 Tests and 4 pairs of edits between
them.)

**Where the ranges meet, no difference is established:** Save pressed and back, the match ready, the loading screen,
back from a Test. CI's first five runs had left open whether Save pressed and back had become a little slower (×1.04).
It had not: all thirteen read ×1.00, and here its middle was lower with the change in both rounds, for one copy and for
ten. The ten-copy undo and redo meet in one step alone, the first time the Save is done again (397 and 400 ms with the
change, 451 and 517 before; why that one is slow is not known). The other ten steps are apart: 146 to 229 ms against 289
to 451.

Save pressed and back takes 2.4 to 3 times as long here as on CI, on both mains (the first Save of a visit with ten
copies, on a runner of 1,500: 3,755 and 3,272 ms against CI's 1,260 and 1,273), while undo and redo read as CI's do. Why
is not known. So hold these rows against each other, not against CI's.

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
numbers the graphics card takes), its material, its place in the world, its instances. The lamps' light was not
compared, here or in the two checks after it, and that is where the change broke something ("Hidden lamps shine on",
below).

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

The two differences between MapMaker's meshes are on purpose, and neither shows:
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

**Pictures of both mains, looked at one by one** (`ab42c360f` and `e15482852`, today's St. Jasper's, software drawing;
25 of each): from above, from beside and close up, each as opened, a set piece moved, the move undone, the level below,
the piece moved there, every level, back at Ground and after two Tests; and one in the Test. As opened, moved, undone
and in the Test nothing differs but what moves by itself (leaves, grass, the pool's water, the match), no more than
between two sessions of the same main. From the first change of level on, some rooms are a little brighter with the
change.

### Hidden lamps shine on

What the pictures showed, read in the code and counted in Node. What an edit or a change of level takes away is kept for
an undo, switched off (`EditorView.retire`). A lamp's light is in Babylon's clustered container, which never asks
whether a light is switched off (`ClusteredLightContainer`, `_updateLightData`). So a kept lamp shines on, from a
fixture nobody sees.

| Lamps of St. Jasper's that are hidden and shine (right: none) | Before | With the change |
|---|---|---|
| As opened, a set piece moved, the move undone (74 lamps shown) | 0 | 0 |
| The level below (8 shown) | 12 | 36 |
| Every level (171 shown) | 0 | 3 |
| Back at Ground (74 shown) | 26 | 42 |
| Their layer switched off in the View menu (none shown) | 74 | 74 |
| A lamp turned down from 0.8 to 0.2 | 0 | 1, the old 0.8 beside the new 0.2 |
| The same lamp then switched off | 0 | 2, the 0.8 and the 0.2 |

It is older than this change, which made it worse in two ways, both by part 2: up to 1,024 entities are kept, 512
before; and one that was edited is kept too, which main threw away. The second is what a map maker notices. A light's
panel made again for another ceiling (part 11) counts as edited, so the same lamp can shine twice after a change of
level.

In the pictures, on both mains alike, the gym hall and the pool hall are 14 to 24% brighter back at Ground than as
opened. With the change there are, besides, the basement rooms from the level below (3,955 pixels of 921,600 differ, 108
between two sessions of main) and the rooms behind the lower windows with every level shown (9,247, against 1,378).

Put right by `9f1a60780` (section 10): a lamp whose marker is only kept does not shine, with tests that look at the
light. The same day for a tool's preview, which is put away and brought back the same way (`showPreview`): the Light
tool's, and a set piece's or a structure's with lamps in it, went on lighting the place it was last shown at.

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

What a match draws is the same, number for number (section 4). Its own steps (a map loaded, a player joining, walls
broken) were not timed apart. What the five Tests on each main say (section 3): the match was ready after 3,373 ms
before and 3,185 with the change, the loading screen gone after 48.2 and 46.1 s with software drawing. The ranges meet
in both: no difference established.

## 6. Memory (measured; the one change is what stays of the last map)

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

**What stays of a map once another is opened** (23 December, "BLANK-MAP-KEEP"). Drawing the next map puts the last one's
things aside, as an edit does, up to 1,024 of them; but Undo starts anew with another map, so nothing brought them back
and nothing let them go for as long as the page was open. Now they go when the next map stays (`MapSaving.dropLast()`;
after New that is once the map left is stored as its draft: until then it may be put back). One page from source,
software rendering, before → now:

| MapMaker shows | Pieces in the scene | Other nodes | Kept | Script heap |
|---|---|---|---|---|
| A blank map | 215 → 192 | 66 → 35 | 16 → 0 | 214 → 213 MB |
| St. Jasper's | 4,391 → 4,345 | 6,956 → 6,894 | 32 → 0 | 613 → 612 MB |
| A blank map after it | **1,291 → 188** | **2,167 → 35** | **1,024 → 0** | **344 → 320 MB** |
| MapMaker left and opened again, three times | 1,298, 1,300, 1,311 → 190, 186, 190 | 2,162 → 35 | 1,024 → 0 | 347 → 323 MB |

Opening the blank map after St. Jasper's took 239 → 302 ms, the letting go in it.

**The whole browser on CI, while the map opens and its navigation check runs** (resident memory of all its processes, as
the gate reads it). The peak goes with how quick the check runs (11 MB more for each second less), so each run stands
beside a line through the 90 readings before it, memory against the check's time:

| Runs | Their check took | Peak, MB | off the line | Left after the check, MB | off the line |
|---|---|---|---|---|---|
| The 86 before: the middle (least to most) | 21.6 s (13.0 to 36.2) | 2,521 (2,342 to 2,652) | ±42 | 2,292 (2,210 to 2,495) | ±53 |
| The first with it, 51005274925 | 16.6 s | 2,687 | +108 | 2,558 | +215 |
| The twelve since: the middle (least to most) | 18.6 s (16.2 to 33.4) | 2,543 (2,415 to 2,582) | −3 on average (−80 to +48) | 2,325 (2,224 to 2,374) | −3 on average (−81 to +78) |

The first run read above every run before it, and that raised the question. The twelve since lie on the line: nothing to
see. (All thirteen: 6 and 14 MB above it, by chance in 32% and 18%.) What made the first one high is not known. CI reads
the whole browser's memory at no other time: not while Saves are pressed, not during a Test (`mapmaker-times.mjs`, lines
144 to 154).

**The whole browser here, both mains in turn** (GPT's ask; the visits of section 3; resident memory of all its
processes, ten times a second, as the gate reads it; "collected": after a forced garbage collection):

| MB | Before | With it | Difference | Do the ranges meet |
|---|---|---|---|---|
| Peak while the map opens and its check runs, three opens each: the middle (least to most) | 3,047 (2,969 to 3,200) | 3,027 (3,011 to 3,123) | −36 (−77 to +58) | yes |
| of it the page | 1,758 (1,692 to 1,909) | 1,745 (1,731 to 1,842) | −27 (−67 to +53) | yes |
| of it the graphics process | 637 (625 to 638) | 629 (627 to 636) | −9 (−10 to +11) | yes |
| Left after the check | 2,755 (2,711 to 2,824) | 2,745 (2,744 to 2,766) | +11 (−79 to +33) | yes |
| The same, collected | 2,416 (2,401 to 2,417) | 2,404 (2,400 to 2,414) | −3 (−16 to +3) | yes |
| of it the page's script heap and arrays outside it | 524 (523 to 524) | 514 (513 to 514) | −10 (−10 to −9) | no: less |
| **Peak over five Saves pressed and back, one copy**, round by round | **3,651, 3,324** | **3,835, 3,832** | **+184, +508** | **no: more** |
| **The same, ten copies** | **3,531, 3,487** | **3,704, 3,711** | **+173, +224** | **no: more** |
| Left after them, collected, one copy | 2,906, 2,668 | 2,780, 2,901 | −126, +233 | yes |
| The same, ten copies | 2,743, 2,884 | 3,024, 2,731 | +281, −153 | yes |
| Peak over undo and redo of the Save, one copy | 3,197, 3,216 | 3,228, 3,107 | +31, −109 | yes |
| The same, ten copies | 3,333, 3,480 | 3,218, 3,223 | −115, −257 | no: less |
| Peak over a Test and back: the first of the session | 5,029 | 5,618 | +589 | one each |
| The same, the four after it: the middle (least to most) | 5,214 (5,167 to 5,385) | 5,237 (5,195 to 5,314) | +23 | yes |

**The peak while Saves are pressed was higher with the change, in all four pairs of visits.** (The cause: garbage;
measured on 27 December, below.)
- All of it is in the page's own process: 2,572 and 2,563 MB against 2,369 and 2,055 with one copy, 2,411 and 2,422
  against 2,239 and 2,202 with ten. The graphics process and the rest read the same.
- A collection leaves no difference to see in the whole browser, and the page's script heap and arrays together are 10
  to 11 MB less with the change.
- Ruled out by reading: a second view of the map held at the same time. What a Save builds before it lets the old go is
  the same, line for line, in both versions (`structureDesigner.ts`; `buildLevelMeshes`; `buildBoxes`, which makes the
  new meshes and then lets the old go): opening the designer lets the map's view go, and Back builds the whole map while
  only the little one is still there. The two places that keep a Test's faces (`facesUpdate.ts:365` and `:386`) are as
  they were too.
- What did change there: the level's vertices are written straight into arrays outside the script heap
  (`mapMeshes.ts:94`), which leaves less garbage, not more; and while the designer is open up to 1,024 of the map's some
  5,150 entities stay hidden for the way back, before it up to 512 (`RETIRED_MAX`, `editorView.ts:2217`). How much
  memory those take was not measured.
- So reading leaves three answers open: the change holds more while the designer is open; garbage lies longer before the
  browser collects it; or drawing the map again takes more at once.
- It is not a session's highest point on either main: a Test took the browser to 5.0 to 5.4 GB before, 5.2 to 5.6 with
  the change.

**The one measurement that settles the cause** (done on 27 December, below):

1. **Builds:** `ab42c360f` (before) and `e15482852` (with the change), each in a checkout of its own: `git checkout
   8733a9bea -- maps/st_johns.json` (today's St. Jasper's, `bff8777e5`, the same file in both), then `pnpm install` and
   `pnpm build`. Served and opened as `tools/perf/mapmaker-times.mjs` does it (`vite preview`;
   `/?mode=editor&test=1&memory=1`, 1,280 × 720, its Chromium flags), the page's script not slowed.
2. **Map:** St. Jasper's opened, its navigation check run to the end, then held (`__editor.checks.pause()`). A one-bay
   room on open ground (that script's lines 203 to 228) and its structure placed as ten linked copies (lines 245 to
   278).
3. **Steps:** six Saves, each as below. Saves 1 to 3 as they come; in Saves 4 to 6 the page's garbage is collected twice
   with the designer open, just before Save is pressed (`HeapProfiler.collectGarbage` over CDP, 0.4 s apart).
4. **Counted, for the page's process alone** (Chromium's `--type=renderer`; the graphics process and the rest peaked
   alike), in MB. **A**, right after the two collections, the designer still open: its resident memory (`VmRSS` in
   `/proc/<pid>/status`), its script heap and the arrays outside it (`Runtime.getHeapUsage`: `usedSize`,
   `backingStorageSize`). **B**, from the call of Save until the map is drawn again: the highest resident memory, read
   every 50 ms.
5. **Twice on each main**, each time in a new browser, the order turned round: the four pairs above lay 173 to 508 MB
   apart, so one pair can mislead.

```js
// One Save, in the page; i is 0 to 5. "Drawn": until ed.renderedRevision === ed.history.revision.
const ed = window.__editor;
const copy = ed.doc.setPieces.find((q) => q.seat && q.ground === 'fit');
ed.designer.open(ed.pieceDef(copy.piece)); // drawn
const p = ed.doc.setPieces[0]; // (the designer's own little map: one bay)
const [x, z] = [p.x * 8 + (p.bay?.[0] ?? 0) * 4 + 2, p.y * 8 + (p.bay?.[1] ?? 0) * 4 + 2];
const style = ['window', 'door', 'window_arched', 'door_arched'][i % 4];
ed.setTool({ kind: 'build', part: 'opening', style, stair: 'straight' });
ed.hoverPoint = { x, y: 0, z: z - 1.7 };
ed.build.update();
ed.build.pointerDown(false); // drawn, then 1.5 s; Saves 4 to 6: the two collections and reading A
ed.designer.save(() => ed.designer.close(), 'Perf house'); // reading B from here until drawn
```

| A, with the change | B of Saves 4 to 6, with the change | The cause |
|---|---|---|
| higher, by about as much as B | higher | the change holds more while the designer is open. First to look at: the up to 1,024 hidden entities, by the same run with `RETIRED_MAX` back at 512 |
| the same | the same, while Saves 1 to 3 still differ | garbage: it lies longer before the browser collects it, and nothing more is held |
| the same | higher | drawing the map again takes more at once. First to look at: `faceVertexData` and `buildLevelMeshes`, which write straight into arrays now |

(The calls are the ones the rounds made, twenty Saves on each main with no fault.)

**The cause, measured (27 December).** As laid down above, on a machine with nothing else on it, the order before, with,
with, before; no page error. The page's process, in MB, the two visits of each main one after the other:

| | Before (`ab42c360f`) | With the change (`e15482852`) |
|---|---|---|
| Highest in Saves 1 to 3, as they come | 1,645, 1,839, 2,213; 1,738, 1,835, 1,956 | 1,705, 1,801, 1,921; 1,814, 1,784, 2,139 |
| A: collected, the designer open | 979, 1,007, 984; 976, 1,003, 1,008 | 1,022, 1,037, 1,004; 1,019, 1,043, 1,006 |
| of it the script heap | 183 to 189 | 199 to 205 |
| the arrays outside it | 101 | 102 |
| **B: highest in Saves 4 to 6** | **1,467, 1,426, 1,494; 1,461, 1,417, 1,504** | **1,479, 1,424, 1,548; 1,485, 1,409, 1,459** |

- **It was garbage.** With it collected just before Save, both peak alike: 1,462 MB before and 1,467 with the change, on
  average. Nothing in the drawing takes more at once, and nothing is to be repaired.
- **The change holds 16 MB more while the designer is open:** the 1,024 hidden things for the way back, against 512.
- Saves 1 to 3, as they come, don't differ either this time. Why the browser collected later on 22 December can't be told
  any more.
- **Today's main** (`87d6aafb5`, with its own St. Jasper's, 1,844 things): the map's view waits whole while the designer is
  open, so more is held then (script heap 484 to 487), and the map is back 2.4 s after Save where both old mains took 4.9.
  Highest over six Saves: 2,257 and 2,271 MB, against 1,956 to 2,213 for the two old ones. A Test takes the page to 3.1 GB
  and more (docs/perf/2026-12-27-mapmaker-memory.md).

**The first Test's peak was higher too, and there it was mostly garbage.** One Test each: 5,618 MB with the change,
5,029 before (a short trial just before the rounds, with the change, read 5,637). Just after that return the page's
script heap and arrays came to 2,184 MB against 1,393; a forced collection left 940 against 894. The four Tests after it
peaked alike. One first Test on the main before is too few to put it down to the change.

**After repeated Test and return, all ten returns.** Five on each main, a set piece moved a cell and back between them.
Each was read twice, each time after a forced collection: first some ten seconds after leaving the match, MapMaker's own
navigation check held; last just before the next Test, that check done (after the fifth, which no Test follows, 46
seconds after leaving). An **ended match** is counted when its scene is still in the page's memory though the match was
shut: every scene in the heap is looked up after the collection, and those marked disposed are counted (as
`tools/perf/memory-probe.mjs` does). **Neither build has lane B's fixes of 22 December for what an ended match leaves
behind** (LOADORDER-DISPOSE, ENDED-SCENE, LEAVE-PROMPT-HOLDS), so on both sides alike a return could still hold a whole
one: left while its files were still coming, for up to 90 seconds; left while its shaders were still being made, until
the next match ends. (The leave prompt's fault cannot show here: a page driven by a script leaves the prompt out.)

| Main | Return | First reading: seconds after leaving | All processes, MB | Script heap and arrays, MB | Ended matches held | Last reading: seconds after leaving | All processes, MB | Script heap and arrays, MB | Ended matches held |
|---|---|---|---|---|---|---|---|---|---|
| Before | 1 | 11 | 3,691 | 894 | **1** | 62 | 3,139 | 603 | 0 |
| Before | 2 | 10 | 3,852 | 938 | 0 | 54 | 3,474 | 620 | 0 |
| Before | 3 | 10 | 3,511 | 620 | 0 | 53 | 3,297 | 616 | 0 |
| Before | 4 | 10 | 3,894 | 942 | 0 | 57 | 3,504 | 620 | 0 |
| Before | 5 | 11 | 3,889 | 942 | 0 | 46 | 3,352 | 626 | 0 |
| With it | 1 | 10 | 3,739 | 940 | **1** | 62 | 3,332 | 599 | 0 |
| With it | 2 | 9 | 3,425 | 611 | 0 | 52 | 3,380 | 607 | 0 |
| With it | 3 | 9 | 3,453 | 623 | 0 | 47 | 3,450 | 619 | 0 |
| With it | 4 | 10 | 3,821 | 926 | 0 | 57 | 3,469 | 616 | 0 |
| With it | 5 | 11 | 3,866 | 938 | 0 | 46 | 3,304 | 620 | 0 |

- **Ended matches:** the first Test's, on both mains, still there 10 and 11 seconds after leaving and gone at 62. After
  the other eight returns none was held, already 9 to 11 seconds after leaving.
- **The level** (last reading): 3,352 MB in the middle before (3,139 to 3,504), 3,380 with the change (3,304 to 3,469);
  script heap and arrays 620 (603 to 626) and 616 (599 to 620). The ranges meet: no difference established. With the map
  just opened the same visits held 2,416 and 2,400, so a session's first Test leaves some 720 to 930 MB behind, on
  either main.
- **The slope** (what one more return adds, at the last reading): the next table. As a whole neither main climbs over
  five Tests.
- At the first reading seven of the ten returns, on both mains, still held 290 to 340 MB more script heap and arrays
  than at the last, five of them with no ended match among it. In the trial it was gone 32 seconds after leaving. What
  holds it that long was not looked for.

| MB a return: a straight line through | returns 2 to 5, before | with it | all five returns, before | with it |
|---|---|---|---|---|
| All processes | −16 | −21 | +46 | +3 |
| The page's script heap | +2.0 | +3.7 | +4.4 | +5.1 |
| Arrays outside it | 0 | 0 | 0 | 0 |
| The page, the rest | −35 | −54 | +7 | −34 |
| **The graphics process** | **+16** | **+27** | **+32** | **+30** |
| The browser and its other processes | +1.4 | +1.6 | +1.9 | +2.5 |

(The first return also holds what a session's first Test adds once, so the line through returns 2 to 5 is the fairer one
for what each further Test leaves; it rests on four readings.)

**Two kinds do climb, on both mains alike: the graphics process, and a little the script heap.**
- **The graphics process** is counted as the resident memory (`VmRSS`) of Chromium's `gpu-process`, right after the two
  forced collections; with software drawing it holds what a graphics card would. After the first return to after the
  fifth: 914 to 1,063 MB before, 919 to 1,036 with the change, so 149 MB more before and 117 with it. **The 16 against
  27 does not say that it climbs faster with the change:** through all five returns it is 32 against 30, and it is one
  session each.
- **One more graphics texture stays after every Test**, on both mains: 177 with the map opened, then 178, 179, 180, 181
  and 182, 0.33 MB each. Counted is the engine's own list of the textures it has on the card
  (`getLoadedTexturesCache()`, by `memorySample` in `memoryReadout.ts`), right after the same collections.
- **Not at the same second after each return, but at the same step:** the last readings, just before the next Test (the
  fifth: with none following), came 62, 54, 53, 57 and 46 seconds after leaving on the main before, and 62, 52, 47, 57
  and 46 with the change. The moment does not matter: the first readings, 9 to 11 seconds after leaving, say the same
  179, 180, 181 and 182 from the second return on. (After the first they said 182 before and 184 with the change, the
  ended match's own still among them.) A set piece moved and back and the navigation check come between the two
  readings, and neither adds one. So it is the Test and its return that leave it.
- The scenes' own lists stay at 141 textures, so the one left over belongs to no scene any more. It does not explain the
  graphics process's climb: 16 to 32 MB a return is 50 to 100 times its size.
- **The script heap:** 481 to 504 MB, and 468 to 489.

The engine's other counts stay the same from return to return (4,389 meshes, 3,356 geometries and 384 materials before;
one mesh and one geometry more with the change), and so do the page's nodes and listeners. What climbs is MapMaker's
memory over a long session, older than this change and an item of its own.

**Seven Tests and returns in one session, with the change only** (lane A's lead, 22 December, build `853afde93`, one
run). Script heap after a forced collection, MB: MapMaker empty 72, the map open 392, back from each Test 469, 568, 538,
539, 540, 540, 615. The page's process at rest: 1.48 to 1.51 GB after returns 2 to 6, 1.62 after the seventh. One ended
match's scene stays held from the second return on, never two. By reading, nothing this change keeps can hold it:
MapMaker's view is parked for a Test, not thrown away, and what the change keeps there is MapMaker's own; the four
stores it added outside the view hold ids and numbers (`editorView.ts` `makers`, `makersById`; `pathMeshes.ts` `liftOf`
and `paths.ts` `layPlans`, both weak); it added no listener, observer or timer. Older than this change: the faces
MapMaker hands to the match it tests (`facesUpdate.ts` `handed`, lines 365 and 386; 264 and 285 before it), a second
full set, no meshes, from the match's start until the return. In the ten returns above it was otherwise, on both mains:
an ended match after the first Test only, gone within a minute. (Between two versions the heap alone misleads: the
level's vertices are now arrays outside it, `mapMeshes.ts:94`.)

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
| CI's gate (3) and its memory (6) | 86 runs of 86 commits, 20 to 22 December, all without the change | `cc94180a7`; and, with others' changes, `730b467e6`, `0a3a04951`, `12fadc3ed`, `02c058eef`; on today's map `587b97e1e`, `d170c5b58`, `9eecb2e30`, `fb7761388`, `bdfefff28`, `75a5375a4`, `30438cd66`, `fb154feb0` |
| Today's St. Jasper's, both mains in turn: edits, Tests, the whole browser's memory (3, 5, 6) | `ab42c360f` | `e15482852` |
| The first pass, on the map before its repairs (3) | `3930f828b` (18 December) and `4032b904c` | `25116f989` |
| Every map drawn (4) | `4032b904c` | `2848ce527`; six maps again at `5df0065e5` |
| What the view itself holds, in Node (6) | `ab42c360f` | `e15482852` |
| The pictures, and the lamps that shine, in Node (4) | `ab42c360f` | `e15482852` |
| Hidden lamps put out: counted, and the level changes timed (10) | `1b88e1e70` | `9f1a60780` |

`ab42c360f` is the main this change landed on, `e15482852` that main with it: nothing else differs between them but
notes. The two clients are CI's own builds of those commits (release page `main-latest`, their checksums compared),
alike in every file that is no script. One file was exchanged in both, the same bytes in each: CI's builds hold the St.
Jasper's of that morning (`78ca6b16d`); in its place stands the one on main since 22 December, 13:30 UTC (`bff8777e5`,
with that day's walks and the level way in to the pool). So the comparison is of the two versions of the code on today's
map, not of the two commits as they landed. What the view holds in Node (6) was read on that morning's map
(`78ca6b16d`); the profiles and the first pass were made on the map as it was from 18 December until then.

- **Both mains in turn** (GPT's ask): a one-off script, tried once before the rounds. A round opens the two one after
  the other, each in a browser of its own, the order turned round every round, and starts a visit once the machine is
  nine tenths idle. It reads the browser's memory while the map opens and its navigation check runs, as the gate does
  (resident memory of every process, ten times a second), then makes the edits or the Tests, with the check held while
  an edit is timed. After each kind of step it reads again, before and after a forced collection, and counts the scenes
  of ended matches in the page's memory. A Save pressed and back is timed as CI's script times it: the call and the
  longest redraw after it. The runner's baseline is taken before and after, as the gate takes it. No gate, limit or test
  was changed for any of it.
- **The first pass, builds in turn.** `tools/perf/mapmaker-compare.mjs` (new with this change) opens each build in its
  own browser, one after another, the order turned round every pass, and makes the gate's own edits: the Save of a
  one-bay house (a basement and an upper room added) with ten linked copies, or one, undone and done again; the last set
  piece moved a cell and back; an opening made with the Build tool; a set piece's walls made breakable and whole again.
  It times `EditorApp.refresh` and `EditorView.setMap`, as `mapmaker-times.mjs` does. `THROTTLE=2.5` slows the page's
  script 2.5 times (Chromium's own throttle), about CI's runners.
- **The profiles** (section 1 and 2) are Chromium's, five samples a millisecond, of builds that keep their function
  names (`vite build --minify false`), at 2.5x.
- **The lamps that shine** (section 4) were counted in Node by a one-off script that takes the view through the steps of
  the pictures. Node draws nothing, so a stand-in keeps the container's list by the same rule: a light is in it from its
  making until it is thrown away.
- **The machine:** a container with 4 cores and 15 GB, software drawing, shared with the other lanes' builds and tests
  (but for the visits of both mains in turn, which had it to themselves). Absolute times are this machine's; the ratio
  between builds run in turn is what counts.

## 10. Hidden lamps put out (23 December)

`9f1a60780`, in `editorView.ts` alone: a kept marker's lamp leaves the light container when the marker goes, and comes
back as it was when the marker is shown again (`lightLamp`, called by `retire` and `unretire`). The View menu's layers
and kinds are as they were: they hide the fixture, not the light.

**Counted in the page** (St. Jasper's, Chromium, software drawing, one session each), main `1b88e1e70` against the fix:

| Step | Lamps shown, both | Hidden ones that shine, main | With the fix | Shader programs made in the step, main | With the fix |
|---|---|---|---|---|---|
| Opened at Ground | 74 | 0 | 0 | | |
| A lamp turned down from 0.8 to 0.2 | 74 | 1 | 0 | 0 | 0 |
| That undone | 74 | 1 | 0 | 0 | 0 |
| Up a level | 137 | 5 | 0 | 3 | 3 |
| Back at Ground | 74 | 48 | 0 | 8 | 9 |
| Up a level again | 137 | 4 | 0 | 3 | 3 |
| Back at Ground again | 74 | 48 | 0 | 2 | 2 |
| The level below | 8 | 36 | 0 | 46 | 46 |
| Back at Ground | 74 | 0 | 0 | 4 | 5 |
| Every level | 171 | 4 | 0 | 2 | 2 |
| One level again | 74 | 42 | 0 | 1 | 1 |

- Programs: 69 on main and 71 with the fix. One session each, so the two more say nothing yet.
- The container makes its own textures again in two of the steps on both: the first time a level up is shown, and the
  first time every level is. Lamps going and coming back make none.
- In Node the lamps that shine were compared with a fresh view's after 17 steps, also a lamp given another colour,
  deleted, and hidden with the outliner's eye, each undone: the same after every one.

**In the pictures** (the average brightness of the whole picture, 0 to 255): the gym hall from inside is 66 as opened.
After a level up and back it is 82 on main and 64 with the fix. The 2 less are the clouds' shadows, which drift: the
grass outside changes alike on both. A room whose one lamp is turned down from 0.8 to 0.2 goes from 77 to 80 on main,
and to 71 with the fix.

**What it costs.** In Node (171 lamps, 6,523 meshes) all lamps leave in 0.1 to 0.3 ms and come back in 53 to 66, some
0.35 ms a lamp, because the container has every mesh forget a lamp it takes in. Handed to the scene, as Babylon does by
itself, they would take 1.5 s to leave: each mesh is told that its lights changed. A kept lamp that is thrown away did
that on main: 655,887 notices when Every level goes off, 159 with the fix.

### How long a change of level takes

GPT's ask, timed on 23 December, 04:05 to 04:21 UTC: St. Jasper's on Low, 1280 × 720, the camera as the map opens.
"Main" is the build of `1b88e1e70`, "the fix" that of `9f1a60780`: in the client's code they differ in `editorView.ts`
alone, in the shared code in the bots, their paths and the match. One browser each, both open and one at rest; seven
rounds of the four steps, the builds in turn, the order turned round each time, the first round left out. Given is the
middle of the other six (least to most). It was run twice:

- **First run:** 3 s between the steps, the page awake, so it draws its few frames a second meanwhile.
- **Clean run:** garbage collected before each step, the page at rest between the steps.

| In ms | First run, main | First run, the fix | Clean run, main | Clean run, the fix |
|---|---|---|---|---|
| **The redraw** | | | | |
| Ground to the level below | 850 (656 to 1,205) | 480 (315 to 808) | 765 (700 to 1,105) | 346 (330 to 424) |
| Back to Ground | 1,452 (1,213 to 1,898) | 1,737 (1,419 to 2,063) | 1,687 (1,439 to 2,238) | 1,527 (1,324 to 1,800) |
| Every level on | 3,854 (3,086 to 4,956) | 3,741 (3,405 to 4,734) | 3,437 (2,972 to 5,125) | 3,709 (3,074 to 4,935) |
| Every level off | 1,265 (871 to 1,856) | 448 (401 to 775) | 916 (795 to 1,513) | 572 (441 to 671) |
| All four | 7,503 (6,446 to 8,661) | 6,676 (6,019 to 7,826) | 7,041 (6,093 to 9,003) | 6,227 (5,664 to 7,354) |
| **Until the next frame is drawn** | | | | |
| Ground to the level below | 1,080 (852 to 1,468) | 719 (499 to 1,061) | 1,202 (1,097 to 1,730) | 810 (744 to 979) |
| Back to Ground | 1,506 (1,253 to 1,942) | 1,783 (1,454 to 2,111) | 1,770 (1,498 to 2,325) | 1,617 (1,382 to 1,895) |
| Every level on | 3,913 (3,126 to 5,011) | 3,807 (3,480 to 4,815) | 3,522 (3,027 to 5,192) | 3,786 (3,144 to 5,042) |
| Every level off | 1,312 (901 to 1,895) | 480 (431 to 838) | 962 (832 to 1,563) | 623 (477 to 713) |
| All four | 7,847 (6,770 to 9,073) | 7,059 (6,352 to 8,238) | 7,782 (6,692 to 9,867) | 6,919 (6,271 to 8,012) |

- **Quicker with the fix: the level below and Every level off**, by 370 and 817 ms in the first run, by 419 and 344 in
  the clean one, and in 23 of the 24 pairs of rounds.
- **No difference shown: Back to Ground and Every level on.** In the first run Back to Ground was 285 ms slower with
  the fix (5 rounds of 6). The clean run did not repeat it: 160 ms quicker, slower in 3 rounds of 6. Every level on was
  113 ms quicker, then 272 slower, while one build's own rounds lie up to 2.2 s apart. Rounds that spread so far cannot
  show a difference of some tens of ms, so what the fix costs was timed by itself (below).
- The call itself (`setLevel`, `setShowAll`) takes 4 ms at most on both: it only notes the change, and the redraw comes
  with the next frame. "Drawn" is when that frame's drawing is given out; the software renderer has it finished 210 to
  270 ms later, at the level below 570 to 950.

**What the lamps themselves take**, timed inside the same redraws (first run and clean run):

- **What the fix adds** (`lightLamp`): 7.5 and 8.9 ms Back to Ground (5 to 16 in single rounds), where 36 kept lamps
  come back, 0.2 to 0.25 ms each. 4.9 and 4.2 ms at Every level off (101 lamps out, 4 back), under 1 ms in the other two
  steps.
- **What it saves:** the kept lamps that are thrown away took main 253 and 264 ms at the level below (72 lamps), 492 and
  272 at Every level off (59); with the fix under 1 ms. That is 60 to 80% of what those two steps gained. The rest was
  not taken apart.
- Lamps made new take about what they took: the 101 of Every level on 311 and 267 ms on main, 280 and 289 with the fix.

**The machine:** 4 cores and 15 GB, drawing in software (SwiftShader), so a graphics card will give other times. Nothing
else was at work: 85 to 98% idle just before each build's turn, the one-minute load 1.1 to 2.5, this measurement's own
work in it.

## 11. A set piece with rooms put in or taken out (26 December, MM-EDIT-DRAWN)

The gate moves a set piece; nobody had looked at one that comes or goes. On St. Jasper's that took 0.5 to 1.1 s until it was
drawn, by what was in it: 0.45 to 0.5 for a tower without a room, 0.7 to 0.9 for a dorm bay, 1.0 to 1.1 for the carriageway.

**What it was made of.** Eight pieces, each out and in again, the whole twice; from the command to the picture finished (a
fence behind it). Middle values of the sixteen edits, ms, Chromium with software drawing, 1280 × 720, nothing else running:

| | Before, twice | With the change, twice |
|---|---|---|
| The command | 12, 8 | 9, 10 |
| The editor's work (`EditorApp.refresh`) | 380, 361 | 208, 157 |
| of it `EditorView.setMap` | 349, 320 | 176, 116 |
| Giving the picture out | 31, 33 | 32, 30 |
| The card drawing it | 358, 346 | 358, 352 |
| **Until it is drawn** | **780, 765** | **603, 564** |
| The carriageway, out and in: the editor's work | 525, 576; 567, 660 | 257, 307; 250, 333 |
| The carriageway, out and in: until it is drawn | 1,014, 988; 1,012, 1,095 | 675, 722; 641, 752 |

A picture of the map with no edit at all costs this card 309 to 372 ms, so more than half of what is left is software drawing.

**The cause.** The level's meshes are patched where an edit changed a face, unless the map is styled otherwise: then every
face's style and sum are worked out again (`MapStyler.infoOf`, 150 to 170 ms here). What the map was styled by was one text
with every tile's paint in it, a comma for a tile without any. A tile more or less is another text, so whatever has a room in
it styled the whole map anew: 116 of the library's 128 set pieces, 101 of the 122 on St. Jasper's, and every room placed or
erased by hand. A moved piece keeps its tiles, which is why the gate never showed it.

**The change** (`editorView.ts` alone). A box is only ever kept with the tile it came from (`facesUpdate.ts` pairs by source),
so a tile that comes or goes styles nothing but itself. What counts is a tile that stays and is painted otherwise: the view
remembers each tile's paint by its ID and styles the map anew when one of those changed. The map put aside for the Structure
Designer takes its tiles' paint along.

**The same picture.** Old code beside new on 929 random edits of St. Jasper's, Riot Junction, Maple Court and Grand Marquee
(rooms painted, erased and swapped for others in their place, set pieces out, in and in another style, levels, undo and redo,
several at once): after each the level's meshes are the same, corner for corner. `editorRedraw.test.ts` holds what a bay and a
room may style anew, and the paint after ten such steps against a fresh view; five planted faults each turn it red.

**What is left** (the browser's profile, a build that keeps its names, the second and third of three rounds, ms an edit): of the
view's 124 for the carriageway (311 before) and 87 for a dorm bay (288), the faces clipped again are 30 and 16, the plants 13
and 12, the level's meshes 12 and 10 (they were 56 and 213, and 154 beside them for the carriageway), the outlines of what
stands above 11 and 5; nothing else is over 12. No single part is worth going after next.

Seen on the way, older and left alone: after a room is swapped for another in one step, a mesh in a few hundred is cut up
otherwise than a fresh view cuts it (the same material, the same area to a tenth of a square metre).

