# House interiors: what is left of the old pack, and what ours is to be

28 December 2026, lane A, St. Jasper's helper session, on `wip/kit-house-20261228` (from the hull branch). For *Kenney and Quaternius out of the game*: the pack `quaternius-house-interior`, the largest old family still on the maps.

**In short:** 43 kinds in the pack, 36 of them still stand, 1,337 times on 26 maps. **For 18 kinds (707 placements) a piece of ours was there already. For the other 18 (630 placements) there is one now,** `kit.house.*` (sections 4 to 8): pieces only, no alias, no map.

Counted on the maps of main d08663c56 as the game opens them, set pieces included. The wall shelf (`hm_wall_shelf`, 166 in the map files) is an alias of `kit.shelf.wall` since long, so it is not in the count.

![The old pieces, from the front and from behind, with the nearest of ours at the right](2026-12-28-house-interiors/old-pieces.jpg)

## 1. Ours is there

| Old piece | Placed | Where most | Size (w × h × d, m) | Ours | Word |
|---|---|---|---|---|---|
| Wooden Chair, `hm_chair_wood` | 191 on 12 | Capitol Mall 64, Norman Shores 35, Flatpack Depot 19, Primeval Park 18 and 8 more | 0.41 × 0.95 × 0.44 | `kit.seat.chair`, dark look | the same size; its back and legs are drawn otherwise, 0.03 m² stops a round on both |
| Office Chair, `hm_chair_office` | 109 on 14 | Glasswork Office 25, Capitol Mall 21, Undergate Transit 15, Norman Shores 13 and 10 more | 0.45 × 1 × 0.49 | `kit.seat.chair_cushion` at 1.05 | the old "office" chair is a dining chair with a cushion, not a swivel chair |
| Toilet, `hm_toilet` | 73 on 7 | Ironhold Prison 26, Diamond Park 24, Test Coverage 12, Maple Court 6 and 3 more (in set pieces: dorm office bay 6, dorm corner bay 2, gym front 2, pool locker wing 2) | 0.5 × 0.8 × 0.71 | `kit.washroom.toilet` | washroom family, on `wip/stj-halls-20261226` |
| Bathroom Sink, `hm_bathroom_sink` | 53 on 8 | Ironhold Prison 26, Diamond Park 8, Maple Court 7, Norman Shores 4 and 4 more | 0.91 × 0.95 × 0.54 | `kit.washroom.basin` | washroom family |
| Bunk Bed, `hm_bunk_bed` | 46 on 4 | Ironhold Prison 24, Iron Tide 18, Flatpack Depot 2, Serene City 2 | 1.29 × 1.8 × 2.37 | `kit.bedroom.bunk_bed` | bedroom family |
| Rug, `hm_rug` | 38 on 13 | Norman Shores 7, Flatpack Depot 6, Riot Junction 5, Crossroads 4 and 9 more (in set pieces: dorm entry bay 1, hall centre 1) | 1.74 × 0.03 × 2.53 | `kit.library.rug` at 0.67 | 1.74 × 2.55 m |
| Fireplace, `hm_fireplace` | 33 on 12 | Flatpack Depot 8, Riot Junction 6, Hollowmere Manor 4, Maple Court 4 and 8 more (in set pieces: dorm corner bay 1) | 1.78 × 1.4 × 0.63 | `kit.home.fireplace` | home family |
| Nightstand, `hm_nightstand` | 27 on 8 | Crossroads 7, Maple Court 6, Flatpack Depot 3, Hollowmere Manor 3 and 4 more | 0.69 × 0.6 × 0.69 | `kit.bedroom.nightstand` | bedroom family |
| Potted Palm, `hm_potted_palm` | 26 on 6 | Neon Galleria 12, Grand Marquee 4, Hollowmere Manor 4, Apex Ring 2 and 2 more | 1.93 × 1.6 × 2 | `kit.home.palm` | home family; hides less (its page) |
| Shower, `hm_shower` | 25 on 6 | Test Coverage 12, Maple Court 4, Ironhold Prison 3, Riot Junction 3 and 2 more (in set pieces: dorm bay end 2, dorm office bay 6, dorm corner bay 2, pool locker wing 4) | 1.18 × 2.2 × 1.17 | `kit.washroom.shower` | washroom family |
| Single Bed, `hm_bed_single` | 19 on 7 | Iron Tide 5, Atomic Court 4, Ironhold Prison 3, Crossroads 2 and 3 more | 1.31 × 0.9 × 2.62 | `kit.bedroom.bed_single` | bedroom family |
| Dresser, `hm_dresser` | 14 on 6 | Iron Tide 5, Flatpack Depot 3, Hollowmere Manor 3, Grand Marquee 1 and 2 more | 1.65 × 0.8 × 0.66 | `kit.bedroom.dresser` | bedroom family |
| Kitchen Sink, `hm_kitchen_sink` | 13 on 7 | Flatpack Depot 5, Glasswork Office 2, Neon Galleria 2, Grand Marquee 1 and 3 more | 0.5 × 0.95 × 0.55 | `kit.washroom.kitchen_sink` | washroom family; its dark green look goes with the counters |
| Bathtub, `hm_bathtub` | 11 on 7 | Grand Marquee 3, Norman Shores 2, Riot Junction 2, Hollowmere Manor 1 and 3 more | 0.96 × 0.75 × 2.32 | `kit.washroom.bathtub_long` | washroom family |
| King Bed, `hm_bed_king` | 11 on 5 | Hollowmere Manor 4, Maple Court 3, Crossroads 2, Flatpack Depot 1 and 1 more | 2.77 × 1.1 × 3.58 | `kit.bedroom.bed_king` | bedroom family |
| Washing Machine, `hm_washer` | 9 on 7 | Ironhold Prison 2, Norman Shores 2, Flatpack Depot 1, Grand Marquee 1 and 3 more | 0.79 × 0.9 × 0.81 | `kit.appliance.washer` | 4 cm narrower; thin metal, was concrete: a precision rifle goes through more of it (0.44 m² stop one, were 0.65) |
| Chest of Drawers, `hm_chest_drawers` | 5 on 2 | Primeval Park 3, Hollowmere Manor 2 | 3.42 × 1.3 × 1.1 | `kit.bedroom.chest_drawers` | bedroom family |
| Round Rug, `hm_rug_round` | 4 on 2 | Hollowmere Manor 3, Test Coverage 1 (in set pieces: dorm corner bay 1) | 4.75 × 0.03 × 4.83 | `kit.home.rug_round_large` | home family |

