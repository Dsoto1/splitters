# The station's machines and stores: 17 pieces of our own (28 December 2026)

STATION, no. 3 of [the plan for the old packs](../../coordination/2026-12-23-old-packs-out-of-building.md), its machines and stores: what a
control room, a lab, a server room and a hold need, drawn by ourselves (`tools/content/kit/station.mjs`; the family is
`content/kitprops/station.json`), in five paints, three levels of detail each. They are new pieces beside the old ones: **no map changes, no
old piece is taken over yet** (an alias or *Replace all* comes one release after these have shipped, and see "Before a swap"). The Orbital
Station Style Pack shows them. The hull they stand in comes from the hull family (`content/kitprops/hull.json`, Helper 1).

![All seventeen, near](pieces.jpg)

![Six of them at their three levels, near, middle and far](levels.jpg)

## Looked at

- Every piece at every level, drawn alone, for holes, seams and faces in one plane (`coplanarLayers`: none).
- **Screens** shine at night, dusk and in space (`panes`, `packages/client/src/content/lampPanes.ts`), steadily, and light nothing round them; a test
  asks for it at every level. The chair and the ore skip have none.
- **Light through closed corners** (`docs/coordination/2026-12-27-camp-kit/leaks.mjs`, cm² on average over all directions / from the worst): terminal 0.9 / 7,
  desk terminal 0.2 / 4, corner console 24 / 77, console 0.7 / 6, wide console 3.6 / 27, computer bank 13 / 90, wall display 6.6 / 51, globe table
  3.5 / 13, map table 0.9 / 3, power unit 57 / 227, chair 1.5 / 13, supply chest 0.1 / 0.5, cargo crate 33 / 77, canister 0.1 / 0.5, tall canister
  8 / 25, barrel 2 / 22, ore skip 7 / 26.
- **Boxes hold what is drawn:** at most 4 % of any piece stands outside its collision boxes (`tools/content/test/outsideBoxes.test.mjs`).
- **Not yet:** pictures in the game, near and far, by day and in space.

## Beside the old pieces

By the game's own rules (`tools/content/compare-pieces.mts`), for whoever swaps them later.

