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

## Fence, chest, round vessels, skip, nightstand, cargo crate and guard frame (wave 4)

What was left of the pieces first drawn at an old pack's size and not redrawn in waves 1 to 3 or by Helper 3, pictured in the game on High, near and at 22 m, with how often our maps place them.

**Looks like a toy, drawn again now** (most placed first): `fence.rail` (129), `station.supply_chest` (40), `bedroom.nightstand` (27), `station.barrel` (25), `station.ore_skip` (25), `depot.guard_frame_high` (23), `station.cargo_crate` (21), `station.canister` (19), `station.tall_canister` (18).

**Looks like a toy, not in this wave** (wave 5 below has since drawn six of them again: the coins, the fire, the coolant pipe, the truss, the column and the frame module):

- `camp.rowboat` (11): as short as a tub (its size box is 2.3 by 2.0 m with the oars out); a real boat's lines need a longer box.
- `tomb.coins` (9): coins as thick as biscuits.
- `camp.fire` (6): big even stones.
- `pipe.coolant` (6): hexagon flanges, few sides.
- `hull.truss` (4): fat posts, big round holes.
- `hull.column` (3): fat eight-sided rings.
- `hull.frame_module` (2): as the truss.
- `station.canister_wide` and `depot.guard_frame` (on no map): still the old drawings of the pieces redrawn here.

**Fine as they are:** drum.steel (152), house.shelf_open_wide (68), library.rug (64), fence.iron (63), house.shelf_open (61), house.counter (58), house.plant_column (56), camp.stump (53), bedroom.bunk_bed (46), vessel.urn (32), house.bar_stool (29), skytrain.beam (28), vessel.barrel (26), home.palm (26), crate.cargo (24), house.bin_round (24), home.candles (22), monument.obelisk (21), drum.steel_open (21), house.fridge_slim (20), camp.shelter (19), camp.lantern (19), bedroom.bed_single (19), camp.tent_long (18), station.wide_console (17), home.bottle_crate (17), house.plant_leafy (16), station.wall_display (15), crate.cargo_stack (14), bedroom.dresser (14), hull.floor_fan (13), vessel.vase (13), home.speaker (13), tomb.skull (13), camp.cart (12), crate.army (12), station.console (12), tomb.chest (12), tomb.candles (12), hull.column_pipes (11), hull.wall_ribbed (11), vessel.urn_broken (11), bedroom.bed_king (11), station.desk_terminal (11), station.corner_console (11), depot.fuel_tank (10), hull.wall_banded (10), hull.wall_ducts (10), hull.wall_panelled (10), fence.iron_broken (10), hull.floor_light (9), house.oven_slim (9), home.rug_round (9), tomb.coffin (9), station.power_unit (8), barrier.jersey_hazard (8), tool.anvil (7), depot.storage_tank (7), crate.ammo_ww2 (7), container.dry_58 (7), container.dry_50 (7), camp.frame (6), hull.column_round (6), container.dry_57 (6), house.chandelier_glass (6), depot.pallet (5), hull.cables_floor (5), house.larder (5), bedroom.chest_drawers (5), bedroom.crew_bunk (5), home.first_aid (5), plant.small (4), hull.airlock (4), hull.floor_plate (4), hull.wall_low (4), container.open_doors (4), container.site_office (4), barrier.water (4), camp.awning (3), hull.floor_vent (3), hull.cables_long (3), hull.cables_hanging (3), monument.fountain (3), home.rug_round_large (3), home.carton_open (3), barrier.hazard_block (3), crate.cargo_low (2), skytrain.cab (2), tomb.coin_bag (2), hull.doorway (1), hull.wall_half (1), hull.item_stand (1), crate.cargo_cube (0), fence.palisade (0), fence.town (0).

(Helper 3 has lamp.post, lamp.lantern_post, house.desk_lamp, house.floor_lamp, station.terminal, station.computer_bank, home.coat_rack, home.fireplace. Left out, as the owner is choosing or keeps them: the four kept pieces, the flag, trucks, the metal barricade, the window wall, cannon holds, tables, chairs and benches.)