The bedroom, home and washroom families were built to the old pieces' sizes; their pages compare them by the game's rules. **The washroom family (four kinds here and the kitchen sink) waits for the owner's word on its looks** and is only on `wip/stj-halls-20261226`; it has to come over before a swap.

## 2. What was missing, and what each new piece is to be

| Old piece | Placed | Where most | Size (w × h × d, m) | Collides as | New | What it is | Why nothing of ours will do |
|---|---|---|---|---|---|---|---|
| Desk Lamp, `hm_desk_lamp` | 94 on 16 | Capitol Mall 20, Glasswork Office 14, Norman Shores 14, Undergate Transit 9 and 12 more | 0.2 × 0.45 × 0.36 | walked through | `kit.house.desk_lamp` | an arm lamp with a bell shade; glass by the `panes` way, steady | none of ours |
| Floor Lamp, `hm_floor_lamp` | 78 on 12 | Riot Junction 18, Maple Court 14, Capitol Mall 12, Flatpack Depot 9 and 8 more | 0.28 × 1.6 × 0.29 | walked through | `kit.house.floor_lamp` | a slim stand with a shade; the same light | none |
| Large Shelf, `hm_shelf_large` | 68 on 12 | Riot Junction 14, Apex Ring 10, Norman Shores 9, Maple Court 8 and 8 more | 1.52 × 2 × 0.34 | wood, 6 boxes | `kit.house.shelf_open_wide` | an open shelf in three bays, one sees through it | `kit.bookcase.wide`: closed, 0.5 m wider, twice as deep |
| Bookshelf, `hm_bookshelf` | 61 on 15 | Glasswork Office 10, Capitol Mall 8, Flatpack Depot 7, Hollowmere Manor 7 and 11 more | 1.04 × 2 × 0.34 | wood, 1 box | `kit.house.shelf_open` | eight boards between two sides, open at the back as well (bots saw a solid box: section 5) | `kit.bookcase.tall`: 0.23 m deeper, one would no longer see through |
| Tall Houseplant, `hm_houseplant_tall` | 61 on 18 | Glasswork Office 9, Maple Court 7, Capitol Mall 5, Iron Tide 5 and 14 more (in set pieces: dorm corner bay 1, dorm entry bay 2, hall centre 2) | 0.57 × 1.4 × 0.56 | walked through | `kit.house.plant_column` | the old one is a cactus: a column cactus, a snake plant and a fig in the same slim pot | `kit.plant.potted`: twice as wide |
| Long Kitchen Counter, `hm_kitchen_counter_long` | 58 on 10 | Flatpack Depot 15, Diamond Park 12, Neon Galleria 8, Glasswork Office 6 and 6 more | 0.59 × 0.95 × 0.66 | concrete, 1 box | `kit.house.counter` | a kitchen unit 0.59 m wide with three drawers (the old name says long, it is not) | `kit.cabinet.kitchen`: 0.91 m, a row of them would not fit |
| Armchair, `hm_armchair` | 44 on 11 | Capitol Mall 10, Riot Junction 8, Grand Marquee 5, Hollowmere Manor 5 and 7 more (in set pieces: dorm corner bay 2) | 1.57 × 1.04 × 1.2 | wood, 1 box | `kit.house.club_chair` | a low-backed armchair on four legs, 1.57 m wide | `kit.sofa.armchair`: 0.91 m; cover for one less |
| Stool, `hm_stool` | 29 on 4 | Flatpack Depot 12, Maple Court 8, Norman Shores 8, Test Coverage 1 | 0.32 × 0.65 × 0.34 | concrete, 1 box | `kit.house.bar_stool` | four legs, two rings, a round seat | none |
| Large Bin, `hm_bin_large` | 24 on 8 | Norman Shores 7, Maple Court 6, Riot Junction 5, Underdrain 2 and 4 more | 0.66 × 1 × 0.66 | concrete, 1 box | `kit.house.bin_round` | a round bin with a lid, a metre high | `kit.bin.waste`: 0.29 m, no cover |
| Fridge, `hm_fridge` | 20 on 9 | Diamond Park 5, Norman Shores 4, Maple Court 3, Atomic Court 2 and 5 more | 0.74 × 1.9 × 0.75 | concrete, 1 box | `kit.house.fridge_slim` | 0.74 m wide, 1.9 m high | `kit.appliance.fridge`: 1.02 m, would stand in its neighbour |
| Side Table, `hm_side_table` | 19 on 9 | Capitol Mall 5, Riot Junction 4, Grand Marquee 2, Hollowmere Manor 2 and 5 more | 1.01 × 0.6 × 1.01 | wood, 3 boxes | `kit.house.table_pedestal` | a round top on a turned foot | `kit.table.console`: a narrow side table |
| Houseplant, `hm_houseplant` | 16 on 6 | Grand Marquee 4, Maple Court 4, Norman Shores 3, Atomic Court 2 and 2 more | 0.96 × 0.9 × 0.87 | walked through | `kit.house.plant_leafy` | a low pot with broad split leaves | `kit.plant.potted`: taller, narrower leaves |
| Large Sofa, `hm_couch_large` | 13 on 5 | Capitol Mall 5, Crossroads 3, Runway Nine 3, Test Coverage 1 and 1 more (in set pieces: dorm corner bay 1) | 2.7 × 1.04 × 0.98 | concrete, 1 box | `kit.house.sofa_rolled` | a sofa with rolled arms, 2.7 m | `kit.sofa.two_seat`: 1.81 m |
| Chandelier, `hm_chandelier` | 11 on 5 | Test Coverage 5, Grand Marquee 3, Hollowmere Manor 1, Iron Tide 1 and 1 more (in set pieces: refectory bay 1) | 1.57 × 1 × 1.57 | walked through | `kit.house.chandelier_glass` | six arms with glass shades, `panes`, steady | `kit.lamp.chandelier_bowl`: hangs 0.6 m lower |
| Sofa, `hm_couch` | 10 on 5 | Riot Junction 4, Grand Marquee 2, Hollowmere Manor 2, Crossroads 1 and 1 more | 2.55 × 1.04 × 1.2 | concrete, 1 box | `kit.house.club_sofa` | the club chair three seats wide | `kit.sofa.two_seat`: 1.81 m |
| Round Table, `hm_table_round` | 10 on 6 | Flatpack Depot 3, Primeval Park 3, Hollowmere Manor 1, Iron Tide 1 and 2 more | 2.58 × 0.78 × 1.35 | wood, 7 boxes | `kit.house.table_oval` | an oval top on two turned feet, 2.58 m | `kit.table.round`: 1.51 m |
| Oven, `hm_oven` | 9 on 4 | Flatpack Depot 5, Glasswork Office 2, Hollowmere Manor 1, Pump Tower 1 | 0.59 × 0.95 × 0.66 | concrete, 1 box | `kit.house.oven_slim` | a cooker 0.59 m wide, to stand between the counters | `kit.appliance.stove`: 0.91 m |
| Kitchen Cabinet, `hm_kitchen_cabinet` | 5 on 4 | Maple Court 2, Glasswork Office 1, Iron Tide 1, Pump Tower 1 | 1.29 × 2 × 1.37 | thin metal, 1 box | `kit.house.larder` | a tall kitchen cupboard, 1.29 × 2 × 1.37 m | none so deep |

