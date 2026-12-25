# One material for our own furniture: built for Low, and it holds

Capacity and validation, 25 December 2026. Claimed as KIT-ONE-MATERIAL. One commit on main 7d4212bc6, as a patch: [kit-one/kit-one-material.patch](kit-one/kit-one-material.patch) (`git am`). It has its own switch, `?perfoff=kitone`.
Not on main, not checked by CI. (This page was the proposal before; the plan for Medium and High is at the end.)

**In short.** On Low, which every phone gets, a square's furniture was a mesh for each of its surfaces, nine in a furnished house. Now it is one. A walk past the two fullest squares takes no longer a picture than before (past the dormitories 10.3 → 9.3 ms in the mean, 17.1 → 16.1 at the longest; past the school 11.2 → 10.5 ms in the mean, 18.2 → 16.1 at the longest). At the phone test's 34 places the front draws **198 instead of 225**, main's map now 189 instead of 205. The picture is the same.

**The proposal's "Accept when":**

| | |
|---|---|
| The front draws at most 200 at the 34 places, and no map draws more than now | 198. None of the 69 maps with such furniture gets more meshes, and no place drawn both ways (47 on St. Jasper's, in two versions, and the 64 of the pictures) gets a draw more |
| The picture is the same at ten places, near and far, indoors and out, with two views, after a break, a round's reset and a lost graphics context | at 64 places, and after each of the three |
| Walking through the fullest square, the longest picture and the mean don't grow | both are shorter, past both squares |

## What decided it: walking past the fullest squares

A piece that changes its level of detail has its square's list made again, and that list is now all the furniture of the square. So I walked at a sprint past the two fullest squares there are, on the front's stage, three rounds each way in turns in one page, the middle round taken:

| Past the fullest squares | Draws | A picture, mean | The longest picture | of it the furniture's own update | Lists sent in a picture that sends any |
|---|---|---|---|---|---|
| The dormitory's middle floor, 174 m | 249 → **220** | 10.3 → **9.3 ms** | 17.1 → **16.1 ms** | 0.63 → 0.67 ms, longest 3.4 → 4.5 | 1.4 → 1.9 MB, at most 2.2 → 2.8 |
| The school's rooms, 122 m | 314 → **277** | 11.2 → **10.5 ms** | 18.2 → **16.1 ms** | 0.63 → 0.70 ms, longest 3.2 → 3.4 | 1.2 → 1.8 MB, at most 2.1 → 2.5 |

These are the page's own times. The draw calls themselves were left out: there is no graphics card here, software drawing would hide everything else. So the way of writing only what changed in the list isn't needed. A real phone's times are other ones; the switch sets the two side by side there.

## Draws

| St. Jasper's, Low | The phone test's 34 places, mean | of it our merged furniture | The dearest of them | All 47 places, mean | Triangles, mean of the 34 |
|---|---|---|---|---|---|
| Main's map now | 205 → **189** | 23 → 7 | 378 → **345** | 204 → 188 | 868,684 → 874,030 |
| With the nine front buildings | 225 → **198** | 36 → 9 | 412 → **358** | 223 → 197 | 939,638 → 944,013 |

| Map, Low | Places | Kit meshes in its squares | Draws, mean | Places with more | Points that differ, at the worst place |
|---|---|---|---|---|---|
| `st_johns` with the front | 12 | 69 → 12 | 224 → **198** | 0 | 0.68 % by at most 3 of 255 |
| the same, two views | 6 | 69 → 12 | 342 → **302** | 0 | 0.55 % by at most 2 of 255 |
| `iron_maw` | 8 | 37 → 13 | 271 → **253** | 0 | 1.54 % by at most 1 of 255 |
| `runway_nine` | 8 | 22 → 4 | 214 → **204** | 0 | 5.17 % by at most 1 of 255 |
| `breakyard` | 6 | 21 → 4 | 87 → **77** | 0 | 2.43 % by at most 1 of 255 |
| `riot_junction` | 8 | 18 → 4 | 197 → **190** | 0 | 1.47 % by at most 1 of 255 |
| `capitol_mall` | 8 | 18 → 6 | 183 → **177** | 0 | 0.33 % by at most 1 of 255 |
| `test_coverage` | 8 | 66 → 17 | 328 → **304** | 0 | 0.96 % by at most 1 of 255 |

Every map I may open, seen all at once: [kit-one/by-map.md](kit-one/by-map.md), 645 meshes → 234, on none more than before.

## The picture

12 places on the front's stage, 6 with two views and 46 on six other maps, near and far, indoors and out, the game's clock held so that only the change can differ. At the worst place 17,013 of 329,160 points differ, by one step of 255 at most; the largest difference anywhere is 3 steps, and never more than 11 points of a picture are over two. (The table's numbers are 8-bit, off by 0.002 at most.) Pieces that break are gone from the picture at once and back in the next round, the same to the point. After a lost graphics context the squares are made again in the same material, the same to the point.

![A material for each surface left, one right: DeVarne's corridor, a cadet's room, the hall, the whole map from above](kit-one/nine-and-one.jpg)

## Breaking

| The square with the most furniture that can break | One piece | Ten at once |
|---|---|---|
| `st_johns`: 53 pieces | 1.0 ms, 1 list, 1,260 KB → 1.2 ms, 1 list, 1,662 KB | 1.0 ms, 2 lists, 1,363 KB → 1.2 ms, 1 list, 1,662 KB |
| `breakyard`: 16 pieces | 0.2 ms, 1 list, 30 KB → 0.2 ms, 1 list, 75 KB | 0.3 ms, 4 lists, 75 KB → 0.2 ms, 1 list, 75 KB |

Whatever a blast breaks at once is one list now, the whole square's: on St. Jasper's a third more bytes than the largest list before, on Breakyard two and a half times one that was small.

## Memory, on the front's stage

12 squares in 12 meshes instead of 69, 68.7 MB of vertices and 2.7 MB of lists on the graphics card, 8.7 MB in the page (before: 68.7, 2.7 and 8.7). The fullest square: 521,290 vertices, 25.0 + 0.7 MB in 1 mesh, before 25.0 + 0.7 MB in 9.

## Changing the graphics level

There is no such change inside a running match: the pause menu has no graphics level, and Options in the main menu says "Applies from your next match". That match makes its squares by the new level. Iron Maw, three matches in one visit:

| Options say | Meshes of our furniture | Materials |
|---|---|---|
| Low | 13 in 13 squares | 1, no grain |
| High | 37 in 13 squares | 6, all with their grain |
| Low again | 13 in 13 squares | 1, no grain |

One way leads to another level while a match runs: a big match's setup saves it for every match. The running match stays as it is then, also when its squares are made again.

## Tests

- **The game's own tests** that this change touches, chosen by the repo's own tool (`tools/ci/testChanged.mjs`): 241 files, 2,254 passed, one skipped. Nine of them are new (`packages/client/test/kitOne.test.ts`); the first, nine surfaces in one square are one mesh on Low and nine on Medium, was red on the code before.
- The client's type check is clean, and so are the tests of the list that says which browser flows a file needs (133); the new file is on that list.
- **Six of the game's own browser flows on the build with the change,** which play on Low: `scenery`, `setpieces`, `arsenal`, `coverage`, `visual` (the pictures against their baselines) and `flashing5`, all green, 99 checks. The full suite, which CI would run for this branch, hasn't run.

## What is not proven

- What a longer list and one look into the table for each pixel cost on a real phone. A draw costs about 0.033 ms on the owner's ([results](phone/results-2026-12-25.md)), so the 27 fewer with the front should give back about 0.9 ms.
- CI hasn't run it: no check branch, as agreed.

## Step 2, Medium and High: only after step 1 has held on main

There the surfaces differ by their grain as well: seven pictures. They would sit in one array of pictures, as the level's walls have theirs, the surface's number in the vertices, read by a small material plugin.
It is what closes the night rim. The five starts over 650 with Harlan Pryce ([night-starts.md](night-starts.md)), worked out, not measured; the whole map has 12 such squares, so at most 12 draws stay:

| Start | Draws now | Without the pool's hidden mirror | **and with one kit material, at most** |
|---|---|---|---|
| `spawn_2911` | 723 | 679 | **625** |
| `spawn_2918` | 716 | 672 | **618** |
| `spawn_2912` | 715 | 671 | **619** |
| `spawn_2935` | 699 | 655 | **601** |
| `spawn_2934` | 654 | 654 | **601** |

On the front's stage the dearest, 736, would come to 638.

## How it was measured

One build, the switch off and on, 844 × 390, software drawing: true for counts, lists and pictures, not for a phone's times.

```
node kit-walk.mjs <built client> low <out.json> st_johns "<name>=x,y,z;x,y,z;…" …     # the walk, in one page
SHOTS=<folder> [SEATS=2] node kit-same.mjs <built client> low <out.json> <map>@<places.json>   # pictures and draws, then a break, a round's reset, a lost context
node kit-break.mjs <built client> low <out.json> <map> …                              # what a break costs
node kit-level.mjs <built client> <out.json>                                          # the level changed in Options, a match each
NAMES=1 [PERFOFF=kitone] node squares.mjs <built client> low <out.json> st_johns@views-47.json   # every draw by its name
OUT=<rows.json> node kit-by-map.mts                                                   # all maps, worked out from their files
```
