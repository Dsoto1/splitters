# Ten props drawn in the kit, before beside after (31 December 2026)

The owner's order of 13 December 2026 (docs/QUEUE.md): build ten bought models in-house, pictures first. **Nothing on a map is swapped**: no alias
names these pieces. For the "after" pictures on a map the aliases were put into the served page only (`place.mjs`).

| Old model | New piece | File (kB) | Triangles, old / new near, middle, far | Shots lost / gained | Worst side | New openings | Where it stands |
|---|---|---|---|---|---|---|---|
| `cargo_scifi_crate` | `kit.works.cargo_case` | 243 / 240 | 4,462 / 2,566, 858, 76 | 1.4 / 0.6 % | 3.3 % | none | Iron Maw, Runway Nine |
| `mp_control_cabinet` | `kit.works.control_cabinet` | 215 / 168 | 4,657 / 2,145, 888, 36 | 1.3 / 1.3 % | 3.2 % | none | test map |
| `smithy_workbench` | `kit.works.smith_bench` | 291 / 219 | 5,499 / 2,332, 886, 218 | 5.1 / 4.7 % | 12.9 % | none | none |
| `street_fuel_can` | `kit.works.jerrycan` | 212 / 96 | 4,492 / 964, 570, 164 | 5.6 / 2.7 % | 10.2 % | none | none |
| `tiled_well` | `kit.works.tiled_well` | 269 / 266 | 5,500 / 3,120, 724, 392 | 3.1 / 2.6 % | 5.1 % | none | Dustwater |
| `vehicle_armored_truck` | `kit.motor.armoured_truck` | 1,082 / 696 | 15,996 / 9,396, 2,834, 886 | 1.7 / 2.1 % | 5.5 % | 0.13 m² | Iron Compound, Capitol Mall |
| `lcvp_beached` | `kit.motor.landing_craft` | 1,026 / 328 | 15,979 / 4,008, 1,268, 402 | 1.8 / 2.3 % | 6.7 % | 0.03 m² | test map, a set piece |
| `dc_crane` | `kit.motor.crawler_crane` | 1,260 / 463 | 17,978 / 6,168, 1,994, 438 | 2.1 / 4 % | 8 % | 0.13 m² | Qasr Medina |
| `mining_haul_truck` | `kit.motor.haul_truck` | 1,027 / 600 | 13,950 / 7,944, 2,466, 760 | 1.6 / 3.1 % | 4.4 % | 0.39 m² | Iron Maw, test map |
| `vehicle_raider_buggy` | `kit.motor.raider_buggy` | 1,118 / 512 | 15,983 / 6,872, 2,292, 792 | 7.7 / 3.7 % | 13 % | 0.12 m² | none |

Each piece has the old one's collision boxes and material (the jerrycan's box is 0.193 m deep, the old can's was rounded up to 0.2); people's ground is the same but for 0.04 m² or less, bots' ground the same
(`tools/content/compare-pieces.mts`). The tool flags the five vehicles for openings of 12 cm and more that weren't there. The haul truck's
were 1.61 m² at first: from the side one saw through between the cab and the body, and under the body over the back axle. The frame under
the body and a tank behind the cab closed both. What is left, 0.39 m² at most 0.16 m² in one place,
is between the axles and round the rails and lamps at the front corners. For somebody standing or crouching on the deck, the bed or the cab the share of sight lines the truck stops is the old one's
within 0.3 of a percentage point.

The wheels are drawn after the Rugged Off-Road Tire; the model itself has its own picture and 3,757 triangles, which a kit piece (one mesh, colours in
its vertices) can't take, and cut down to fit it falls apart.

Pictures: `small.jpg`, `armoured-truck.jpg`, `landing-craft.jpg`, `crawler-crane.jpg`, `haul-truck.jpg`, `raider-buggy.jpg`. Made with `cells.mjs` (the
lineup page) and `place.mjs` (a match, its own camera moved): `BASE=<a served client> CHROMIUM=<path>`.