Each in three looks, three levels of detail, the size, the front and the cover of the old one. Lamps: their glass is lit by the `panes` way (docs/CONTENT_PIPELINE.md), steady, and gives no light of its own, as the old ones gave none.

## 3. Not needed

6 kinds stand on no map and in no set piece: `hm_couch_l`, `hm_kitchen_counter`, `hm_door`, `hm_door_double`, `hm_open_shelf`, `hm_window`.

## 4. The 18 pieces

`kit.house.*`, drawn in code (`tools/content/kit/house.mjs`); nothing bought, downloaded or generated. Pieces only: no old id points at them and no map uses them yet. Each has the size and the front of the old one, three looks and three levels of detail. **No middle level has more triangles than the old piece has at any distance.** The near level, up to 20 m, has more in fourteen of them (the desk lamp 398 for 356, the oval table twice, the bookshelf and the plants up to two and a half times as many).

| Ours | In place of | Looks | Shots meet | Triangles near / middle / far | The old piece, at any distance |
|---|---|---|---|---|---:|
| Desk Lamp, `kit.house.desk_lamp` | `hm_desk_lamp` | black, green, white | walked through, as before | 398 / 112 / 40 | 356 |
| Floor Lamp, `kit.house.floor_lamp` | `hm_floor_lamp` | black, brass, red | walked through, as before | 390 / 156 / 40 | 226 |
| Open Shelf, Three Bays, `kit.house.shelf_open_wide` | `hm_shelf_large` | white, oak, black | wood | 280 / 156 / 88 | 220 |
| Open Bookshelf, `kit.house.shelf_open` | `hm_bookshelf` | white, oak, black | wood | 294 / 112 / 54 | 120 |
| Tall Slim Plant, `kit.house.plant_column` | `hm_houseplant_tall` | cactus, snake plant, fig | walked through, as before | 1,144 / 328 / 98 | 412 |
| Narrow Kitchen Counter, `kit.house.counter` | `hm_kitchen_counter_long` | white, green, dark green | concrete | 158 / 88 / 26 | 212 |
| Club Chair, `kit.house.club_chair` | `hm_armchair` | navy, tan leather, olive | wood | 758 / 266 / 74 | 852 |
| Bar Stool, `kit.house.bar_stool` | `hm_stool` | walnut, oak, black | concrete | 584 / 182 / 84 | 500 |
| Round Bin with a Lid, `kit.house.bin_round` | `hm_bin_large` | black, zinc, green | cast iron | 722 / 174 / 45 | 646 |
| Slim Fridge, `kit.house.fridge_slim` | `hm_fridge` | white, steel, mint | cast iron | 200 / 104 / 30 | 404 |
| Round Side Table, `kit.house.table_pedestal` | `hm_side_table` | walnut, oak, white | wood | 766 / 204 / 64 | 592 |
| Split-Leaf Plant, `kit.house.plant_leafy` | `hm_houseplant` | black pot, white pot, clay pot | walked through, as before | 1,070 / 339 / 114 | 398 |
| Sofa with Rolled Arms, `kit.house.sofa_rolled` | `hm_couch_large` | claret, sage, brown leather | concrete | 1,192 / 376 / 78 | 1,460 |
| Chandelier with Glass Shades, `kit.house.chandelier_glass` | `hm_chandelier` | steel, brass, black | walked through, as before | 1,432 / 466 / 162 | 972 |
| Club Sofa, `kit.house.club_sofa` | `hm_couch` | navy, tan leather, olive | concrete | 1,182 / 418 / 74 | 1,012 |
| Oval Table, `kit.house.table_oval` | `hm_table_round` | walnut, oak, white | wood | 1,246 / 314 / 104 | 592 |
| Slim Oven, `kit.house.oven_slim` | `hm_oven` | white, green, dark green | cast iron | 866 / 197 / 26 | 524 |
| Kitchen Larder, `kit.house.larder` | `hm_kitchen_cabinet` | white, green, dark green | thin metal | 110 / 68 / 24 | 68 |