| Piece | Triangles near (before → now) | Level 1 (before → now) | Level 2 (before → now) |
|---|---|---|---|
| `kit.fence.rail` | 64 → 124–176 | 44 → 44 | 36–40 → 38 |
| `kit.bedroom.nightstand` | 168 → 218–233 | 90 → 64–86 | 56 → 54 |
| `kit.station.supply_chest` | 178 → 462–476 | 114 → 96–110 | 20 → 20 |
| `kit.station.cargo_crate` | 204 → 534–614 | 100 → 72 | 12 → 12 |
| `kit.station.canister` | 340 → 796–922 | 234 → 220–236 | 150 → 92 |
| `kit.station.tall_canister` | 518 → 1086–1216 | 291 → 291–307 | 150 → 92 |
| `kit.station.barrel` | 370 → 478 | 244 → 177 | 102 → 56 |
| `kit.station.ore_skip` | 310 → 516–609 | 130 → 118 | 64 → 56 |
| `kit.depot.guard_frame_high` | 272 → 584–680 | 240 → 176 | 112 → 112 |

- Wooden fence: rails run on over the posts from end to end, bolted, so a row of them reads as one fence. By look: sawn rails and pointed posts, split rails that wander and slanting post heads, half-round rails.
- Supply chest: a moulded transit case: soft corners, two lips at the lid, pressed ribs, latches, folding grips, two runners. By look: where ribs, latches and the second colour sit.
- Nightstand: legs that run up as corner posts, panels let in, a thin eased top. By look: one drawer with a knob, two with bars, a framed one with a cup pull and block feet.
- Station barrel, supply canister, tall canister: round, hoops rolled in their own paint instead of fat dark bands, a domed lid under a ring, a level behind glass. By look: grips, flat staves, or slanting stripes.
- Ore skip: plates that slope up to a rolled rim, folded stiffeners, hollow fork channels, a heap of broken rock. By look: a lug, a bolted plate or bars at its ends; lumps or gravel.
- High guard frame: box beams bolted to posts on foot plates, gussets, piers with cut edges. By look: slanting stripes, reflectors, two bands.
- Cargo crate: sheet sides with a pressed field, cast corners, a lid on latches, fork pockets. By look: upright ribs, plain, level grooves.

The farther levels have the new outline at no more triangles than before, but for the two canisters' first (2 and 16 more at most).

What shots strike (16 sides, level and 12° down) and what stops a round (m², before → now); no opening of 0.05 m² or more, sizes and solids the same:

| Piece | Lost % | Gained % | Submachine gun | Rifle | Precision rifle |
|---|---|---|---|---|---|
| `kit.fence.rail` | 2.2–3.3 | 1.3–4 | 0.063–0.064 → 0.058–0.062 | 0.047–0.048 → 0.042–0.045 | 0.047–0.048 → 0.042–0.045 |
| `kit.bedroom.nightstand` | 3.5–4.3 | 0.8 | 0.242 → 0.234–0.236 | 0.209 → 0.200–0.201 | 0.146 → 0.138–0.140 |
| `kit.station.supply_chest` | 6.3–6.4 | 0.1 | 0.994 → 0.953–0.956 | 0.930 → 0.901 | 0.805 → 0.769–0.770 |
| `kit.station.cargo_crate` | 2.6 | 0 | 1.130 → 1.158 | 0.327 → 0.358–0.359 | 0.327 → 0.358–0.359 |
| `kit.station.canister` | 4.7–5.3 | 0.2 | 1.068 → 1.020–1.022 | 1.018 → 0.964–0.970 | 0.753 → 0.711–0.720 |
| `kit.station.tall_canister` | 5.8–6 | 0.1 | 2.892 → 2.712–2.735 | 2.802 → 2.683–2.693 | 2.517 → 2.351–2.362 |
| `kit.station.barrel` | 2.2 | 0.6 | 0.500 → 0.486 | 0.434 → 0.417 | 0.037 → 0.017 |
| `kit.station.ore_skip` | 2–2.1 | 0.5–0.6 | 2.005–2.010 → 1.982–1.988 | 1.899–1.912 → 1.901–1.913 | 1.678–1.690 → 1.678–1.684 |
| `kit.depot.guard_frame_high` | 5.5 | 0 | 3.562 → 3.481 | 3.065 → 3.025 | 1.562 → 1.507 |

