# House interiors: what is left of the old pack, and what ours is to be

28 December 2026, lane A, St. Jasper's helper session, on `wip/kit-house-20261228` (from the hull branch). For *Kenney and Quaternius out of the game*: the pack `quaternius-house-interior`, the largest old family still on the maps.

**In short:** 43 kinds in the pack, 36 of them still stand, 1,337 times on 26 maps. **For 18 kinds (707 placements) a piece of ours is there already. 18 kinds (630 placements) need one; those I build now,** as `kit.house.*`: pieces only, no alias, no map.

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

## 2. To build

| Old piece | Placed | Where most | Size (w × h × d, m) | Collides as | New | What it is | Why nothing of ours will do |
|---|---|---|---|---|---|---|---|
| Desk Lamp, `hm_desk_lamp` | 94 on 16 | Capitol Mall 20, Glasswork Office 14, Norman Shores 14, Undergate Transit 9 and 12 more | 0.2 × 0.45 × 0.36 | walked through | `kit.house.desk_lamp` | an arm lamp with a bell shade; glass by the `panes` way, steady | none of ours |
| Floor Lamp, `hm_floor_lamp` | 78 on 12 | Riot Junction 18, Maple Court 14, Capitol Mall 12, Flatpack Depot 9 and 8 more | 0.28 × 1.6 × 0.29 | walked through | `kit.house.floor_lamp` | a slim stand with a shade; the same light | none |
| Large Shelf, `hm_shelf_large` | 68 on 12 | Riot Junction 14, Apex Ring 10, Norman Shores 9, Maple Court 8 and 8 more | 1.52 × 2 × 0.34 | wood, 6 boxes | `kit.house.shelf_open_wide` | an open shelf in three bays, one sees through it | `kit.bookcase.wide`: closed, 0.5 m wider, twice as deep |
| Bookshelf, `hm_bookshelf` | 61 on 15 | Glasswork Office 10, Capitol Mall 8, Flatpack Depot 7, Hollowmere Manor 7 and 11 more | 1.04 × 2 × 0.34 | wood, 1 box | `kit.house.shelf_open` | seven boards between two sides, open at the back as well | `kit.bookcase.tall`: 0.23 m deeper, one would no longer see through |
| Tall Houseplant, `hm_houseplant_tall` | 61 on 18 | Glasswork Office 9, Maple Court 7, Capitol Mall 5, Iron Tide 5 and 14 more (in set pieces: dorm corner bay 1, dorm entry bay 2, hall centre 2) | 0.57 × 1.4 × 0.56 | walked through | `kit.house.plant_column` | the old one is a cactus: a column cactus, a snake plant and a rubber tree in the same slim pot | `kit.plant.potted`: twice as wide |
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
