# The tennis court on Tamarack Street: a real fence

25 December 2026, Architecture session, for lane B's lead. **The lead is putting the piece and its list on the map's next candidate, together with the
chapel. It is checked on the chapel's stage with the court (content `fd3b1b76d7c4`), but for the draws, which Capacity is counting.**

**[Before and after, High and Low](88-court-fence.jpg)** · **[From near: gateway, mesh, net, cloth](89-court-near.jpg)**

| What | Where |
|---|---|
| The piece: "Tennis Court Fence and Net", one prop for the whole court, for any map | `patches/tennis-court.patch`, sources only; applies on `wip/campus-pieces-2` (abf130824e) and on `wip/chapel-map-2` (d0940cc2e) |
| The court's list, seed 202, after the chapel's | `steps-court.json`, 22 steps |
| The places the walks go to | `places-court.json` |
| A quiet place for it on the coverage map, tried (see below) | `steps-coverage-court.json`, 1 step |
| **Not used:** one kind of prop less by another gate pier. The campus session frees the kind by two parked cars instead | `steps-court-pier.json` |

**Changed after d34bab632: the net's posts stand 12 m apart, no longer 12.8 m.** Bots keep 0.8 m from everything. With 1.7 m between post and fence they
found no way round the net: from one half to the other they left by one gateway, walked round the whole court and came in by the other, 70 m. With
2.1 m they walk round the net's end. The unit test now checks it, at four turns of the piece. Nothing else about the piece changed.

| Stage | Blocks | Props | Kinds | Lights | Tiles | Estimate | File | Content |
|---|---|---|---|---|---|---|---|---|
| Chapel | 2,919 | 1,493 | 119 | 191 | 263 | 130 | 604 KB | `1f66898ac13c` |
| with the court | 2,921 | 1,494 | 120 | 191 | 263 | 131 | 605 KB | `fd3b1b76d7c4` |

## What it is

- **Fence:** 3 m high, 16.4 × 29.2 m. Round dark green posts every 3 m or so, a top, a middle and a bottom rail, diamond mesh 15 cm wide.
- **Gateways:** near two opposite corners, 2.6 m wide and 2.4 m high between the posts; both leaves stand open, flat against the fence outside.
- **Net:** 0.91 m high in the middle, 1.07 m at its posts, dark cords, white band, a strap in the middle.
- **Cloth:** along the whole south end, 1.8 m high. None at the street, so that one sees the court.
- **What stops a body:** posts, the net's band and an upright bar every 25 cm. The rails are only drawn. While they were solid, somebody who jumped at
  the fence from the net's top got over it, from rail to rail.

The model: 8,216 triangles near, 3,096 from 60 m on, 299 KB, 396 collision boxes.

## Checked on the chapel's stage with the court

| What | Result |
|---|---|
| Walks between 16 places: street, both lawns, both gateways, both halves, beside the net's posts, the corners | 188 of 188 arrive, in each of the three sizes |
| Bodies running about at random for 20 s, 144 in each size | nobody caught, nobody shut in |
| Headroom | 2.40 m at the least, in the gateways |
| Bots' ways on the whole map | all 1,888 found; 7 are over 5 m longer, the most 13.6 m |
| Through or over the fence, walking, sprinting and jumping | 0 of 840 runs in each size; in a real match with climbing 0 of 440; from the net's top 0 of 6,048 |
| Gateways, net | in and out 56 of 56; over the net with a jump 44 of 44; round its ends 4 of 4 |
| Shots at somebody inside, seven guns, from 24 sides, against the same shots without the court | mesh alone: 1.6 % lost on average, 10 % from the worst side. With the south end's cloth: 4.0 % and 17 % (limits: 10 % and 25 %) |
| The south end alone, mesh and cloth | 271 of 276 rounds arrive, but none of the shotgun's 43 shots: the cloth stops pellets |
| Sight, people | wires, posts and rails hide 23 % of a standing person on average, 33 % from the worst side |
| Sight, bots | 1,184 of 1,184 lines through the mesh are clear; the cloth hides whoever stands behind it |
| 20 bots set down in and round the court, 36 times for 25 s | they pass the gateways 494 times and the net's ends 267 times, nobody anywhere else; stuck 40 times, once for good. On the court as it is today: 64 times, three times for good |
| Three bots' matches without and three with the court | kills a minute 17.8 and 18.1. No bot came to the court by itself, in either |
| Tests | the piece's own (6), the kit's and the tools', type check of shared and client: all pass |
| Coverage map with one court at (−60, 143.5), 145 m from the nearest start, and with the mend 5eae669b9 | all 12 test files that read that map pass, 264 tests |

The walks, loose bodies, headroom and ways also pass on the two stages after the chapel's.

## Flaws and what isn't proven

- On High my pictures come from a software renderer without smooth edges: thin wires and far lines break up into dots. On Low they are smooth.
- Against a dark background the mesh looks lighter than the posts, because it catches the sky.
- From 60 m on the diamonds are coarser.
- A real court's net has its posts 12.8 m apart; ours stand 40 cm further in on either side.
- Nobody has played there, and there are no frame times from a real graphics card. How the mesh looks while one runs past it isn't checked.