The rifles' figures for the fence, and the precision rifle's for the barrel, are a few square centimetres either way: such a round went through nearly all of both before too.

Near pictures, before on the left: [wave 4](2026-12-29-kit-refresh/wave4.jpg); at 22 m and 62 m: [far](2026-12-29-kit-refresh/wave4-far.jpg); near on [Low](2026-12-29-kit-refresh/wave4-low.jpg).

## Camp fire, coolant pipe, truss, column, frame module and coins (wave 5)

The last toy shapes that stand on maps. In a new module, `tools/content/kit/outpost.mjs`; the four generators they had are gone. Ids, looks (order and colours), size boxes and solids are the same. Triangles at the three levels, before → now:

| Piece | Near | Middle | Far |
|---|---|---|---|
| `kit.camp.fire` | 680 → 627–697 | 144 → 128–148 | 58 → 58 |
| `kit.pipe.coolant` | 496–872 → 1094–1286 | 76–332 → 214–262 | 22–114 → 76 |
| `kit.hull.truss` | 672 → 992–1088 | 192 → 176 | 144 → 144 |
| `kit.hull.column` | 358 → 616–784 | 262 → 230–262 | 42 → 42 |
| `kit.hull.frame_module` | 552 → 1080–1176 | 152 → 160 | 104 → 96 |
| `kit.tomb.coins` | 1256 → 1276–1396 | 240 → 240 | 54 → 43 |

- Camp fire: field stones of mixed sizes, soot on their inner sides, a bed of ash, wood burnt from one end. Grey: split logs leant together. Sand: logs laid crosswise. It is out, as before: no flame, no light.
- Coolant pipe: round. White and grey have flanges with a ring of bolts, orange and teal clamped collars; ribs, band and hatch differ by look, and the line along each side sits in clamps.
- Truss: rolled steel posts on concrete piers, bolted splice plates in the look's bright colour (it was whole bands and feet). White: lattice beams; slate: ribbed ones; graphite: long pressed holes.
- Column: a round shaft on a cone with ribs, a hatch to its cables, the line of light as before. White: bolted rings with ribs between them; slate: rolled hoops; graphite: flared castings.
- Frame module: cast corners with a slotted hole, a bolted sleeve on each post. White: ribbed beams; slate: pressed holes; graphite: lattice.
- Coins: half as thick, twice as many, a raised rim round the face; each colour is stacked in its own way.

Near, the column has up to 2.2 times its early triangles (it had 358), the frame module 2.1, the white pipe 1.9 and the orange one 2.5 (it had 496). In the middle and far, the white pipe has more than before (76 → 214, 22 → 76), the other three fewer; the frame module has 8 more in the middle, for its dark corners.

What shots strike (16 sides, level and 12° down) and what stops a round (m², before → now); no opening of 0.05 m² or more (the largest, on the white column, is 0.043). Nobody collides with the fire and the coins:

| Piece | Lost % | Gained % | Submachine gun | Rifle | Precision rifle |
|---|---|---|---|---|---|
| `kit.pipe.coolant` | 0.5–3 | 0.7–1.2 | 2.771–2.914 → 2.817–2.836 | 2.681–2.859 → 2.731–2.744 | 2.415–2.567 → 2.475–2.514 |
| `kit.hull.truss` | 0 | 3.6 | 9.319 → 9.556 | 8.674 → 8.225–8.367 | 5.094 → 4.614–4.663 |
| `kit.hull.column` | 5.9–6.8 | 1.5–2.4 | 4.233 → 3.928–3.999 | 4.104 → 3.821–3.879 | 3.874 → 3.583–3.696 |
| `kit.hull.frame_module` | 0.5 | 0.5 | 6.108 → 6.096–6.106 | 5.400 → 5.281–5.290 | 2.808 → 2.630–2.638 |

A precision rifle's round goes through a little more of the truss than before (9 % less of it stops one), since its posts and beams are hollowed at their sides; deeper hollows would look better but cost a fifth of that cover, so they stay shallow.

