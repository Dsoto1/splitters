# The tennis court on Tamarack Street: a real fence

25 December 2026, Architecture session, for lane B's lead. **On the map since 25 December, together with the chapel
(content `fd3b1b76d7c4`), checked there, draws included. New and on no map yet: [wider white lines](#the-lines-wider).**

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

## The lines, wider

`steps-court-lines.json`, six steps. **[Today and with the list, from 35 m and from 5, Low and High](97-court-lines.jpg)**

From 35 m the white lines broke into dashes on Low when seen flat (the campus session's walk of 25 December, number 9). At that distance 8 cm are a point and a half of the
picture, and the fence's wires, a point wide, cut the line. The list makes the five lines 16 cm wide and the white border 18 cm in place of 10. The court keeps its true size.

- **No patch and nothing to rebuild.** The lines aren't in the piece, they are blocks on the map (its step 24). Six sizes change: no block, prop or light more, and the ids stay. It
  goes on any map with the court, alone, before or after the other lists, with any SEED. What it changes has the number `b74ca516fc56` on today's map and on five later ones.
  It goes with the campus session's small mends, right after Harlan Pryce (`draft-small-mends.json`, its last six steps).
- **Checked on today's map:** 188 of 188 walks round and through the court in each of the three sizes, no loose body caught, all 1,888 bots' ways to the centimetre as before,
  the map check and every count as before.
- **Why 16:** at 12 cm the lines' far ends still break; at 18 and 20 they hold no better than at 16, and from near they look like a road's.
- **What stays:** a line that runs across the view stays thin and grey, because one sees little more than its edge. On High the far ends still break up behind the wires here; this
  container draws High without smooth edges. From 5 m the lines look broad, though still a court's: a real one has 5 cm, its base line up to 10.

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
| Every unit test that reads this map, with chapel and court on it (33 files, among them the flicker check and the all-maps test) | all pass once the mend 5eae669b9 is in. Without it six tests of `facesUpdate` are red, on the coverage map, not on this one |
| Coverage map with one court at (−60, 143.5), 145 m from the nearest start, and with the mend 5eae669b9 | all 12 test files that read that map pass, 264 tests |

The walks, loose bodies, headroom and ways also pass on the two stages after the chapel's.

## Draws, counted by Capacity

Draws, then thousands of triangles, by day, without and with the court. Counted with the piece from d34bab632; the net's width changes no draw.

| Place | Low (844 × 390) | High (1280 × 720) |
|---|---|---|
| From the street | 126 → 126, 668 → 676 | 257 → 258, 1,491 → 1,508 |
| From the lawn in the east | 197 → 197, 915 → 923 | 298 → 298, 1,278 → 1,285 |
| Inside, by the north-east gateway | 124 → 124, 685 → 692 | 242 → 242, 1,055 → 1,061 |

**By night**, High, 64 players, from the nearest start (spawn_2932, 31 m away) looking north: 558 → 559 draws, limit 650.

Capacity also ran the team's whole check on the same map with the newest piece: nothing failed, all 96 partitions stand.

## What changes for play

**The court opens a lot of sight.** The black walls were 3.5 m high and hid everything behind them. Capacity's count across that ground: one body sees
another on 55 % of the lines, before on 13 %; lines longer than 50 m go from 3,360 to 18,536. No start newly sees another start, a flag or a hill that is
nearer than 220 m. Whoever crosses the court can be seen and shot at from the street and from the lawns; only the cloth at the south end hides.

## Flaws and what isn't proven

- On High my pictures come from a software renderer without smooth edges: thin wires and far lines break up into dots. On Low they are smooth.
- Against a dark background the mesh looks lighter than the posts, because it catches the sky.
- From 60 m on the diamonds are coarser.
- A real court's net has its posts 12.8 m apart; ours stand 40 cm further in on either side.
- Nobody has played there, and there are no frame times from a real graphics card. How the mesh looks while one runs past it isn't checked.
