# The shops and appliances drawn again (KIT-REFRESH)

The method and the rules are [the rooms' page](2026-12-29-kit-refresh.md). Ids, looks and their numbers, size box and collision boxes stay; each still draws
as one piece with one material. `tools/content/kit/shopfit.mjs` draws the shelves, the stall and the upright freezers, `shopstands.mjs` the counter, the
checkout, the bottle return, the bakery and produce stands and the chest freezer, `whitegoods.mjs` the fridge, the stove and the washer, `goods.mjs` what
stands on shelves: cartons, tins, jars, jugs, bottles and bags with plain labels and no brands. `kit/shop.mjs` and `kit/cabinet.mjs` are gone;
`kit/market.mjs` keeps the shopping cart.

| Piece | Triangles near (before → now) | Level 1 (before → now) | Level 2 (before → now) |
|---|---|---|---|
| `kit.stall.market` | 114–194 → 148–458 | 74–82 → 74–170 | 18–26 → 18–46 |
| `kit.stall.counter` | 36–96 → 116–242 | 20 → 20–44 | 10–18 → 10–38 |
| `kit.shelf.gondola` | 346–932 → 578–893 | 184–470 → 316–346 | 82–120 → 98–120 |
| `kit.shelf.gondola_snack` | 246–688 → 528–868 | 166–412 → 274–324 | 62–116 → 90–120 |
| `kit.shelf.end` | 198–366 → 320–495 | 108–202 → 144–184 | 36–90 → 76–120 |
| `kit.shop.checkout` | 160–170 → 342 | 102–112 → 96 | 30 → 30–60 |
| `kit.shop.bottle_return` | 282–286 → 434–438 | 112 → 100 | 48–70 → 74–98 |
| `kit.shop.bakery_stand` | 828–998 → 958–1072 | 362–568 → 342–578 | 100–114 → 84–108 |
| `kit.shop.produce_stand` | 812–992 → 722–866 | 198–270 → 326–408 | 82–112 → 96–120 |
| `kit.appliance.freezer_upright` | 526–674 → 670–796 | 74–110 → 74–110 | 40–90 → 66–100 |
| `kit.appliance.freezer_chest` | 298–374 → 439–765 | 150–172 → 136–272 | 70–92 → 44–120 |
| `kit.appliance.fridge` | 106–126 → 184–220 | 40 → 40 | 34–38 → 30–36 |
| `kit.appliance.stove` | 374–422 → 582–698 | 42 → 42 | 28–40 → 18–38 |
| `kit.appliance.washer` | 230 → 464 | 70 → 68 | 50–58 → 56–60 |
| `kit.house.washer` | 230 → 464 | 70 → 68 | 10 → 10 |

`kit.house.washer` wasn't on the list: the washing machine's generator draws it too, so it has the new look as well.

What is new, and how looks of one piece differ in form:

- Stall: a boarded table on tapered legs, crates of fruit, canvas that hangs a little and ends in scallops, points or a straight edge. Stripes now stay from
  afar, and so does the colour of the fruit.
- Counter: fielded panels, upright boards, or cloth in folds.
- Shelves: painted steel, a strip for prices along each shelf, a sign with a clean line (the end shelf has a word: GROCERIES, BOTTLES, CEREAL, OFFERS).
- Checkout: painted sheet steel with a stripe instead of the coarse pattern (its detail is `painted_metal` now, its surface is still wood, so rounds
  and steps are as before), a belt with seams, a scanner's glass, a packing plate, a register with a drawer, keys, a printer and a screen.
- Bottle return: a crate of bottles in its slot, a steel collar, a screen in a bezel, a slip of paper.
- Bakery stand: arched loaves, rolls, round loaves and baguettes in baskets; BREAD on its back.
- Produce stand: round fruit in crates on a boarded plinth, price boards with chalk, a melon.
- Freezers: signs and words (DRINKS, DAIRY, FROZEN, FROZEN FOOD; FROZEN, ICES, SALE), eased frames, packs and tubs with labels.
- Fridge: doors of pressed sheet, papers under magnets, water and ice in one. Stove: rings under glass, or gas burners under iron grates; a clock, a
  drawer. Washer: a rolled rim, glass that bulges, a dial with marks.

## Against the old ones: what shots strike

A shot strikes the drawn triangles inside a piece's boxes, so a new drawing can change cover though the boxes are the same. Every look was measured, the old
model (45c6055ef) against the new one, by the rays of `tools/content/compare-pieces.mts` (16 sides, level and 12° down). The boxes, the ground people and bots
stand on and what bots see past are the same for all 64 looks.

| Piece | Shots that struck and now fly past, % | Shots gained, % | Lost from its worst side, % | New openings of 12 cm, m² | Area that stops a submachine gun, % | … a rifle, % |
|---|---|---|---|---|---|---|
| `kit.stall.market` | 1.7 to 2.4 | 3.4 to 3.8 | 3.8 | 0 | -5 to -3 | -10 to -8 |
| `kit.stall.counter` | 0.2 to 1 | 0 to 0.2 | 3.4 | 0 | -1 | -9 to -2 |
| `kit.shelf.gondola` | 0.4 to 1.5 | 2 to 3.4 | 8.3 | 0.021 | +0 to +11 | -8 to +4 |
| `kit.shelf.gondola_snack` | 0.7 to 1.6 | 2.3 to 3.8 | 4.3 | 0.01 | +5 to +15 | +2 to +7 |
| `kit.shelf.end` | 0.3 to 1.4 | 1.3 to 1.9 | 4.8 | 0.002 | +15 to +22 | +4 to +9 |
| `kit.shop.bakery_stand` | 0.7 to 0.9 | 0.1 to 0.2 | 2.5 | 0.01 | -1 | +4 to +5 |
| `kit.shop.checkout` | 1.9 to 2.5 | 0.2 | 4 | 0 | -5 to -2 | -7 |
| `kit.shop.bottle_return` | 0.6 | 0 | 2.1 | 0 | +0 | +0 |
| `kit.shop.produce_stand` | 3 to 3.3 | 0.1 to 0.2 | 5.2 | 0 | -6 to -5 | -9 to -8 |
| `kit.appliance.fridge` | 0.9 | 0.1 | 3.5 | 0 | +0 | -1 to +0 |
| `kit.appliance.stove` | 0.2 to 1.3 | 0 | 4.9 | 0 | -1 to +0 | -2 to +0 |
| `kit.appliance.washer` | 0.6 | 0 | 3.4 | 0 | +0 | +1 |
| `kit.appliance.freezer_upright` | 0.2 | 0 | 1.3 | 0 | -1 to +0 | -1 to +0 |
| `kit.appliance.freezer_chest` | 1 | 0 | 2.2 | 0 | +0 | +0 |
| `kit.house.washer` | 1 | 0 | 3.7 | 0 | +0 | +0 |

Four things were mended for this: a divider stands on each shelf, and something always stands at a shelf's two ends (seen end on, shots found corners open);
the stall's table is solid all through again; the boarded counter's joints are lines, not slits; the picked-over snack shelf holds less.
The end shelf's goods stop a submachine gun on more of its face than before: they lie closed one beside the other, where the old ones had slits.
What lies on the stall stops no round, as before; its crates are bigger, so more of what one sees there lets shots through (the limit in the outside-boxes
test is 18 %).

## Pictures

Before on the left. In maps, 4 m from the middle of the piece and nearer:

- [Checkout, bottle return, bakery and produce stands](2026-12-29-kit-refresh/shop-rest-stands.jpg) in Primeval Park, High
- [Chest freezer, fridge, stove, washer, counter](2026-12-29-kit-refresh/shop-rest-appliances.jpg) in Ironhold Prison, High
- [The same nine on Low](2026-12-29-kit-refresh/shop-rest-low.jpg), near
- [From about 24, 62, 18 and 42 m](2026-12-29-kit-refresh/shop-far.jpg)
- [Nine close views](2026-12-29-kit-refresh/shop-close.jpg), now only

The first three as first shown (the fruit is rounder and the shelves' signs are cleaner since): High, [stall and freezer](2026-12-29-kit-refresh/shop-first-high-stall-freezer.jpg)
and [shelves](2026-12-29-kit-refresh/shop-first-high-shelves.jpg); [Low](2026-12-29-kit-refresh/shop-first-low.jpg).

After the pictures in maps were taken, the shelves got their dividers, and three small things changed: the paper on the fridge is blue instead of white, the checkout's belt lies 1.5 cm deeper
in its rim, and a panel on the bakery stand's back is gone.

## Wave 3: lamps, coat rack, station, fireplace (30 December): nothing drawn again

Looked at as they are, in the team's prop lineup, every look but two of the computer bank's: `kit.lamp.post`, `kit.lamp.lantern_post`, `kit.house.desk_lamp`,
`kit.house.floor_lamp`, `kit.home.coat_rack`, `kit.station.terminal`, `kit.station.computer_bank`, `kit.home.fireplace`. All eight were made on 27 to
29 December and already have turned posts, bent necks, framed screens, laid brick and mouldings; none looks like the old packs. They stay.
[One sheet](2026-12-29-kit-refresh/wave3-lamps-station.jpg). Not looked at in a map or at night.
