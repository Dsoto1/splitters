# The cadet rooms' washstands: two ways to give props back

25 December 2026, Athletics session, for lane B's lead. **Tried on a throwaway copy only:** nothing is on the map, in the kit or in a building
piece. Both ways lie here as patches, for role 4 and the campus session if you want one.

## In short

- **Way B, my recommendation if you want room on the counter:** the washstands of two neighbouring rooms become one prop. **50 props back**, no code,
  and nothing changes to look at or to walk into. It costs one kind of prop.
- **Way A, what you asked me to try:** the washstand as part of the room's furniture, in the wood's surface. **108 props back** and no new kind. The
  enamel is right in colour, shape and smoothness, but **the lamps' soft reflection on its top is gone.** Nothing is to be made plainer to win
  room, so I stop there.
- **Neither makes the game faster.** Both make room among the 1,500 props, 1,498 of which are used.

**A correction first.** In [the walk](WALK-INSIDE.md) I called way A untried. Role 4 had built it the day before with the enamel in a second
material (47a6d969 on `wip/stj-capacity`): 108 props fewer, one draw more on average, and you closed it at zero. What `set.mjs` must learn
for two surfaces is written there, with tests. What it still lacks is the client's part: levels of detail for a model of two materials (`models.ts`,
`propBatches.ts`).

![High: today, way A, way B](pictures/27-sinks-high.jpg)

(The same on Low is being taken.)

## Side by side

On the common copy with all my lists and Architecture's 201 to 205 (content c79415884f1e):

| | Today | A: in the room's set | B: two rooms' as one prop |
|---|---|---|---|
| Props (limit 1,500) | 1,498 | 1,390 | 1,448 |
| Kinds of prop (120) | 116 | 116 | 117 |
| Look on High and Low | | no reflection of the lamps on the top, else as today | as today: every triangle, colour and normal the same |
| Collision | | the same to 5 mm; 28 more, all in shut rooms | the same to 3 mm |
| Rounds, and the bots' 1,888 ways | | not run | 15,980 of 16,001 rounds meet the same within 3 mm; no way changes |
| Triangles near / middle / far | washstand 144 / 42 / 36, set 1,416 / 654 / 216 | set 1,560 / 696 / 240 of 1,600 / 720 / 240 | 288 / 84 / 72 |
| File | 18,580 and 163,080 bytes | 177,780 of 200,000 | 34,092 |
| Draws, mean of eight places | being measured | being measured | being measured |
| Triangles, mean of the eight | being measured | being measured | being measured |

## Way A, and why I stop

- **What works.** Every corner of the washstand reads the same quiet spot of the wood's picture, so no grain shows on the white. From 1 m, 2 m and along
  the wall I couldn't tell it from today's in two rooms.
- **What doesn't.** Today's enamel has a roughness of 0.24, the wood 0.74. Where a lamp stands at the right angle, today's top carries a soft bright patch,
  and it wanders as one walks past. In the wood's surface it is gone. A brighter spot in the wood's picture can't bring it back: on High the engine lets
  it go down to 0.58 at the least, and on Low there is no picture at all.
- **The twelve triangles** that stopped role 4 (252 on the farthest level, the limit is 240) can go: that level, from 94 m on, needs neither the plinth
  nor the top and bottom of the mirror cabinet. It is in the patch and would help role 4's version too.
- **It would also need** a condition on 17 washstands in five building pieces, or they'd stand there twice, and the ten in `maps/test_coverage.json` taken out.

`patches/washstand-in-the-set.patch`: `room.json`, `set.mjs`, `kitprops.mjs`, `academy.mjs`.

## Way B, and what it needs

- **The rooms are 4 m wide and each washstand has the same place in its own**, so two neighbours always stand 4.00 m apart, facing the same way. 50
  such pairs are on the copy, each inside one building piece. The other 29 white washstands stay as they are.
- **In the kit:** one entry in `room.json`, `kit.room.sink_pair`, 40 lines of data (`patches/washstand-pair.patch`). The kit's own check takes it, no limit is
  passed. Then the rebuild, and its name in the two lists in `kitprops.test.mjs`.
- **In the pieces:** a choice, off by default, so no map changes by itself. New parts go at the end, so no part changes its number.

  | Piece | Washstands today | The pair, at | Facing |
  |---|---|---|---|
  | `setpiece.dorm_bay` | 22, 31 | (−1.61, 0, 7.295) | 90° |
  | the same, south side | 40, 49 | (1.61, 0, 0.705) | −90° |
  | `setpiece.dorm_bay_closed` | 34, 43 | (1.61, 0, 0.705) | −90° |
  | `setpiece.dorm_corner_bay` | 29, 38 | (−1.61, 0, 7.295) | 90° |
  | `setpiece.dorm_entry_bay` | 20, 29 | (−1.61, 0, 7.295) | 90° |

- **Not before the gym's stage.** Today's map and the first two stages stand at 120 of 120 kinds. From the gym on it is 117 and falling.
- **A pair counts as a larger thing,** so it keeps its full detail to 60 m instead of 28 m. That is about 10,000 triangles more at the very most, of about a million.

## Nothing else comes close

I counted every arrangement of two props that repeats inside a building piece and could be one, by the kit's own rules. After the washstands' 50 come the
shut doors of the closed bays, 14 for one kind, and the blackboard with the desks before it, 10. The rest gives eight or fewer. Not tried.

## Not proven

- A real graphics card. The pictures and the draws come from this container's software renderer.
- A finished client doesn't know the new kind yet. For pictures and draws the pair's own file stood in for the oak washstand, which this map has none of.
- No match was run. My trial steps put the pairs down to the millimetre and the degree; that is where the 3 mm come from.
