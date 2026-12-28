# Streets and yards: 23 pieces of our own (28 December 2026)

STREETS-AND-YARDS, nos. 2 and 5 of [the plan for the old packs](../../coordination/2026-12-23-old-packs-out-of-building.md): what a street, a
yard and a depot need, and the elevated line, drawn by ourselves (`tools/content/kit/roads.mjs`, `depot.mjs`, `skytrain.mjs`; families in
`content/kitprops/street.json`, `depot.json` and `skytrain.json`), three looks each, three levels of detail each. They are new pieces beside the old ones: **no map changes, no old piece is taken
over yet** (an alias or *Replace all* comes one release after these have shipped). Six Style Packs show them: Military Compound, Neon
Megacity, Coastal Harbor, Snow Outpost, Industrial Factory, Urban & Civilian.

## Looked at

- Every piece at every level, drawn alone, for holes, seams and faces in one plane (`coplanarLayers`: none).
- **Light through closed corners** (`docs/coordination/2026-12-27-camp-kit/leaks.mjs`, cm² on average over all directions): guard frame 5.5, high
  one 34, fuel tank 36, traffic light 68, hanging one 118, name sign 68, storage tank 99, light 143, double light 160, floodlight mast 145, yard lamp 178,
  supply truck 207, flatbed 204, gantry 278, pallet 301, power line 490, water tower 798; the train's cab 39, car 27, tail 45, beam 15, pylon 65, pier 18. The high ones are thin rods that shrink from level to level,
  not gaps in a wall. The storage tank had 1,673 and the tower 1,850 while their hoops were steps in the wall's outline; the wall runs on behind
  separate hoops now. The beam had 349 and the pier 456 until foot, waist and head each ran on into the next.
- **Lamps:** the glass of the seven lamps and the train's windows and headlamps shine at night and dusk, steadily, and lights nothing round it; a test asks for it at every level.
- **In the game:** pictures below.

## Beside the old pieces

By the game's own rules (`tools/content/compare-pieces.mts`), for whoever swaps them later.

| Old piece, places on maps | Ours | Size (m) | Shots that struck the old and pass ours (from the worst side) | A rifle's round stopped on | Bots' ground, less / more (m²) |
|---|---|---|---|---|---|
| nc streetlight, 30 on 3 | `light` | 0.52 × 7 × 2.33 | 59 % (67.2) | 1.96 → 1.09 m² | 0 / 1.12 |
| nc streetlight double, none | `light_double` | 0.52 × 7 × 4.15 | 54.9 % (60.7) | 1.92 → 1.33 m² | 0 / 2.08 |
| nc traffic light, 4 on 1 | `traffic_light` | 0.91 × 4 × 0.70 | 51.6 % (68.4) | 1.53 → 0.93 m² | 0 / 1.88 |
| nc traffic light hanging, none | `traffic_light_hanging` | 1.27 × 5.5 × 3.19 | 0 % (0) | 0 → 1.89 m² | 3.56 / 0 |
| nc street sign, 2 on 1 | `name_sign` | 1.32 × 3.2 × 1.32 | 83 % (90.7) | 0.6 → 0.16 m² | 0.88 / 2.76 |
| nc highway sign, 4 on 1 | `sign_gantry` | 9.19 × 6.5 × 1.22 | 15.7 % (21.1) | 13.42 → 8.59 m² | 0 / 0 |
| nc power pole, 2 on 1 | `power_line` | 9.93 × 9 × 3.67 | 68 % (76.8) | 15.24 → 5.39 m² | 0 / 6.32 |
| barrier, 65 on 18 | `guard_frame` | 1.21 × 1.1 × 1.21 | 0.7 % (1.2) | 0.31 → 0.95 m² | 0 / 2.4 |
| barrier high, 23 on 13 | `guard_frame_high` | 2.42 × 2.2 × 2.42 | 4 % (7) | 2.8 → 3.46 m² | 0 / 0 |
| floodlight, 16 on 5 | `floodlight_mast` | 0.49 × 5.5 × 2.53 | 61.3 % (65.2) | 2.28 → 1.09 m² | 0 / 2.08 |
| yard lamp, 4 on 2 | `yard_lamp` | 0.41 × 4.6 × 1.27 | 63.8 % (72.7) | 1.19 → 0.45 m² | 0 / 2.2 |
| pallet, 5 on 5 | `pallet` | 1 × 0.15 × 1 | 13.9 % (43.3) | 0 → 0.01 m² | 0 / 0 |
| fuel tank, 10 on 6 | `fuel_tank` | 4.49 × 2.2 × 2.73 | 18.5 % (23.9) | 6.13 → 6.32 m² | 1.88 / 3.8 |
| storage tank, 7 on 4 | `storage_tank` | 6.28 × 4 × 6.86 | 10.7 % (17.4) | 21.74 → 20.39 m² | 0.4 / 2.16 |
| steel water tower, 3 on 2 | `water_tower` | 4.38 × 11 × 4.27 | 51.7 % (58.5) | 28.14 → 19.41 m² | 0 / 14.24 |
| supply truck, 5 on 5 | `supply_truck` | 2.48 × 3 × 4.90 | 19.5 % (29.6) | 13.08 → 10.67 m² | 0 / 0.32 |
| flatbed truck, 4 on 4 | `flatbed_truck` | 2.48 × 3 × 4.90 | 28.5 % (51.1) | 8.91 → 7.3 m² | 0 / 0.32 |

