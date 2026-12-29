# Split screen: every view keeps its still shadows (SEAT-BORDER-SHADE)

`wip/seat-shade-kept`, switch `?perfoff=seatcache`. High only: Medium and Low have no such map for the further views.
Counts and pictures from the software browser; **no time is claimed for a real machine.**

**What it does.** The first view has long kept the shadows of what stands still in a copy and drawn only what moves on top.
Every further view drew all its casters again in every picture, from a list cut down to make that bearable. Now each view has
its own copy, so it can use the first view's full list, trees round the map included.

## Lane A's two objections

1. **The patch without shade just over 28° of sun at Market Town**: gone. ![Market Town](market-town.jpg)
   St. Jasper's, the shade under the tree at the lower left: ![St. Jasper's](st-jaspers.jpg)
2. **The second view's shadow pass a third heavier**: it is now as light as the first view's.

## Shadow draws a picture (thousand triangles in brackets)

| place, players | view | as today, standing | kept, standing | as today, walking | kept, walking |
|---|---|---|---|---|---|
| Market Town 28.9°, 2 | second | 251 (1777) | 20 (133) | 244 (1722) | 26 (157) |
| Market Town 28.9°, 3 | second | 253 (2043) | 23 (139) | 253 (2043) | 23 (145) |
| | third | 174 (1538) | 61 (243) | 172 (1544) | 52 (202) |
| St. Jasper's, 2 | second | 230 (1264) | 14 (102) | 230 (1266) | 17 (116) |
| St. Jasper's, 4 | second | 241 (1340) | 17 (120) | 238 (1336) | 17 (122) |
| | third | 153 (484) | 24 (74) | 146 (450) | 33 (105) |
| | fourth | 175 (842) | 27 (131) | 173 (811) | 32 (121) |

One place each, both ways within one page load. The script put the third and fourth player below the ground outside the map:
their rows show that the map is kept, not what a real place there costs. The first view's own picture differs between on and
off in at most 0.007 % of its points. Market Town was counted on lane A's earlier head (9aad425da), St. Jasper's on c06ac17f6.

## Memory

One depth copy more per further view, 4 bytes a point, three layers, as made (`texStorage3D`):

| views | copies | more memory |
|---|---|---|
| 2 | 2048² | 50 MB |
| 3 | two of 1024² | 25 MB |
| 4 | three of 1024² | 38 MB |

A device with a memory budget (phones, tablets) gets none. Where depth can't be copied, that view draws in full as today: tried
with the copy refused, no error, right picture.

## Is a kept shadow ever stale?

After each event the picture was held, every copy thrown away and all shadows drawn anew; the most any view changed
(points more than 8 of 255 off):

| event | two players | four players |
|---|---|---|
| apart, walked, sun turning | 0.008 % | 0 (not walked) |
| door shut, opening, open | 0 | 0.004 % |
| car parked, starting, driven, parked again | 0 | 0.003 % |
| lift | 0.001 % | not run |
| wall broken | 0 | 0.004 % |
| crate broken | 0.008 % or less | 0.021 % |
| a fallen body | 0.006 % | not run (no bot in the match) |
| a player gone and back | 0.008 % or less | 0 |
| lost graphics context | 0.008 % or less | cut off by the script's 90 minutes |
| **control: watch off, door shuts** | 2.8 % | 4.8 % |
| **control: watch off, car moves** | 2.0 % | 2.1 % |

"0.008 % or less" is the bound over an earlier run's events together, on lane A's earlier head.

Medium and Low, St. Jasper's with two players: no copies and no further maps with the switch on or off; pictures the same but for
0.064 % of the second view on Medium, where the switch has nothing to act on (cameras set again between the two).

**Quality changed in play:** the setting is stored and takes effect with the next match, so nothing changes in a running one
(read in the code, not played).

## Seen on the way, not from this

On the coverage map a moving walnut block (`sc_block_x8hxfg7p13`) and the bookcase on it draw black, with one player too, High and
Medium, and unchanged when all shadows are drawn anew. Not looked into.

## Tests

`packages/client/test/seatCache.test.ts` (kept, drawn again, a door, trees by view, a device with a memory budget, a lost context);
the 294 tests that name these files pass with main 1758f7774 merged (219986889). On that build the flows `couchheld`, `splitscreen2`,
`splitscreen4`, `splitfour` and `splitwater` are green, and door and car above came out the same once more.