| Old piece, places on maps | Ours | Size (m) | Shots that struck the old and pass ours (from the worst side) | A rifle's round stopped on | Bots' ground, less / more (m²) | Material | Triangles, near |
|---|---|---|---|---|---|---|---|
| sf computer, 74 on 14 | `terminal` | 0.74 × 1.59 × 0.56 | 1 % (13) | 0.64 → 0.59 m² | 0 / 0 | concrete → thin metal | 519 → 200 |
| os terminal, 13 on 8 | `desk_terminal` | 1.26 × 0.9 × 0.54 | 2.2 % (5.4) | 0.81 → 0.7 m² | 0 / 0 | concrete → thin metal | 88 → 200 |
| os console corner, 11 on 6 | `corner_console` | 2 × 1 × 2 | 1 % (4.5) | 2.01 → 1.89 m² | 0.24 / 0 | concrete → thin metal | 126 → 398 |
| computer, 14 on 10 | `console` | 0.73 × 1.2 × 0.8 | 8.6 % (12.8) | 0.63 → 0.6 m² | 0 / 0 | concrete → thin metal | 140 → 196 |
| computer wide, 18 on 11 | `wide_console` | 2.09 × 1.3 × 1.4 | 6.1 % (19) | 1.47 → 1.39 m² | 0 / 0 | concrete → thin metal | 174 → 520 |
| computer bank, 47 on 23 | `computer_bank` | 3 × 2 × 2.32 | 1.3 % (5.3) | 5.22 → 5.37 m² | 0.68 / 0 | concrete → thin metal | 176 → 1070 |
| display wall, 15 on 2 | `wall_display` | 2.6 × 2 × 1.67 | 12.6 % (38) | 4.05 → 3.35 m² | 0 / 0.6 | concrete → thin metal | 96 → 398 |
| holo table, 15 on 12 | `globe_table` | 1.62 × 1.3 × 1.62 | 11.8 % (21.6) | 0.35 → 0.79 m² | 2.12 / 0 | wood → thin metal | 140 → 826 |
| display table, 8 on 3 | `map_table` | 2.07 × 1 × 1.36 | 9.4 % (21.6) | 0.45 → 1.23 m² | 0.12 / 0.28 | wood → thin metal | 240 → 348 |
| os power unit, 8 on 5 | `power_unit` | 1.93 × 1.1 × 1.44 | 8 % (12.5) | 1.58 → 1.73 m² | 0.6 / 0.24 | concrete → metal | 406 → 648 |
| space chair, 24 on 7 | `chair` | 0.79 × 1.1 × 0.55 | 31.1 % (36.8) | 0 → 0.14 m² | 0 / 0 | wood → thin metal | 142 → 202 |
| sf chest, 40 on 8 | `supply_chest` | 1.5 × 0.73 × 0.75 | 1 % (3) | 0.95 → 0.99 m² | 0 / 0 | concrete → metal | 324 → 178 |
| sf crate large, 16 on 6 | `cargo_crate` | 1.12 × 1.12 × 1.12 | 0 % (0) | 0.11 → 1.5 m² | 0 / 0 | thin wood → metal | 972 → 204 |
| container, 19 on 12 | `canister` | 1.05 × 1.1 × 1.05 | 2.3 % (5.8) | 0.93 → 1.07 m² | 0 / 0 | thin metal → metal | 88 → 340 |
| container tall, 18 on 9 | `tall_canister` | 1.47 × 2.2 × 1.47 | 3.5 % (4.8) | 2.54 → 2.89 m² | 0 / 0.44 | thin metal → metal | 116 → 518 |
| sf barrel, 25 on 7 | `barrel` | 0.51 × 1.1 × 0.53 | 2.4 % (3.8) | 0.43 → 0.5 m² | 0 / 0 | thin metal → metal | 502 → 370 |
| skip, 25 on 15 | `ore_skip` | 1.2 × 1.2 × 2.06 | 2.6 % (7.3) | 1.85 → 1.99 m² | 0 / 0 | concrete → metal | 138 → 310 |

## Before a swap

- **The chair** leaves a third of the shots through that the old one caught: it stands on one post, and the old one's two boxes closed all under
  its seat. A rifle went through the old one everywhere; ours stops it at the post and the seat's pan.
- **The wall display** leans, and there is air behind it: from the side 38 % of what struck the old one's block passes. Its 15 places are on two maps.
- **The globe table** takes 2.1 m² of the bots' ground: its foot is as wide as the old one's top.
- **The cargo crate** is steel. The old one was thin wood that a rifle went through; as cover it is another thing now. For a crate that stays soft,
  a wooden one of ours (`kit.crate.*`) is the nearer swap.
- **Wants a desk computer, not our console:** nine of the old `computer`'s 14 places are on a desk (Glasswork Office 4, Ironhold Prison 2, Runway Nine 1, the
  set piece Server Vault 1; in Pump Tower it stands inside one). Our console has a column and a foot of its own. Those nine keep the old piece until there is a
  desk computer of ours; the other five (Apex Ring, Diamond Park, Fernwood Moon, Silo Complex, the set piece Reactor Room) stand on the floor and can take the console.
- **Materials:** the old machines were `concrete`, which stops more than the `thin metal` they are drawn as. Today's stopping power is kept by a
  surface type at the swap, not by this page.
- **Triangles in the middle distance:** corner console 142 (the old one 126), wall display 98 (96), globe table 246 (140), chair 168 (142), canister 234
  (88), tall canister 291 (116). An alias needs no more than the old piece had, so these six want a lighter second level first.

## Not in this step

- Corridor frames, hull walls, columns, trusses, floors, dishes: the hull family.
- Dress recipes for the lab and the server room (Helper 3's file), any map.