Near pictures, before on the left: [wave 5](2026-12-29-kit-refresh/wave5.jpg); from 10 to 62 m: [far](2026-12-29-kit-refresh/wave5-far.jpg); near on Low, and close on High: [Low](2026-12-29-kit-refresh/wave5-low.jpg).

## Lamp posts, toilets, candles and the stone cross (wave 6, first half)

| Piece | Triangles near (before → now) | Level 1 | Level 2 | File, kB (before → now) |
|---|---|---|---|---|
| `kit.lamp.post` | 332 → 730–738 | 220 → 184–200 | 86 → 86–90 | 49 → 68 |
| `kit.lamp.lantern_post` | 306 → 658–702 | 216 → 164 | 72 → 72 | 46 → 62–64 |
| `kit.washroom.toilet` | 488 → 984–1006 | 154 → 154 | 60 → 60 | 35 → 53–54 |
| `kit.washroom.toilet_long` | 488 → 984–1006 | 154 → 154 | 60 → 60 | 35 → 53–54 |
| `kit.home.candles` | 399 → 776–992 | 141 → 141 | 84 → 84 | 28 → 42–52 |
| `kit.tomb.candles` | 657 → 952–1120 | 153 → 153 | 81–91 → 69 | 46 → 54–61 |
| `kit.hall.cross_stone` | 147 → 347–563 | 92 → 80 | 50 → 50 | 23 → 36–50 |

- Lamp posts (`kit/lampworks.mjs`): a base turned like cast iron, rings, a slimmer shaft, thin bars over the glass. Street lamp: black is fluted with a scrolled bracket and a finial, green is plain
  and bends over like a crook. Lantern post: a cradle under the lantern and a ladder bar; green fluted, black plain with rings. The lanterns hang where they hung, in the same size and glass, and light the same.
  The double lamp post is one of the kept pieces: it still comes from `kit/lamps.mjs`, unchanged.
- Toilets: an egg-shaped bowl with its trap behind, seat and lid with a dark line between them, a cistern with round corners. Looks differ: lever or button, one look of each piece without a lid.
- Candles: wax in runs with a drop at the end, uneven rims, a pool in tongues. Dished, slumped to one side, or many runs. The painted flames stay still and in their place.
- Cross: worn steps, a block with cut corners, a niche sunk under a point; the ends of the cross are flared (grey), lobed (sand), or a ring runs round the crossing (dark).

What shots strike, as in the waves before (worst: the one direction that lost most); no opening of 0.05 m² or more. Nobody collides with the candles:

| Piece | Lost % | Gained % | Worst % | Submachine gun | Rifle | Precision rifle |
|---|---|---|---|---|---|---|
| `kit.lamp.post` | 7.6–8.7 | 2.6–4.2 | 10.2–11.3 | 1.034 → 0.982–0.987 | 1.034 → 0.982–0.987 | 1.034 → 0.982–0.987 |
| `kit.lamp.lantern_post` | 5.8 | 1.7–2 | 7.5 | 0.491 → 0.461 | 0.247 → 0.218 | 0.015 → 0.014–0.015 |
| `kit.washroom.toilet` | 2.1 | 0.4 | 3.7–4 | 0.346 → 0.342–0.343 | 0.296 → 0.285–0.290 | 0.082 → 0.081–0.082 |
| `kit.washroom.toilet_long` | 1.9 | 0.3 | 3.8 | 0.387 → 0.384 | 0.299 → 0.284–0.292 | 0.128 → 0.121–0.124 |
| `kit.hall.cross_stone` | 7.1–8.5 | 1.4–1.6 | 10.9–12.4 | 0.333 → 0.323–0.327 | 0.221 → 0.217–0.219 | 0.053 → 0.054–0.055 |

Pictures, before on the left: [near, High](2026-12-29-kit-refresh/wave6a.jpg); [far on High, near on Low](2026-12-29-kit-refresh/wave6a-far-low.jpg); [the lamps and the candles at night](2026-12-29-kit-refresh/wave6a-night.jpg).

