# The campus's plain pieces, drawn again (KIT-REFRESH, campus share)

30 December 2026. The owner, 29 December: "any kenny assets that were just recreated 1-1 in house should be refreshed to actually look
good and as if it belongs here."

## Drawn again

The lead chose ten by how they look up close: school wall, honours, wall crest, globe, notice board, washstand, chandelier, tall library cases, chalkboard, iron fence; and the blocks on the
filing cabinets became archive boxes. Ids, looks, sizes, boxes and the number of materials (one each) are as before. Near shapes: `tools/content/kit/paintwork.mjs`
(paintings, map, plates, crest, sheets) and `fittings.mjs` (washstand, chalkboard, chandelier, fence); books and globe in `library.mjs`.

High: [walls](2026-12-30-campus-refresh/high-walls.jpg), [rooms](2026-12-30-campus-refresh/high-rooms.jpg), [library, classroom, fence](2026-12-30-campus-refresh/high-more.jpg). Low:
[walls](2026-12-30-campus-refresh/low-walls.jpg), [rooms and fence](2026-12-30-campus-refresh/low-rooms.jpg). Before on the left, from the same spot.
Kitchen looks of the washstand, the menu and the mess hall: [High](2026-12-30-campus-refresh/high-kitchens.jpg), [Low](2026-12-30-campus-refresh/low-kitchens.jpg) (the green one stands there for the picture only).
The far copies, forced near for the picture: [level 1](2026-12-30-campus-refresh/far-copies.jpg).

| Piece | Triangles near (before → now) | Level 1 | Level 2 |
|---|---|---|---|
| `kit.school.wall` map | 152 → 1926 | 100 → 189 | 47 → 70 |
| `kit.school.wall` portraits | 120–124 → 733–741 | 58–62 → 135–139 | 34 → 74–78 |
| `kit.sign.honours` | 114–1758 → 1071–1994 | 72–125 → 116–233 | 30–32 → 32 |
| `kit.sign.crest_wall` shield | 77 → 207 | 61 → 61 | 28 → 28 |
| `kit.library.globe` | 456 → 1858–1928 | 192–270 → 248 | 44 → 44 |
| `kit.board.notice` | 112 → 480 | 80 → 100 | 36 → 36 |
| `kit.cabinet.sink_mirror` | 144 → 744 (kitchen looks 818) | 42 → 48–126 | 36 → 36 |
| `kit.lamp.chandelier_bowl` | 318 → 1668 | 206 → 246 | 48 → 48 |
| `kit.bookcase.double_tall` | 730–742 → 1678–1692 | 326–406 → 250–256 | 138 → 138 |
| `kit.bookcase.press_tall` | 754–772 → 1632–1640 | 356–366 → 298–306 | 192 → 192 |
| `kit.board.chalk` | 86–90 → 646–802 (menu 1026) | 44 → 56–60 | 30–40 → 20–38 |
| `kit.fence.iron` | 214 → 862 | 184 → 184–192 | 50 → 50 |
| `kit.school.cabinet` filing | 448 → 484 | 256 → 280 | 46 → 46 |

What shots strike (`compare-pieces.mts`, old model against new; the map, portraits, honours, crest, chalkboard and chandelier collide with nothing):

| pieces | lost, % | gained, % | worst side, % | what stops a rifle's round, m² |
|---|---|---|---|---|
| globe | 4.3 | 2.3 | 7.7 | 0.03 → 0.02 |
| notice board, filing cabinets | 0 | 0 | 0 | the same |
| washstand, all six looks | 0.1 | 0.3 to 0.6 | 0.9 | 0.48 → 0.46, kitchen looks 0.35 → 0.37 |
| library cases, the two tall and the two lower ones | 0.4 to 0.7 | 0 | 1.4 | 0.63 to 0.99, each within 0.02 |
| iron fence, whole and broken | 0.1 to 0.2 | 0.4 | 1.1 | 0.18 → 0.18, 0.19 → 0.2 |

A submachine gun's round is stopped within 7 % of before on all of them.

- People's and bots' ground and bots' sight are the same for all of them.
- The iron fence's bars stay square and as thick as they were. Round ones of the same width let 14 % of the shots by that had struck before, 34 % from the worst side, so the new shape is in
  the collars, heads and post caps.
- Changed along, since they are built from these: `kit.room.sink_pair`, `kit.room.office`, `kit.school.pictures` (its officers), `kit.bookcase.double` and `press`, `kit.fence.iron_broken`.
- The honours board's first look was a dark shape without a face; it has a painted officer now. Its test said it should stay as it was and says otherwise now.
- Level 1 of the portraits, map, honours, globe, notice board and chalkboard is painted by the generator (`painted`, `kit/farLook.mjs`): recoloured from the near model, as the other pieces' are,
  the faces went dark and wood grain came back on plates and paper.
