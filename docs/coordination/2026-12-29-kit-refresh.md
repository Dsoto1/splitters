# The early kit pieces drawn again (KIT-REFRESH)

The owner, 29 December 2026: "any kenny assets that were just recreated 1-1 in house should be refreshed to actually look good and as if it belongs here."
Only what is drawn changes: ids, looks and their numbers, size box, solid and breaking stay. `tools/content/kit/roomseats.mjs`, `roomtables.mjs`, `roomcases.mjs` and `roombeds.mjs` draw them, near and far;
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

## The rest of the rooms: chairs, tables, cabinets, wall shelf, bin, beds

| Piece | Triangles near (before → now) | Level 1 (before → now) | Level 2 (before → now) |
|---|---|---|---|
| `kit.seat.chair_cushion` | 82 → 280 | 62 → 54 | 26–48 → 18 |
| `kit.seat.bench` | 88–128 → 286–318 | 62 → 54 | 18 → 18 |
| `kit.seat.office` | 298–326 → 904–1012 | 100–124 → 104 | 20–54 → 20 |
| `kit.table.dining` | 116–122 → 154–592 | 68 → 52–64 | 10–48 → 18 |
| `kit.table.console` | 88 → 152–552 | 80 → 64–72 | 10–42 → 18 |
| `kit.table.round` | 132–332 → 632–840 | 42–66 → 60 | 26–62 → 30 |
| `kit.table.workbench` | 104–158 → 454–740 | 82–108 → 80–108 | 20 → 18 |
| `kit.cabinet.kitchen` | 82–208 → 216–562 | 26–86 → 30–32 | 22–52 → 10 |
| `kit.cabinet.media` | 102–142 → 306–480 | 26–76 → 30–60 | 24–46 → 10 |
| `kit.shelf.wall` | 134–190 → 293–579 | 70–76 → 32 | 38–42 → 16 |
| `kit.bin.waste` | 44–60 → 352–632 | 28 → 54–70 | 10–26 → 10 |
| `kit.bed.double` | 104–122 → 596–1122 | 42–50 → 70 | 30–46 → 18 |
| `kit.bed.bunk` | 214–242 → 930–1082 | 176–182 → 176–182 | 52–60 → 48–52 |

Drawn by `kit/roomtables.mjs`, `kit/roomcases.mjs` and `kit/roombeds.mjs` (the chair with a cushion and the bench by `kit/roomseats.mjs`). Looks differ in form:

- Dining table: turned legs (oak, painted), tapered legs (cloth), a trestle of boards (pine, weathered), two turned columns with a stretcher (walnut).
- Console: tapered or turned legs, none, one or two drawers with knobs, brass drops or a cup pull.
- Round table: every look round with a moulded edge, on a turned base or four curved feet; the cloth is drawn tight over a thin top, the wooden apron set back below it.
- Office chair: a back bent round the sitter, plain or in channels, arms on brackets or bent straps, a star foot on castors.
- Workbench: a thick top with dog holes, a wooden vice, drawers or framed doors between posts, a plank side.
- Cabinets: fielded, framed or flat fronts, cup, knob, drop or bar pulls, on a plinth, bracket feet or splayed legs; stone worktops without wood grain.
- Wall shelf: scrolled iron or sawn wooden brackets; books in sets, jars, a plant and a picture.
- Bin: a pedal bin (steel), open with pressed rings (green, rusty), a liner over the rim (black), a push flap (blue, red).
- Double bed: panelled, arched or slatted head, turned or squared posts, or stuffed all round. Bunk: panelled or boarded ends.

Far shapes that can't follow: level 2 of both cabinets stays a plain 10-triangle block. Dining table and console have 18 there (some looks had 10), so a
top stands over a set-in block. The bunk's far shapes are the first version's; they fit the new near one. `kit.bed.bunk_chest` (St. Jasper's) keeps the old
bunk, as do the rooms built from it.
All these tables and cabinets still collide as before: dining table, console and workbench as their whole box, open legs or not.

Pictures, before on the left: [tables and cabinets](2026-12-29-kit-refresh/rest-tables-cabinets.jpg), [bins, chairs, shelf, beds](2026-12-29-kit-refresh/rest-beds-chairs.jpg),
[1.6 m, 22 m, 42 m and two real rooms](2026-12-29-kit-refresh/rest-near-far-rooms.jpg), [Low, and the bookcase with its quieter pages](2026-12-29-kit-refresh/rest-low-books.jpg) (now only).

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