## Station, fire bowl, shield, generator, canisters and anvil (wave 6, second half)

| Piece | Triangles near (before → now) | Level 1 | Level 2 | File, kB (before → now) |
|---|---|---|---|---|
| `kit.station.computer_bank` | 1066–1074 → 1384–1418 | 146 → 146 | 80 → 80 | 112–113 → 137–140 |
| `kit.station.globe_table` | 826 → 1376–1520 | 246 → 246 | 58 → 58 | 98 → 102–111 |
| `kit.hall.fire_bowl` | 1046 → 1686–1854 | 182 → 182 | 100 → 100 | 95 → 136–138 |
| `kit.oddments.round_shield` | 606 → 690–778 | 184 → 146–154 | 122 → 101 | 66 → 45–55 |
| `kit.oddments.generator` | 354 → 1044–1076 | 98 → 114 | 90 → 90 | 38 → 76–77 |
| `kit.oddments.canister_rack` | 1172 → 1376–1512 | 284 → 284 | 200 → 200 | 76 → 86–98 |
| `kit.tool.anvil` | 160–206 → the same | 80 → 80 | 28–38 → 28–38 | 22–25 → the same |

The limit is 140 kB a file: the computer bank and the fire bowl are close under it. The generator has three times its triangles near by, more than the double asked for: before it was all flat blocks.

- `kit/soft.mjs` is new: an outline with rounded corners and a body whose rims are chamfered. The computer bank, the generator and the trolley's skids use it.
- Computer bank: racks curved into their slope, a toe under the console, a rounded hood. White shows a plan and has units with grips, slate a trace and open drive bays, sand cells and both.
- Globe table: a panel in every side, a collar round the lit ring, a smooth globe instead of squares, a turned stem. Slate has two paths that cross, sand a half hoop that holds the globe.
- Fire bowl: a rolled rim, forged lugs with round heads, bent feet on pads. Black has eight straps, rust six riveted plates, bronze a moulding and a ring in every lug. Its coals, logs, still flames and the game's fire are as before.
- Round shield: jointed boards, a boss on a riveted flange; four straps (red), two bars (blue), a stitched hide rim (oak). The iron no longer shows the wood's grain.
- Generator: louvres, round-headed frames with a sunk field, framed windows; plates with a duct (white), windings under a cowl (blue), a grille (worn).
- Canister trolley: a pressed deck, bottles with shoulders; hand wheels (yellow), screwed caps and straps (blue), guard collars (red).
- Anvil: only its iron changed, which read the wood's grain and is plain now.

What shots strike; no opening of 0.05 m² or more. Nobody collides with the shield, and the anvil is the same:

| Piece | Lost % | Gained % | Worst % | Submachine gun | Rifle | Precision rifle |
|---|---|---|---|---|---|---|
| `kit.station.computer_bank` | 1.9 | 0 | 2.9–3 | 5.547 → 5.471–5.473 | 5.444 → 5.366–5.367 | 5.199 → 5.119–5.120 |
| `kit.station.globe_table` | 1.4–2.1 | 2.3–2.8 | 5.1–5.4 | 0.727 → 0.724–0.725 | 0.318 → 0.303–0.305 | 0.305 → 0.292 |
| `kit.hall.fire_bowl` | 4.2–4.3 | 4.9–5 | 6.8–6.9 | 2.042–2.043 → 2.052–2.064 | 1.871–1.872 → 1.856–1.871 | 1.626–1.627 → 1.608–1.621 |
| `kit.oddments.generator` | 1.2 | 0.2–0.3 | 1.6–1.7 | 4.871 → 4.848–4.853 | 4.729 → 4.700–4.707 | 4.302 → 4.249–4.265 |
| `kit.oddments.canister_rack` | 3.5–4.6 | 0.6–0.8 | 5.6–6.5 | 2.221 → 2.129–2.145 | 2.025 → 1.920–1.939 | 1.733 → 1.647–1.659 |

Pictures, before on the left: [near, High](2026-12-29-kit-refresh/wave6b.jpg); [far on High, near on Low](2026-12-29-kit-refresh/wave6b-far-low.jpg).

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