- **Lamps:** the glass of the desk lamp, the floor lamp and the chandelier is lit by the `panes` way, steadily and at every distance, and gives no light of its own. Nothing blinks or fades, so *Reduce flashing* has nothing to calm.
- **Open shelves collide board by board:** boards, sides, the drawer and what lies on them. No box lies over an open bay, so one sees and shoots through them, bots too.
- **Bin, fridge and oven are cast iron to a shot:** they look like metal and stop every round, as the old concrete ones nearly did. The larder stays thin metal, as it was.
- **No lettering, no numbers, no emblems.**

## 5. The same cover, the same steps

`tools/content/compare-pieces.mts --pairs … --table`, by the game's own rules, first look of each (all looks have the same boxes). Lamps, chandelier and plants collide with nobody, like the old ones, so they aren't in the table.

| old piece | ours | boxes | ground it takes | people | bots' ground | sight | shots | worst side | gaps | material | submachine gun | rifle | precision rifle | over a limit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| hm shelf large | `kit.house.shelf_open_wide` | 6 → 17 | 2.4 | −0.01 +0.01 | same | −15.8 +3.1 | −6.3 +25.9 | 46.8 | 0 | wood | 0.29 → 0.42 | 0.03 → 0.08 | 0.01 → 0.06 | worst side, rifle |
| hm bookshelf | `kit.house.shelf_open` | 1 → 14 | 1.9 | −0 +0.01 | same | −28 +0 | −4.5 +32.4 | 33.3 | 0 | wood | 0.17 → 0.36 | 0.02 → 0.09 | 0.02 → 0.09 | worst side, rifle |
| hm kitchen counter long | `kit.house.counter` | 1 → 1 | 1.85 | same | same | same | −0.3 +0 | 0.7 | 0 | concrete | 0.69 → 0.68 | 0.63 → 0.62 | 0.47 → 0.47 | – |
| hm armchair | `kit.house.club_chair` | 1 → 1 | 4.49 | same | same | same | −6.9 +7.3 | 9.8 | 0.01 | wood | 0.99 → 1.03 | 0.65 → 0.55 | 0.62 → 0.53 | gap, rifle |
| hm stool | `kit.house.bar_stool` | 1 → 1 | 1.11 | same | same | same | −45.9 +48.4 | 71.1 | 0 | concrete | 0.04 → 0.04 | 0.03 → 0.02 | 0 → 0 | shots, worst side |
| hm bin large | `kit.house.bin_round` | 1 → 1 | 1.99 | same | same | same | −4.9 +2.8 | 6.1 | 0 | concrete → cast iron | 0.58 → 0.57 | 0.55 → 0.57 | 0.38 → 0.57 | material |
| hm fridge | `kit.house.fridge_slim` | 1 → 1 | 2.17 | same | same | same | −1.4 +0.2 | 10.5 | 0 | concrete → cast iron | 1.65 → 1.68 | 1.52 → 1.68 | 1.24 → 1.68 | material |
| hm side table | `kit.house.table_pedestal` | 3 → 3 | 3.23 | −0.11 +0 | same | −4.1 +0 | −9 +3.2 | 10.6 | 0 | wood | 0.09 → 0.09 | 0 → 0.02 | 0 → 0.02 | ground, rifle |
| hm couch large | `kit.house.sofa_rolled` | 1 → 1 | 6 | same | same | same | −0.6 +5 | 2.3 | 0 | concrete | 2.03 → 2.12 | 1.92 → 2.05 | 1.35 → 1.55 | – |
| hm couch | `kit.house.club_sofa` | 1 → 1 | 6.42 | same | same | same | −4.9 +7.5 | 8.7 | 0.01 | concrete | 1.84 → 1.89 | 1.75 → 1.81 | 1.37 → 1.33 | gap |
| hm table round | `kit.house.table_oval` | 7 → 7 | 6.79 | −0.05 +0 | same | −5.5 +2.4 | −17.1 +2.3 | 23 | 0.01 | wood | 0.39 → 0.38 | 0.1 → 0.11 | 0.1 → 0.11 | shots, gap |
| hm oven | `kit.house.oven_slim` | 1 → 1 | 1.86 | same | same | same | −1 +1.3 | 2.6 | 0 | concrete → cast iron | 0.68 → 0.7 | 0.62 → 0.7 | 0.45 → 0.7 | material |
| hm kitchen cabinet | `kit.house.larder` | 1 → 1 | 4.31 | same | same | same | −0.1 +0.7 | 0.9 | 0 | thin metal | 3.19 → 3.21 | 2.98 → 2.99 | 2.5 → 2.49 | – |