- Names on the map and boards are the invented ones the boards had; nothing on the notice board or in the running hand can be read. The chalkboard says GEOMETRY and a² + b² = c².
- Files: 1.3 MB more in all, before compression.
- Not touched, by the lead's word: closet fronts, toilet, trophy case, fireplace, serving line, drinks, the cadets' desk, the oak doors.

## The list they were chosen from

Every kit kind on St. Jasper's (120 kinds, 1,488 placements) that Helper 2's branch hasn't changed was photographed where it stands, at eye height on High, and looked at.
Left out unseen: tables, chairs, benches, flags, cars, the cannon, the window wall; also roofs and the building's windows. Low wasn't looked at.

**True copies of an old pack's piece still on the campus are four:** the iron fence (here), and fridge, stove and shelf end, which Helper 3 has. The rest below are our own
first designs that are flat or cut out like paper beside the redrawn furniture.

![Each piece where it stands](2026-12-30-campus-refresh/list.jpg)

Counts are places on the campus, those inside the room sets included.

| # | Piece | Places | What looks like a toy | What I would draw |
|---|---|---|---|---|
| **1** | `kit.cabinet.closet_front_pair` | 146 pairs | two flat boards with a cut line for a door | framed and fielded door, moulding, real hinges and a knob |
| **2** | `kit.cabinet.sink_mirror` | 144 → 744 (kitchen looks 818) | 42 → 48–126 | 36 → 36 |
| **3** | `kit.school.wall` | 44 | map of five-sided patches; portraits cut from flat shapes | coasts, rivers and relief lines; faces with light and shadow, moulded frames |
| **4** | `kit.school.cabinet`, filing look | 17 | drawers without gaps or frames, solid blocks on top | drawers in a steel or oak frame, label holders, file boxes with lids |
| **5** | `kit.fence.iron` | 25 | the old copy: thin square bars, square posts | round bars with collars, cast heads, posts with a cap; every bar on its old line |
| **6** | `kit.washroom.toilet` | 22 | a twelve-sided bowl, a flat lid on a drum | an oval bowl on a shaped foot, a seat with a gap, a softer cistern |
| **7** | `kit.sign.honours` | 16 | the same cut-out portrait, a wood-grained gold frame, bars for text | as 3; plates with short lines of text, bolts |
| **8** | `kit.board.chalk` | 86–90 → 646–802 (menu 1026) | 44 → 56–60 | 30–40 → 20–38 |
| **9** | `kit.bookcase.double_tall`, `press_tall` | 12 + 3 | books as wide bricks with wood grain | the books and mouldings of Helper 2's bookcases, in this size |
| **10** | `kit.lamp.chandelier_bowl` | 8 | a ring of twelve straight pieces, cubes for candles | a round ring with rivets, turned candle sleeves, a rounder bowl; its light as it is |
| 11 | `kit.sign.crest_wall` | 18 | wood grain across the white and purple | the same crest in painted relief |
| 12 | `kit.cabinet.trophy` | 13 | one flat board below the glass | two fielded doors, a crown; the cups stay |
| 13 | `kit.wall.fireplace` | 10 | a painting of two triangles, a plain surround | a painted landscape, a keystone and jambs |
| 14 | `kit.library.globe` | 7 | wood grain over the seas | clear land and sea, a brass ring |
| 15 | `kit.shop.serving_line` | 4 | food as flat coloured sheets | trays with something in them |
| 16 | `kit.shop.drink_station` | 3 | coloured drums, square taps | shaped jugs and taps |
| 17 | `kit.board.notice` | 1 | wood grain on the paper | paper with lines and pins |

The ten proposed were rows 1 to 10; the ten drawn are named above.

Not on the list, and why:

- `kit.table.desk_hutch_pair` (146 pairs, in every cadet's room) looks plain too, but tables and desks are out of my share.
- The oak doors (over 180 places) are flat boards with iron straps; they were accepted with the door work.
- `prop.hp_bed` (6) is soft and rounded, a community model and not one of our kits.
- Good as they are: lamps, headstones, memorials, class stones, rifle rack, piano, rugs, potted plants, class photographs, lockers, showers, stair rails, cold room, organ, tennis court.

## After the join (30 December 2026)

The two redrawn street lamps on the campus after the one rebuild, by day and at night, High and Low: the glass glows at night, on its old place.

![Cast-iron Lamp Post and Street Lantern](2026-12-30-campus-refresh/lamps-after-join.jpg)
