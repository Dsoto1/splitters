# St. Jasper's plants: who brought them, what they cost, what could go

27 December 2026, St. Jasper's helper session (lane A), for lane A's lead and the perf session. Counted from the map file and the plants' models, on step 103's map. No map edit, no browser.

**In short:**

- **The cost is in the trees, not in the many small plants.** 219 trees carry 92 % of all leaves; 461 bushes and 47 hedges 8 %; 457 tufts of grass and flowers nothing that counts.
- **Three quarters of the leaves stood there by 24 December.** The number of plants went from 241 to 1,214, but the leaves only by a third.
- **So thinning the new planting can't be the cure.** Every plant added since 24 December together is 25 % of the leaves; within 40 m of a start it is 22 %.
- **The larger lever is in the tree models:** at middle distance a tree has *more* leaves to draw than close up. With no more than close up there, the map would have 18 % less, and no tree would go.

"Leaves" here means the area of all leaf cards in square metres, holes and overlaps included: what the graphics card has to fill if they are in view. It is a measure for comparing, not a time.

## By step

| Brought by | Plants | Of them trees | Leaves, m² | Share | Within 6 m of a walk or a start |
|---|---|---|---|---|---|
| Up to 24 December | 236 | 176 | 87,846 | 75.2 % | 177 |
| 41, 42: drill course and tower | 32 | 0 | 87 | 0.1 % | 12 |
| Beds along the halls (26 Dec) | 546 | 0 | 2,093 | 1.8 % | 210 |
| The houses' gardens, hedges, trees (26 Dec) | 112 | 12 | 7,313 | 6.3 % | 60 |
| Walks and slabs (26 Dec) | 8 | 8 | 3,460 | 3.0 % | 2 |
| Gate to the parade field | 26 | 2 | 1,276 | 1.1 % | 26 |
| 86: round the drill course | 122 | 14 | 9,055 | 7.8 % | 73 |
| 87: Harlan Pryce's west door | 55 | 0 | 501 | 0.4 % | 55 |
| 94: chapel walk | 13 | 1 | 701 | 0.6 % | 13 |
| 95: trees on the green | 64 | 6 | 4,430 | 3.8 % | 45 |
| **All** | **1,214** | **219** | **116,764** | | **673** |

By kind: 126 oaks 56 %, 81 maples 33 %, 392 broadleaf bushes 4 %, 69 laurels 3 %, 7 spruces 2 %, 47 hedges 1 %. The 278 tufts of grass, 179 flowers and 30 logs: 0.0 %.

## What could go

![From above](plan.jpg)

Rule: a tree goes only where a neighbour's crown reaches well into its own (closer than 1.6 times the larger crown's radius), and that neighbour stays. So no place becomes bare and no group goes as a whole. **15 trees, 9,318 m², 8.0 % of the leaves:**

| No. | Id | Kind | Brought by | x, z | Leaves, m² | Stays beside it |
|---|---|---|---|---|---|---|
| 1 | `prop_i0ffqn1as4` | oak | 86 round the drill course | -104, 58 | 951 | `prop_872rf3c5hn` |
| 2 | `prop_xol70s1wfv` | oak | 86 round the drill course | -126, 64 | 808 | `prop_pgr2mjq99g` |
| 3 | `prop_3r3l797ht4` | oak | 86 round the drill course | -156, 58 | 719 | `prop_1tnjitne9v` |
| 4 | `prop_jf150fypiz` | oak | 86 round the drill course | -87, 70 | 663 | `prop_1hqko80x2n` |
| 5 | `prop_uh1hm4vmta` | oak | 95 trees on the green | 6, -17 | 870 | `prop_street_104` |
| 6 | `prop_2761` | maple | up to 24 Dec | 190, -22 | 653 | `prop_2770` |
| 7 | `prop_street_049` | oak | up to 24 Dec | -48, 96 | 609 | `prop_street_077` |
| 8 | `prop_2740` | oak | up to 24 Dec | 174, 110 | 598 | `prop_2647` |
| 9 | `prop_street_125` | oak | up to 24 Dec | 115, -134 | 595 | `prop_street_122` |
| 10 | `prop_street_062` | oak | up to 24 Dec | -182, 99 | 588 | `prop_2751` |
| 11 | `prop_street_075` | maple | up to 24 Dec | -54, 82 | 565 | `prop_street_050` |
| 12 | `prop_2733` | oak | up to 24 Dec | 107, 125 | 483 | `prop_2640` |
| 13 | `prop_2754` | oak | up to 24 Dec | 151, -2 | 483 | `prop_street_108` |
| 14 | `prop_street_123` | oak | up to 24 Dec | 98, -129 | 449 | `prop_street_118` |
| 15 | `prop_zjh116zq2v` | maple | 86 round the drill course | -118, 66 | 285 | `prop_pgr2mjq99g` |

Of these, 1 to 5 and 15 belong to steps the owner approved by picture (86, 95). There the groups would keep their shape, but number 5 is one of the six trees on the green.

Bushes by the same rule, with two neighbours that stay: 6, together 0.3 %: `prop_avauert9n8` (86 round the drill course), `prop_cn6dq520zl` (86 round the drill course), `prop_dd9b0mav3e` (87 Pryce's west door), `prop_2xkkevgpe8` (86 round the drill course), `prop_1c7hi0wez3` (86 round the drill course), `prop_3359` (up to 24 Dec). Not worth a step.

**A cheaper kind instead: none.** A maple as wide as an oak has 8 % less close up and 18 % more at middle distance.

## The tree models

| Leaves of one tree at scale 1, m² | Close up | Middle distance | Far | Farthest (two flat cards) |
|---|---|---|---|---|
| Oak | 627 | 719 | 522 | 197 |
| Maple | 395 | 581 | 417 | 125 |
| Birch | 186 | 387 | 278 | 152 |
| Spruce | 435 | 386 | 253 | 100 |

The middle level has fewer but larger cards: the triangles fall (oak 2,504 to 982), the area grows, by 15 % for the oak, 47 % for the maple, 108 % for the birch. With the close level's area at middle distance, all plants of the map together go from 116,764 to 95,669 m². The same models stand on every map.

**Not checked:** what that saves in milliseconds, how many of these trees are in one view, and how much of it falls to the shadows.