**What needs a word before a swap:**

- **The open bookshelf.** The old one was one solid box to bots, though one saw through it. Ours is open to both. **It changes nothing where the old ones stand today: all 61 stand flat against a wall** (its back at most 3 cm off, measured with the game's own rays on the 15 maps), so nobody sees through one now or later. None stands free beside a goal or a doorway. Only a shelf placed free in future will be seen through.
- **Both shelves stop a few more rounds,** by the books and boxes on them (0.08 to 0.09 m² for a rifle, was 0.02 to 0.03).
- **The club chair and the sofa** hide what the old ones hid (5 to 7 % fewer shots strike them, by the rounder corners). My first ones had arms that fell to the front and lost twice that; they run nearly level now, like the old ones'.
- **The oval table** has slimmer feet and one stretcher in the middle: under the top 17 % fewer shots strike it, a rifle is stopped on the same 0.11 m².
- **The stool** is drawn otherwise (rounder legs, further in): about as many shots strike it, elsewhere.

**What the boxes hold.** `node tools/content/outside-boxes.mjs house`: nothing of the shelves and tables is drawn outside their boxes.

## 6. No sun through the pieces

`docs/coordination/2026-12-27-camp-kit/leaks.mjs`, cm² on average over 24 directions of the sun; in brackets before I closed seams.

| Piece | Average | Worst direction |
|---|---:|---:|
| `kit.house.desk_lamp` | 0 | 2 |
| `kit.house.floor_lamp` | 26 | 28 |
| `kit.house.shelf_open_wide` | 15 | 79 |
| `kit.house.shelf_open` | 8 | 36 |
| `kit.house.plant_column` | 15 | 27 |
| `kit.house.counter` | 1 | 7 |
| `kit.house.club_chair` | 1 | 2 |
| `kit.house.bar_stool` | 25 | 79 |
| `kit.house.bin_round` | 69 (158) | 113 |
| `kit.house.fridge_slim` | 0 | 3 |
| `kit.house.table_pedestal` | 0 | 1 |
| `kit.house.plant_leafy` | 42 | 57 |
| `kit.house.sofa_rolled` | 12 | 37 |
| `kit.house.chandelier_glass` | 396 | 525 |
| `kit.house.club_sofa` | 12 | 31 |
| `kit.house.table_oval` | 11 | 95 |
| `kit.house.oven_slim` | 1 | 6 |
| `kit.house.larder` | 0 | 0 |

The chandelier's are its glass shades, open at the top; it has no hole.

## 7. The pictures

In every picture from the front the old piece stands at the left, from behind at the right. All levels are taken from the same spot, to compare them: they were forced in my picture studio, not in the game. In a match the middle level comes at 20 to 60 m and the far one at 45 to 150 m, by the piece's size on the screen (`propLod.ts`).

- First group (both lamps, both shelves, tall plant, counter): [front](2026-12-28-house-interiors/sheet-one-front.jpg), [back](2026-12-28-house-interiors/sheet-one-back.jpg)
- Second group (club chair, stool, bin, fridge, side table, split-leaf plant): [front](2026-12-28-house-interiors/sheet-two-front.jpg), [back](2026-12-28-house-interiors/sheet-two-back.jpg)
- Third group (both sofas, chandelier, oval table, oven, larder): [front](2026-12-28-house-interiors/sheet-three-front.jpg), [back](2026-12-28-house-interiors/sheet-three-back.jpg)

![First group](2026-12-28-house-interiors/sheet-one-front.jpg)

![Second group](2026-12-28-house-interiors/sheet-two-front.jpg)

![Third group](2026-12-28-house-interiors/sheet-three-front.jpg)

## 8. What was checked

- The kit's tests (sizes, budgets, three levels each lighter than the last, own seeds, glass lit at every level, no two faces of different colour in one plane, no two layers closer than the depth buffer tells apart), the box test, the surface tests, MapMaker's palette, the retired pieces and all content tests: 557 tests in 62 files, all pass; one more, a character test this branch does not touch, skips itself. Typecheck passes too.
- `pnpm content:rebuild` and the content check after it: OK.
- Section 5's table and section 6's leaks on the final shapes.
- **Thin layers seen from afar:** after the sheets were taken, `apart()` (kit/coplanar.mjs) moved the layers of the middle and far level out to 8.5 and 12.5 mm. I looked at all 18 at both levels again: no difference to the eye.
- The palette pictures in MapMaker, all 18 looked at.

**Not tried:** the whole unit suite and the browser flows (GitHub's check, when the lead sends it), a match, a phone, a real graphics card, the lamps at night, the pieces on a map.