| skytrain front, 2 on 1 | `skytrain.cab` | 3 × 4 × 5.25 | 7.6 % (14.5) | 15.79 → 15.35 m² | 0 / 0.72 |
| skytrain car, none | `skytrain.car` | 2.5 × 4 × 5 | 7.5 % (12.5) | 17.41 → 16.58 m² | 0 / 0 |
| skytrain end, none | `skytrain.tail` | 2.5 × 4 × 5 | 6.9 % (12.5) | 16.95 → 16.14 m² | 0 / 0.28 |
| monorail track, 28 on 1 | `skytrain.beam` | 1.6 × 1.04 × 8 | 1.3 % (10.7) | 5.67 → 5.78 m² | 0 / 0 |
| monorail pylon, none | `skytrain.pylon` | 3.2 × 8 × 3.2 | 36.1 % (45.5) | 25.59 → 15.17 m² | 0.96 / 0 |
| elevated pillar, none | `skytrain.pier` | 2.8 × 10 × 2.8 | 9.2 % (12.5) | 24.91 → 23.88 m² | 0 / 0.48 |

What to know before a swap:

- **Lamps, signs, poles:** the old street light's post takes a box 50 cm wide, ours 16 cm, as it is drawn. They are no cover, and
  the hanging traffic light, which one walked and shot through, has a post that stops both.
- **The steel water tower** gives a third less: one sees and shoots between its legs, while much of the old one's foot is closed up to 5.5 m.
- **The guard frames** stop what the old ones did and more; the low one's rail is no longer shot through by a rifle. `guard_frame` breaks as the old
  barrier did (120), the high one doesn't, as before.
- **The lorries** stand on wheels with air between them; the old ones were solid to the ground.
- **The train's cab** is rounder at its nose; its two places stand 8 m up on Serene City. **The pylon** has four posts and crossed rods, so one sees
  and shoots through it; the old one's was closed half way.
- **Materials:** steel is `metal` here. The old tanks and lorries were `thin metal`, the lamps `energy`, signs and barriers `concrete`: today's stopping
  power is kept by a surface type at the swap, not by this page.
- **Collision boxes hold what is drawn.** The first ones didn't: 93 % of the shots that struck the old storage tank flew through ours, 79 % at the
  water tower, 57 % at the fuel tank. `tools/content/test/outsideBoxes.test.mjs` holds it now for every kit piece.

## Not in this step

- A train that runs on the beam (the *Sky Tram* card moves its own blocks), a broken barrier, the old city's buildings and streets.
- Any map: the counts above are for whoever does the swap.
