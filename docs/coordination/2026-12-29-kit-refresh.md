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
| `kit.seat.chair` | 88–112 → 264–312 | 62 → 54 | 18–38 → 18 |
| `kit.table.desk` | 106–146 → 242–730 | 34 → 32 | 24–32 → 10 |
| `kit.bookcase.tall` | 294–690 → 362–836 | 98–206 → 100–134 | 28–94 → 10 |
| `kit.bookcase.wide` | 804–1294 → 1082–1584 | 136–466 → 154–322 | 36–118 → 10 |

Looks of one piece now differ in form too:

- Sofas and armchair: turned, block or bun feet, cloth to the floor (grey), buttons on the back cushions (green, leather).
- Desk: oak has a turned leg end and cup pulls, walnut a second pedestal and brass drops, pine squared legs, boards between them and knobs, office a steel frame and bar pulls
  without wood grain, dark a panelled end and drops, green squared legs, two panels between them and brass knobs. Drawer fronts are raised and fielded in a frame.
- Bookcases: arched or carved heads or a plain crown, plinth or bracket feet, plain, panelled or slatted ends, fielded doors.

Far shapes keep the new outline: sofa backs lean, arms slope, legs stand in, the desk's end is a panel, the bookcase keeps crown, base and shelves.
Level 2 of the desk and of both bookcases stays a plain block, as it was: 10 triangles are not enough for legs or shelves.
The desk collides as its whole box for people; a shot strikes what is drawn (below, "What shots strike"), so its end has a panel between the legs.

Pictures, before on the left: [sofas and bookcases](2026-12-29-kit-refresh/room-sofas-books.jpg), [desks, and 22 m and 42 m](2026-12-29-kit-refresh/room-desk-far.jpg),
[Low, and a real room on High and Low](2026-12-29-kit-refresh/room-low.jpg) (now only).

## The rest of the rooms: chairs, tables, cabinets, wall shelf, bin, beds

| Piece | Triangles near (before → now) | Level 1 (before → now) | Level 2 (before → now) |
|---|---|---|---|
| `kit.seat.chair_cushion` | 82 → 274 | 62 → 54 | 26–48 → 12–18 |
| `kit.seat.bench` | 88–128 → 280–312 | 62 → 54 | 18 → 18 |
| `kit.seat.office` | 298–326 → 638–690 | 100–124 → 104 | 20–54 → 20 |
| `kit.table.dining` | 116–122 → 154–572 | 68 → 52–64 | 10–48 → 18 |
| `kit.table.console` | 88 → 152–608 | 80 → 64 | 10–42 → 18 |
| `kit.table.round` | 132–332 → 680–840 | 42–66 → 60 | 26–62 → 30 |
| `kit.table.workbench` | 104–158 → 454–740 | 82–108 → 80–108 | 20 → 18 |
| `kit.cabinet.kitchen` | 82–208 → 216–562 | 26–86 → 30–32 | 22–52 → 10 |
| `kit.cabinet.media` | 102–142 → 306–480 | 26–76 → 30–68 | 24–46 → 10 |
| `kit.shelf.wall` | 134–190 → 293–579 | 70–76 → 32 | 38–42 → 16 |
| `kit.bin.waste` | 44–60 → 304–544 | 28 → 54–70 | 10–26 → 10 |
| `kit.bed.double` | 104–122 → 564–852 | 42–50 → 70 | 30–46 → 18 |
| `kit.bed.bunk` | 214–242 → 698–776 | 176–182 → 176–182 | 52–60 → 48–52 |
| `kit.bed.bunk_chest` | 360–500 → 826–1034 | 210–226 → 210 | 84–104 → 66–72 |

Drawn by `kit/roomtables.mjs`, `kit/roomcases.mjs` and `kit/roombeds.mjs` (the chair with a cushion and the bench by `kit/roomseats.mjs`). Looks differ in form:

- Dining table: turned legs (oak, painted), tapered legs (cloth), plain posts with cut edges (pine, weathered), column legs and two drawers (walnut).
- Console: tapered or turned legs, none, one or two drawers with knobs, brass drops or a cup pull.
- Round table: every look round with a moulded edge, on a turned base or four curved feet; the cloth is drawn tight over a thin top, the wooden apron set back below it.
- Office chair: a stuffed back on a shell, plain or in channels, arms on uprights or bent steel straps, a star foot on castors.
- Workbench: a thick top with dog holes, a wooden vice, drawers or framed doors between posts, a plank side.
- Cabinets: fielded, framed or flat fronts, cup, knob, drop or bar pulls, on a plinth, bracket feet or splayed legs; stone worktops without wood grain.
- Wall shelf: scrolled iron or sawn wooden brackets; books in sets, jars, a plant and a picture.
- Bin: a pedal bin (steel), open with pressed rings (green, rusty), a liner over the rim (black), a push flap (blue, red).
- Double bed: panelled, arched or slatted head, turned or squared posts, or stuffed all round. Bunk: panelled or boarded ends.

Far shapes that can't follow: level 2 of both cabinets stays a plain 10-triangle block. Dining table and console have 18 there (some looks had 10), so a
top stands over a set-in block. The bunk's far shapes are the first version's; they fit the new near one. `kit.bed.bunk_chest` (St. Jasper's) has the
new bunk's body beside its footlocker, and so have the rooms built from it.
All these tables and cabinets still collide as before: dining table, console and workbench as their whole box for people, open legs or not.

Pictures, before on the left: [tables and cabinets](2026-12-29-kit-refresh/rest-tables-cabinets.jpg), [bins, chairs, shelf, beds](2026-12-29-kit-refresh/rest-beds-chairs.jpg),
[1.6 m, 22 m, 42 m and two real rooms](2026-12-29-kit-refresh/rest-near-far-rooms.jpg), [Low, and the bookcase with its quieter pages](2026-12-29-kit-refresh/rest-low-books.jpg) (now only).

## Pipes, machines, hoppers, signs, crates and stone walls

| Piece | Triangles near (before → now) | Level 1 (before → now) | Level 2 (before → now) |
|---|---|---|---|
| `kit.pipe.valve` | 724–836 → 1548–1780 | 276–328 → 388–394 | 28–120 → 96 |
| `kit.pipe.riser` | 204–284 → 634–798 | 88–136 → 88–128 | 34–62 → 38–70 |
| `kit.pipe.junction` | 384–640 → 1052–1200 | 144–216 → 204 | 94–114 → 116 |
| `kit.pipe.glass` | 448–592 → 848–956 | 128–132 → 160 | 58–70 → 96 |
| `kit.machine.heavy` | 156–260 → 449–629 | 112 → 98 | 28–58 → 36 |
| `kit.machine.window` | 186–238 → 372–628 | 122–138 → 118–126 | 46–52 → 28 |
| `kit.machine.scanner` | 148–208 → 488–524 | 72 → 116 | 28–44 → 44 |
| `kit.machine.piston` | 580–668 → 896–1056 | 200–216 → 166–182 | 22–86 → 86 |
| `kit.machine.cog` | 312–336 → 640–780 | 120–184 → 120 | 72–78 → 24 |
| `kit.machine.lever` | 102–182 → 440–488 | 76 → 134 | 32–48 → 30 |
| `kit.console.panel` | 240–256 → 692–738 | 110–118 → 116–124 | 58–60 → 26 |
| `kit.hopper.tall` | 160–254 → 530–647 | 38 → 36 | 32–36 → 26–30 |
| `kit.hopper.round` | 434–642 → 926–1129 | 50 → 58 | 44–48 → 48 |
| `kit.crate.factory` | 378–438 → 704–904 | 70 → 86–110 | 60–66 → 20 |
| `kit.crate.factory_long` | 300–372 → 450–578 | 68 → 76–96 | 44–66 → 10–64 |
| `kit.sign.warning` | 82–184 → 200–478 | 36–88 → 36–88 | 6–30 → 6–28 |
| `kit.sign.cone` | 94–204 → 342–598 | 28–88 → 31–88 | 8–48 → 20–36 |
| `kit.sign.cone_slim` | 94–204 → 342–598 | 28–88 → 31–88 | 8–48 → 20–36 |
| `kit.wall.stone` | 482–518 → 964–1234 | 56–222 → 196–204 | 54–120 → 10–100 |
| `kit.wall.stone_broken` | 366–400 → 918–1036 | 106–224 → 162–178 | 70–92 → 30 |

Drawn by `kit/plantwork.mjs` (pipes, hoppers' parts), `kit/machinework.mjs`, `kit/signs.mjs`, `kit/casework.mjs` (generator kind `exportcase`, in place of
`yokecrate`; the plain hall crates keep `crate`) and `kit/laidstone.mjs`. Size boxes, solids and breaking are the same in the generated table for all 502 families.
Shops, shelves and appliances of this wave are on another branch.

- Pipes: turned bodies between bolted flanges, saddle feet, tie rods or hoops; the liquid stands level in the glass one.
- Machines: cut edges, louvres, portholes and hatches in frames, dials, tie rods, quadrants with scales; quieter yellow, blue and red.
- Console: leaning screens under a brow, cheeks with dials, a desk with a keyboard. Hoppers: rolled beams and hoops, ribs, grilles.
- Signs: a framed board on a post in a socket, a folding floor stand with print, a banded marker. Cones: rolled lip, sleeves, cut feet.
- Factory crates: grooved boards, braces or uprights by look, a saddle of three beams or a steel channel with eyes; labels and corner plates on some looks.
- Stone walls: split stones in uneven courses with dark joints, rough capstones; the broken one shows the stones' tops and ends, not a dark slab.

Most have two to three times the triangles they had near by (they were the barest); the dearest is the valve with 1,780. The rooms with two bunks grew to 4,180 triangles and 393 kB (budget for sets now 4,200 and 400 kB).
Far shapes that can't follow: level 2 of the riser is a plain drum with its band, of the hoppers a box or drum; the striped board is one mixed colour from 60 m.

Pictures, before on the left: [pipes and machines](2026-12-29-kit-refresh/plant-pipes-machines.jpg), [machines, console, hoppers](2026-12-29-kit-refresh/plant-machines-hoppers.jpg),
[signs, crates, walls](2026-12-29-kit-refresh/plant-crates-walls.jpg), [far, and real places](2026-12-29-kit-refresh/plant-far-places.jpg),
[Low, and the rooms' last pieces](2026-12-29-kit-refresh/plant-low-small.jpg) (now only).

## Crates, carton, narrow track, conveyor and concrete barrier (wave 3)

| Piece | Triangles near (before → now) | Level 1 (before → now) | Level 2 (before → now) |
|---|---|---|---|
| `kit.crate.wood` | 292–324 → 292–408 | 52–140 → 36–52 | 10–74 → 10 |
| `kit.crate.wood_long` | 344–376 → 382–494 | 68 → 68–76 | 10–64 → 10 |
| `kit.crate.framed` | 270 → 288–378 | 146–156 → 50 | 58–64 → 10 |
| `kit.crate.bin` | 290–314 → 346–394 | 66–178 → 74 | 50 → 50 |
| `kit.box.carton` | 160–224 → 178–194 | 12–20 → 12 | 10–18 → 10 |
| `kit.train.track_narrow` | 294 → 374–398 | 42 → 42 | 24 → 24 |
| `kit.conveyor.belt` | 584–692 → 608–764 | 126–208 → 126–184 | 52–116 → 10–62 |
| `kit.barrier.concrete` | 34–128 → 104–392 | 18–60 → 32–68 | 18–28 → 16–42 |

- Small and long crate: boards nailed to corner cleats under a boarded lid. By look: plain, an X brace between rails, a mended board, or steel corners (the military look has
  a stencilled block, no words).
- Framed crate: a painted steel frame with cut edges, corner plates and bolts, without wood's grain. By look: a flat-steel cross, upright boards under a rail, plain boards, sheets under a rail.
- Open bin: cut post heads, a board along the walls' top. By look: two bolted bands, stakes, one band.
- Carton: soft corners, swollen sides, two flaps under torn tape. By look: hand holes, this-side-up arrows with a label, a dented corner with tape both ways.
- Narrow track: bare steel, rounded rail heads, joint bars, worn sleepers; spikes or bolted clips by look.
- Conveyor: rolled-steel beams, pressed covers with air slots, bent guide tubes, a control box with a panel and a stop.
- Concrete barrier: the shape our Jersey barrier is cast with, at this piece's own profile: cut edges, slots, slanting stripes; only the worn look has chips.

Left as they are, since they don't look like the old packs: `kit.drum.steel` and `kit.camp.stump`.

Track in the wide gauge (after wave 3): `kit.train.track`'s rails, plates and spikes are bare steel now, without wood's grain (setting `plain`; same shape, 1,204 triangles as before).
[Before and now](2026-12-29-kit-refresh/track.jpg). `kit.train.rails` never had wood's grain (its detail is painted metal) and is unchanged.

What shots strike: every look within 2 % lost and 0.2 % gained, no opening. Sizes and solids are the same. What stops a round is within 5 % for a rifle, except on the framed
crate, where it is 4 to 9 % more (0.153 → 0.159 to 0.167 of 1.5 m²); a submachine gun's round is stopped on the small crate, whose boards lie a few millimetres
nearer the front than in wave 3's first version, on (before → now, m² of 0.44) plain 0.204 → 0.213, X brace 0.206 → 0.204, weathered 0.192 → 0.186, military 0.204 → 0.195, dark 0.206 → 0.213:
within 5 %.

The boards' grooves: the shadow map draws every face pulled inwards along its normal (packages/client/src/game/sunSkirts.ts), so two walls that only touch let lines of sun through
the crate's shadow. Each groove's walls therefore run on 16 mm behind the next board. No triangles more.

Picture, before on the left in each pair: [wave 3](2026-12-29-kit-refresh/wave3.jpg).

## What shots strike

The boxes are the same (feet, bots, sight: no difference), but a shot strikes the drawn triangles inside them, so a new shape is also new cover against bullets.
Measured old model against new with `tools/content/compare-pieces.mts` (16 sides, level and 12° down; share of the shots that struck before and now fly past / share gained).
The rule (the lead, 30 December): no look over 10 % either way, no opening of 0.05 m² or more. The first redrawing broke it for tables, desks, chairs, bins, a media cabinet and the broken wall;
their legs, slats, rails and panels went back to the old lines, with the new detail on them. As they stand now:

| pieces | lost, % | gained, % | largest opening, m² |
|---|---|---|---|
| dining table | 3 to 8.2 | 0.3 to 0.8 | 0 |
| desk | 0.2 to 2.2 | 0.1 to 4.9 | 0 |
| console table | 4.8 to 9.8 | 7.1 to 7.3 | 0 |
| round table | 4.4 to 9.3 | 1.6 to 5.1 | 0 |
| chair, chair with cushion | 2.7 to 5.3 | 0.3 to 1.5 | 0 |
| bench | 4.1 to 8.3 | 5 to 5.5 | 0.002 |
| office chair | 7.1 to 8 | 2.5 to 3.2 | 0 |
| bin | 2.7 to 5.6 | 0 to 2.3 | 0 |
| media cabinet | 2 to 6.5 | 0 | 0 |
| broken stone wall | 2.7 to 6 | 2.1 to 3 | 0.019 |
| scanner, lever, double bed, tall bookcase, armchair, two-seater | 5 to 10 | under 10 | under 0.05 |
| the other machines, pipes, hoppers, console panel, factory crates, stone wall, signs, workbench, kitchen cabinet, bunks, wide bookcase, corner sofa | 5 or less | under 10 | hoppers 0.034 to 0.045 |

Picture, three columns twice, old, first redrawing, mended: [cover mended](2026-12-29-kit-refresh/cover-mended.jpg). The pictures further up show these pieces before the mending.

The cog shows 0.074 in the tool, but nothing is open: the tool's ray runs exactly along an edge on both sides of it. Sampled every quarter of a millimetre at half its height, no line passes through.

The rows of docs/coordination/2026-12-23-replaced-pieces.md for these pieces were measured on the earlier models; only the bench's is measured again.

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
