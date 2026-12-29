# The early kit pieces drawn again (KIT-REFRESH)

The owner, 29 December 2026: "any kenny assets that were just recreated 1-1 in house should be refreshed to actually look good and as if it belongs here."
Only what is drawn changes: ids, looks and their numbers, size box, solid and breaking stay. `tools/content/kit/roomseats.mjs` draws them, near and far;
`kit/sofa.mjs` and the old bookcase are gone.

## Seats, desk and bookcases as they are now

| Piece | Triangles near (before → now) | Level 1 (before → now) | Level 2 (before → now) |
|---|---|---|---|
| `kit.sofa.armchair` | 82–98 → 394–482 | 46 → 38–46 | 18 → 18 |
| `kit.sofa.two_seat` | 92–162 → 536–714 | 46 → 38–46 | 18–42 → 18 |
| `kit.sofa.corner` | 114–170 → 468–652 | 70 → 54–68 | 44–48 → 26 |
| `kit.seat.chair` | 104–112 → 270–318 | 62–80 → 54 | 18–26 → 18 |
| `kit.table.desk` | 126–146 → 236–670 | 34 → 32–40 | 10 → 10 |
| `kit.bookcase.tall` | 294–690 → 362–836 | 98–206 → 100–134 | 28–94 → 10 |
| `kit.bookcase.wide` | 804–1294 → 1082–1584 | 136–466 → 154–322 | 36–118 → 10 |

Looks of one piece now differ in form too:

- Sofas and armchair: turned, block or bun feet, cloth to the floor (grey), buttons on the back cushions (green, leather).
- Desk: oak has a turned leg end and cup pulls, walnut a second pedestal and brass drops, pine squared legs and knobs, office a steel frame and bar pulls
  without wood grain, dark a panelled end and drops, green squared legs and brass knobs. Drawer fronts are raised and fielded in a frame.
- Bookcases: arched or carved heads or a plain crown, plinth or bracket feet, plain, panelled or slatted ends, fielded doors.

Far shapes keep the new outline: backs lean, arms slope, legs stand in, the desk's open end is open, the bookcase keeps crown, base and shelves.
Level 2 of the desk and of both bookcases stays a plain block, as it was: 10 triangles are not enough for legs or shelves.
The desk still collides as its whole box, so a round stops in the air beside a turned or squared leg, as it already did under the knees.

Pictures, before on the left: [sofas and bookcases](2026-12-29-kit-refresh/room-sofas-books.jpg), [desks, and 22 m and 42 m](2026-12-29-kit-refresh/room-desk-far.jpg),
[Low, and a real room on High and Low](2026-12-29-kit-refresh/room-low.jpg) (now only).

## The first three, as first shown (replaced by the above)

| Piece | Triangles near (before → now) | Farther (same) | File size (before → now) | Budget now |
|---|---|---|---|---|
| `kit.sofa.armchair` | 82–98 → 394–484 | 46 / 18 | 14–16 → 26–29 kB | 530 / 60 / 42 |
| `kit.seat.chair` | 104–112 → 270–318 | 62–80 / 18–26 | 15–17 → 25–28 kB | 330 / 80 / 30 |
| `kit.table.desk` | 126–146 → 274–366 | 34 / 10 | 15–18 → 23–30 kB | 390 / 50 / 40 |

The yardstick, `kit.house.club_chair`, has 758 near by.

- Armchair: round edges, a back and a back cushion that lean, a crowned seat cushion, a cord along its front and round the arms' fronts, turned feet.
  Quieter cloth: rose, green, blue, leather, grey, each the same kind of colour as before.
- Chair: tapered legs, hind legs that bend into a leaning back, a bowed crest rail, slats or rails that follow it, an eased or stuffed seat on an
  apron, round stretchers. The stuffed seats no longer show wood grain.
- Desk: an eased top, a pedestal on a plinth, drawers in dark joints with bar pulls, a drawer over the knees, a framed end, a modesty panel.

Pictures, before on the left: [High](2026-12-29-kit-refresh/first-high.jpg) and [Low](2026-12-29-kit-refresh/first-low.jpg), 4 m and 1.5 m (the armchair's
rose was made a shade lighter after these); [a real room](2026-12-29-kit-refresh/first-room.jpg), High and Low, with the final rose.
