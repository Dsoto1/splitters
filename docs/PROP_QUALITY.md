# Prop quality: texel density and the Meshy-derived props

An audit of every Meshy-derived prop (the 68 in content/props.lock.json from Meshy packs) and the gun-side models a
player walks up to (content/guns.json pickups and vehicles), made on 2026-12-13 after the owner noticed that props
seen up close look much worse than their Meshy originals (the resupply crate first, then "the shipping container
props too, amongst others (many older ones)"). Nothing here is rebuilt yet except the resupply cache (CONTENT_PIPELINE.md,
"Close-up props"); the owner decides the rest from the lists below.

## What goes wrong

The default prop budget (6,000 triangles, 512 px colour map) was set for small props; most Meshy props were built on
it or on the hero tier's 1024 px, whatever their size. The visible problem is **texel density**, not only the tier:
the shipping containers are already hero tier but carry 1024 px over 6-8 m (127-205 px of map per metre of their
longest side), so up close their corrugation is a blur. A rebake's charts share the map over the whole surface, so
the density on any one face is lower still (a 1.2 m crate at 512 px gets about 230 px/m on a face: the old cache's
smeared lettering).

How much a player sees: at the game's field of view (1.35 rad vertical) a 1080p screen shows about 675 px per metre at
1 m, 340 at 2 m, 135 at 5 m and 45 at 15 m. The first-person guns' everyone-copies reach about 600-1,100 px/m (512-1,024
px over 0.5-1 m), their held High copies about 2,300; the walk-over pickups about 1,000 (512 px over 0.5 m; a 1024 px try showed
almost no difference for 5 MB, so they stay); the cache 1,660.

## Proposed rule

Colour map px = `longest side × density`, rounded up to a power of two, 512 to 2,048 (normal map half of it):

| Longest side | Density (px per metre of longest side) | Tier | Examples |
|---|---|---|---|
| up to 2.5 m (stood at, touched: crates, barrels, cabinets) | 1,024 | hero, `lod` from 12-15 m | the cache 2,048 px; a barrel 1,024 (the 0.5 m pickups are the exception: 512 px, owner 2026-12-13) |
| 2.5-8 m (walked past, cover: cars, stalls, statues, trucks) | 256 | hero | a 4.7 m car 2,048 |
| over 8 m (landmarks) | 2,048 px cap | hero | a sharper map can't reach: in-house pieces with tiling materials, or a level of detail the player never stands at |

A more modest target (512 px/m up to 2.5 m) costs a quarter of the bytes and fixes the worst blur, but not lettering.
Triangles follow the hero tier (20,000, a lower level required above 8,000).

**Download cost of the rule** (colour and normal maps scaled, geometry unchanged; estimated from today's JPEG sizes):
bringing every kept or remeshed prop to it adds about **16.1 MB** (at 512 px/m: 4.0 MB). Raising all 68 instead of
replacing the simple ones in-house would add 33.6 MB; the in-house candidates alone account for 13.5 MB of that, and an
in-house piece (tiling materials, a kit's shared atlas) costs a few KB of data instead.

## The worst 15 up close

Before pictures, from 1.2-1.5 m in front of each one at standing eye height (the historic building from 5 m, the airliner from its wing tip), in the game's renderer on the Training
Range (`?offline=training_range`; shipping containers left out: `wip/kit-containers`). Remesh targets are for the
owner to remesh in Meshy the same way as the cache (Meshy's remesh, triangle count below, textured GLB to the Drive):

1. **`airliner_shell`** (keep): seen from outside at range; a 2048 px map can only reach ~30 px/m on a 68 m hull. If it must hold up close, the hull wants in-house panels with a tiling skin, not a bigger map. ![airliner_shell](pictures/prop-quality-airliner_shell.jpg)
2. **`mining_excavator_deck`** (keep): cel-shaded and flat-coloured, so low density reads as a style; 2048 px would double it for +0.8 MB. ![mining_excavator_deck](pictures/prop-quality-mining_excavator_deck.jpg)
3. **`mining_excavator`** (keep (or remesh 20k + 2048 px)): a 30 m landmark; its tracks and deck are what players touch. ![mining_excavator](pictures/prop-quality-mining_excavator.jpg)
4. **`street_historic_building`** (in-house): a Build-tool building with doors, windows and dressing (the kit already makes these). ![street_historic_building](pictures/prop-quality-street_historic_building.jpg)
5. **`mining_haul_truck`** (remesh 20k, 2048 px): a 12 m truck players take cover behind. ![mining_haul_truck](pictures/prop-quality-mining_haul_truck.jpg)
6. **`mp_dino_statue`** (remesh 15k, 2048 px): organic; 512 px over 5.8 m today. ![mp_dino_statue](pictures/prop-quality-mp_dino_statue.jpg)
7. **`lcvp_beached`** (remesh 20k, 2048 px): already 16k; the map is the limit (96 px/m). ![lcvp_beached](pictures/prop-quality-lcvp_beached.jpg)
8. **`dc_crane`** (remesh 20k, 2048 px): tracks and cab seen close; the boom from afar. ![dc_crane](pictures/prop-quality-dc_crane.jpg)
9. **`hover_carrier`** (vehicle: 2048 px): the Dropship (gun-side vehicle, 1024 px over 9.6 m): a vehicle-tier rebuild at 2048 px, 10k triangles kept. ![hover_carrier](pictures/prop-quality-hover_carrier.jpg)
10. **`mp_burnt_car`** (remesh 15k, 2048 px): a cover piece players crouch at; 512 px over 4.7 m. ![mp_burnt_car](pictures/prop-quality-mp_burnt_car.jpg)
11. **`cargo_gantry_crane`** (in-house): beams and trusses: a steel kit makes it sharper and lighter. ![cargo_gantry_crane](pictures/prop-quality-cargo_gantry_crane.jpg)
12. **`vehicle_armored_truck`** (remesh 20k, 2048 px): 16k today; the map is the limit. ![vehicle_armored_truck](pictures/prop-quality-vehicle_armored_truck.jpg)
13. **`cargo_wooden_crate_low`** (in-house): a plank box with a tiling wood material. ![cargo_wooden_crate_low](pictures/prop-quality-cargo_wooden_crate_low.jpg)
14. **`plastic_road_barrier`** (in-house): one moulded profile, plastic material. ![plastic_road_barrier](pictures/prop-quality-plastic_road_barrier.jpg)
15. **`tank_wwii`** (vehicle: 2048 px): the tank (1536 px over 7.3 m); a 2048 px rebuild costs ~+0.4 MB. ![tank_wwii](pictures/prop-quality-tank_wwii.jpg)

## Verdicts

Kinds: **in-house rebuild** (simple geometric shapes our own kits make sharper and lighter: crisp edges, tiling
materials, no baked blur; not built in this branch, see the item below), **in-house: in progress** (the containers,
`wip/kit-containers`), **Meshy remesh** (organic or detailed; the owner remeshes at the triangle count given, and we
rebuild at the rule's map size), **keep** (already fine, or seen from afar), **retire** (the procedural environment,
docs/PROCEDURAL_ENVIRONMENT.md, makes it: its species named; retiring needs MapMaker's natureSwap alias or Replace all
on the maps that place it). Maps (placements): how many files in maps/ place it, and how many times.

| Prop | Size (m) | Triangles | Colour px | px/m | Bytes (MB) | Target px | At target (MB) | Maps (placements) | Verdict | Note |
|---|---|---|---|---|---|---|---|---|---|---|
| `mn_birch` | 4.56 × 9.90 × 3.67 | 4482 | 128 | 13 | 0.34 | - | - | 2 (59) | retire | env.broadleaf.birch (Silver Birch) |
| `mn_oak` | 8.92 × 6.93 × 9.54 | 4966 | 128 | 13 | 0.36 | - | - | 2 (89) | retire | env.broadleaf.oak (Oak) |
| `mn_fir` | 4.16 × 8.67 × 3.69 | 3992 | 128 | 15 | 0.31 | - | - | 1 (45) | retire | env.conifer.spruce |
| `airliner_shell` | 59.89 × 21.65 × 68.44 | 19698 | 2048 | 30 | 1.38 | 2048 | - | 2 (2) | keep | seen from outside at range; the cabin is the in-house kit |
| `mining_excavator_deck` | 30.43 × 16.00 × 10.43 | 8999 | 1024 | 34 | 0.73 | 2048 | 1.55 | 1 (1) | keep | cel-shaded, its own charts (surface: texture) |
| `mining_excavator` | 29.29 × 16.00 × 13.79 | 13824 | 1024 | 35 | 1.04 | 2048 | 2.02 | 1 (1) | keep | a 30 m landmark seen from afar |
| `mn_banana` | 2.50 × 3.16 × 2.57 | 1992 | 128 | 41 | 0.16 | - | - | 1 (2) | retire | env.shrub.elephant_ear (closest; no banana species: owner to confirm, or keep) |
| `street_historic_building` | 16.45 × 12.00 × 17.95 | 13893 | 1024 | 57 | 1.09 | 2048 | 2.26 | 1 (7) | in-house rebuild | a Build-tool building with dressing |
| `mining_haul_truck` | 11.89 × 7.40 × 6.89 | 13950 | 1024 | 86 | 1.03 | 2048 | 1.98 | 2 (4) | Meshy remesh | 20k triangles |
| `mp_dino_statue` | 1.47 × 2.60 × 5.79 | 4980 | 512 | 88 | 0.23 | 2048 | 0.66 | 0 (0) | Meshy remesh | 15k triangles |
| `lcvp_beached` | 3.28 × 2.20 × 10.71 | 15979 | 1024 | 96 | 1.03 | 2048 | 1.81 | 1 (1) | Meshy remesh | 20k triangles |
| `dc_crane` | 3.41 × 10.00 × 8.57 | 17978 | 1024 | 102 | 1.26 | 2048 | 2.16 | 1 (1) | Meshy remesh | 20k triangles |
| `mp_burnt_car` | 1.97 × 1.30 × 4.66 | 5774 | 512 | 110 | 0.34 | 2048 | 1.14 | 3 (4) | Meshy remesh | 15k triangles |
| `cargo_gantry_crane` | 3.30 × 6.00 × 9.04 | 11934 | 1024 | 113 | 0.85 | 2048 | 1.70 | 1 (2) | in-house rebuild | beams and trusses (steel kit) |
| `vehicle_armored_truck` | 3.65 × 4.00 × 8.71 | 15996 | 1024 | 118 | 1.08 | 2048 | 2.04 | 2 (3) | Meshy remesh | 20k triangles |
| `cargo_container_red` | 8.08 × 2.60 × 3.85 | 6977 | 1024 | 127 | 0.58 | 1024 | - | 1 (4) | in-house: in progress |  |
| `cargo_container_old_rusty` | 5.92 × 2.60 × 3.43 | 7000 | 1024 | 173 | 0.58 | 2048 | 1.38 | 2 (4) | in-house: in progress |  |
| `cargo_container` | 5.79 × 2.60 × 2.35 | 6994 | 1024 | 177 | 0.59 | 2048 | 1.44 | 3 (7) | in-house: in progress |  |
| `cargo_container_rusty_red` | 5.66 × 2.60 × 2.33 | 6912 | 1024 | 181 | 0.65 | 2048 | 1.58 | 3 (6) | in-house: in progress |  |
| `cargo_wooden_crate_low` | 2.55 × 0.60 × 1.20 | 4500 | 512 | 201 | 0.22 | 1024 | 0.41 | 1 (2) | in-house rebuild | plank box |
| `plastic_road_barrier` | 2.55 × 1.00 × 0.45 | 3000 | 512 | 201 | 0.17 | 1024 | 0.35 | 2 (4) | in-house rebuild | water-filled barrier: one moulded profile, plastic material |
| `cargo_container_rusty_blue` | 4.99 × 2.60 × 2.23 | 6999 | 1024 | 205 | 0.65 | 2048 | 1.59 | 4 (7) | in-house: in progress |  |
| `tiled_well` | 2.12 × 2.30 × 1.79 | 5500 | 512 | 223 | 0.27 | 2048 | 1.30 | 1 (1) | Meshy remesh | 10k triangles |
| `vehicle_raider_buggy` | 4.44 × 2.00 × 2.88 | 15983 | 1024 | 230 | 1.12 | 2048 | 2.14 | 0 (0) | Meshy remesh | 15k triangles |
| `eagle_fountain` | 4.24 × 2.60 × 3.89 | 18000 | 1024 | 242 | 1.11 | 2048 | 1.89 | 0 (0) | keep | 2048 px if it stands in a walk-up spot |
| `cargo_crate_stack` | 2.09 × 1.60 × 0.87 | 4498 | 512 | 245 | 0.25 | 2048 | 1.40 | 6 (14) | in-house rebuild | stacked plank boxes |
| `jt_statue_large` | 1.66 × 4.00 × 1.18 | 16000 | 1024 | 256 | 1.03 | 1024 | - | 2 (4) | keep |  |
| `jersey_barrier_hazard` | 1.94 × 0.90 × 0.81 | 3000 | 512 | 264 | 0.14 | 2048 | 0.77 | 3 (8) | in-house rebuild | concrete barrier profile, hazard-stripe material |
| `street_dumpster` | 1.86 × 1.30 × 1.02 | 4496 | 512 | 276 | 0.22 | 2048 | 1.19 | 2 (4) | in-house rebuild | box bin, lid, wheels |
| `cargo_scifi_crate` | 1.76 × 1.20 × 1.28 | 4462 | 512 | 291 | 0.24 | 2048 | 1.42 | 2 (2) | Meshy remesh | 8k triangles |
| `dc_market_stall` | 3.50 × 2.80 × 2.33 | 12000 | 1024 | 292 | 0.62 | 1024 | - | 2 (3) | keep |  |
| `smithy_workbench` | 1.76 × 1.30 × 1.12 | 5499 | 512 | 292 | 0.29 | 2048 | 1.32 | 0 (0) | Meshy remesh | 8k triangles |
| `temple_spear_statue` | 2.26 × 3.50 × 2.20 | 16000 | 1024 | 293 | 1.00 | 1024 | - | 2 (5) | keep |  |
| `town_fountain` | 3.30 × 2.00 × 3.31 | 18000 | 1024 | 310 | 0.98 | 1024 | - | 2 (2) | keep |  |
| `temple_ruin_stair` | 2.06 × 2.00 × 3.16 | 8991 | 1024 | 324 | 0.72 | 1024 | - | 0 (0) | keep |  |
| `temple_fire_statue` | 1.99 × 3.00 × 2.15 | 8999 | 1024 | 341 | 0.64 | 1024 | - | 1 (8) | keep |  |
| `temple_monk_statue` | 1.89 × 3.00 × 2.08 | 16000 | 1024 | 341 | 1.00 | 1024 | - | 2 (6) | keep |  |
| `mv_market_stall` | 2.89 × 2.90 × 2.58 | 13846 | 1024 | 353 | 0.95 | 1024 | - | 2 (2) | keep |  |
| `mp_control_cabinet` | 1.11 × 1.40 × 0.77 | 4657 | 512 | 366 | 0.21 | 2048 | 0.81 | 1 (1) | Meshy remesh | 8k triangles |
| `cargo_army_crate` | 1.38 × 1.00 × 1.25 | 4500 | 512 | 371 | 0.19 | 2048 | 0.97 | 3 (12) | in-house rebuild | painted box, latches |
| `rustic_market_stall` | 2.74 × 2.70 × 1.69 | 11999 | 1024 | 374 | 0.74 | 1024 | - | 2 (2) | keep |  |
| `hazard_block_barrier` | 1.32 × 1.00 × 0.70 | 3000 | 512 | 387 | 0.15 | 2048 | 0.94 | 2 (3) | in-house rebuild | block + stripe material |
| `lion_head_fountain` | 2.54 × 2.00 × 2.57 | 16000 | 1024 | 399 | 0.99 | 1024 | - | 0 (0) | keep |  |
| `street_trash_pile_low` | 1.21 × 0.50 × 1.25 | 4483 | 512 | 410 | 0.30 | 2048 | 1.45 | 0 (0) | Meshy remesh | 8k triangles |
| `cargo_wooden_crate_cube` | 1.21 × 1.20 × 1.21 | 4500 | 512 | 422 | 0.21 | 2048 | 1.26 | 0 (0) | in-house rebuild | plank box |
| `cargo_wooden_crate` | 1.20 × 1.00 × 1.20 | 4500 | 512 | 426 | 0.22 | 2048 | 1.32 | 4 (24) | in-house rebuild | plank box, tiling wood |
| `cargo_ibc_tank` | 1.06 × 1.20 × 1.06 | 5777 | 512 | 427 | 0.36 | 2048 | 1.81 | 4 (12) | in-house rebuild | cage frame + tank |
| `street_panel` | 1.15 × 0.90 × 0.10 | 4498 | 512 | 446 | 0.20 | 2048 | 0.99 | 1 (1) | in-house rebuild | board + bracket |
| `street_trash_pile` | 1.11 × 1.00 × 1.12 | 4001 | 512 | 458 | 0.28 | 2048 | 1.41 | 1 (2) | Meshy remesh | 8k triangles |
| `dc_well` | 1.86 × 2.20 × 1.63 | 11886 | 1024 | 465 | 0.81 | 2048 | 1.60 | 2 (2) | keep |  |
| `mv_well` | 1.86 × 2.20 × 1.63 | 11886 | 1024 | 465 | 0.81 | 2048 | 1.60 | 2 (2) | keep |  |
| `street_city_trash` | 0.71 × 1.10 × 0.77 | 4485 | 512 | 465 | 0.25 | 2048 | 1.30 | 0 (0) | in-house rebuild | wheelie bin |
| `ww2_ammo_crate` | 1.03 × 0.90 × 0.63 | 5204 | 512 | 495 | 0.24 | 1024 | 0.46 | 3 (6) | in-house rebuild | box, rope handles, stencil decal |
| `street_trash_can` | 0.70 × 1.00 × 0.64 | 4498 | 512 | 512 | 0.19 | 1024 | 0.32 | 0 (0) | in-house rebuild | cylinder bin |
| `rock_pile` | 1.92 × 1.30 × 1.79 | 5220 | 1024 | 534 | 0.28 | 2048 | 0.67 | 0 (0) | retire | env.rock.boulder_angular (already in natureSwap) |
| `street_barrel` | 0.66 × 0.90 × 0.65 | 4500 | 512 | 569 | 0.15 | 1024 | 0.28 | 1 (3) | in-house rebuild | lathe profile, stave wood |
| `street_blue_barrel` | 0.75 × 0.90 × 0.75 | 4500 | 512 | 569 | 0.15 | 1024 | 0.27 | 1 (2) | in-house rebuild | kit drum, plastic |
| `street_post_barrel` | 0.63 × 0.90 × 0.64 | 4468 | 512 | 569 | 0.23 | 1024 | 0.45 | 3 (9) | in-house rebuild | kit drum, hazard paint |
| `street_rusty_barrel` | 0.57 × 0.90 × 0.57 | 4500 | 512 | 569 | 0.13 | 1024 | 0.26 | 2 (8) | in-house rebuild | kit drum, rust |
| `street_rusty_barrel_2` | 0.55 × 0.90 × 0.56 | 4498 | 512 | 569 | 0.19 | 1024 | 0.34 | 0 (0) | in-house rebuild | kit drum, dented |
| `street_rusty_barrel_3` | 0.60 × 0.90 × 0.60 | 4500 | 512 | 569 | 0.18 | 1024 | 0.32 | 0 (0) | in-house rebuild | kit drum, rust |
| `street_trash_can_classic` | 0.58 × 0.90 × 0.57 | 4500 | 512 | 569 | 0.19 | 1024 | 0.35 | 1 (1) | in-house rebuild | cylinder bin, lid |
| `street_fuel_can` | 0.38 × 0.45 × 0.19 | 4492 | 512 | 1138 | 0.21 | 512 | - | 0 (0) | Meshy remesh | 4k triangles |
| `weapons_cache` | 1.23 × 0.95 × 1.00 | 14984 | 2048 | 1664 | 1.60 | 2048 | - | 1 (1) | done here | this branch: rebaked at 2048 px, hero |
| `mn_eelgrass` | 0.64 × 0.78 × 0.66 | 751 | - | - | 0.06 | - | - | 1 (1) | retire | env.water.eelgrass |
| `mn_fern` | 0.60 × 0.97 × 0.58 | 1440 | - | - | 0.10 | - | - | 2 (25) | retire | env.fern.bracken |
| `mn_rock_spires` | 13.73 × 7.96 × 4.85 | 2992 | - | - | 0.22 | - | - | 0 (0) | retire | env.rock.sandstone_spires (already in natureSwap) |
| `mn_shrub` | 1.47 × 1.09 × 1.44 | 1180 | - | - | 0.09 | - | - | 1 (20) | retire | env.shrub.broadleaf |

Counts: 23 in-house rebuild, 5 in-house in progress, 14 Meshy remesh, 16 keep, 9 retire, 1 done (the cache).

**In-house replacements (their own item, not this branch):** barrels and bins (9: a lathe-profile kit drum and bin
family with plastic, rust, hazard and stave materials; about 2 days), crates and boxes (8: the plank, painted and
ammo crates, crate stack, IBC tank, dumpster; a crate family with latches and stencil decals; about 2-3 days),
barriers (3: jersey, water-filled, block; one profile each; about 1 day), the hanging sign (hours), the gantry crane
(a steel beam and truss kit; about 2 days) and the historic building (a Build-tool building with dressing; about a
day once the Dress work lands).

**Terrain and nature (retire):** the procedural environment covers trees, shrubs, ferns, grasses, water plants and
rocks. `mn_rock_spires` and `rock_pile` already have natureSwap aliases and no map places them. The trees and plants
have no alias yet: `mn_birch` (Silver Birch; backwoods, capitol_mall: 59), `mn_oak` (Oak; backwoods, capitol_mall: 89),
`mn_fir` (Spruce; backwoods: 45), `mn_fern` (Bracken; backwoods, verdant_ziggurat: 25), `mn_shrub` (Broadleaf Shrub;
backwoods: 20), `mn_eelgrass` (Eelgrass; test_coverage: 1), `mn_banana` (no banana species: Elephant Ear is the
nearest, or keep; verdant_ziggurat: 2). Each needs a natureSwap entry (size picked by eye on a side-by-side sheet, as
for the Kenney trees) and Replace all on those maps, then the prop retired. `mp_dino_statue` is a statue, not terrain
(remesh).

## Gun-side models (pickups, vehicles)

| Model | Size (m) | Triangles | Colour px | px/m | Bytes (MB) |
|---|---|---|---|---|---|
| `pickups/ammo_cache_plain.glb` | 0.28 × 0.26 × 0.50 | 7480 | - | - | 0.33 |
| `pickups/medkit_plain.glb` | 0.33 × 0.23 × 0.17 | 7418 | - | - | 0.33 |
| `vehicles/hover_carrier.glb` | 4.74 × 2.38 × 9.60 | 10009 | 1024 | 107 | 0.83 |
| `vehicles/tank_wwii.glb` | 2.93 × 3.62 × 7.29 | 18857 | 1536 | 211 | 1.51 |
| `vehicles/sky_cruiser.glb` | 5.99 × 3.10 × 8.60 | 19998 | 2048 | 238 | 1.83 |
| `vehicles/ironbound_hauler.glb` | 5.52 × 2.41 × 6.80 | 19960 | 2048 | 301 | 2.34 |
| `vehicles/tnr_hover_bike.glb` | 2.12 × 1.22 × 3.00 | 13968 | 1024 | 341 | 1.49 |
| `vehicles/troop_truck.glb` | 2.79 × 2.19 × 5.60 | 14248 | 2048 | 366 | 1.78 |
| `vehicles/dust_runner.glb` | 2.44 × 2.20 × 5.30 | 15766 | 2048 | 386 | 1.94 |
| `vehicles/offroad_buggy.glb` | 1.80 × 1.49 × 4.40 | 39900 | 2048 | 465 | 3.77 |
| `vehicles/sixer_buggy.glb` | 2.47 × 1.72 × 4.40 | 13871 | 2048 | 465 | 1.87 |
| `vehicles/recon_jeep.glb` | 2.61 × 2.11 × 4.35 | 13971 | 2048 | 471 | 1.79 |
| `vehicles/cyber_fang.glb` | 2.24 × 1.88 × 4.00 | 15995 | 2048 | 512 | 1.85 |
| `vehicles/snowmobile.glb` | 1.31 × 1.15 × 3.00 | 20000 | 2048 | 683 | 1.42 |
| `pickups/ammo_cache.glb` | 0.28 × 0.26 × 0.50 | 7470 | 512 | 1024 | 0.40 |
| `pickups/ammo_cells_box.glb` | 0.37 × 0.35 × 0.50 | 7682 | 512 | 1024 | 0.36 |
| `pickups/ammo_chem_box.glb` | 0.37 × 0.35 × 0.50 | 7682 | 512 | 1024 | 0.36 |
| `pickups/ammo_explosive_box.glb` | 0.37 × 0.35 × 0.50 | 7484 | 512 | 1024 | 0.36 |
| `pickups/ammo_fuel_box.glb` | 0.37 × 0.35 × 0.50 | 7584 | 512 | 1024 | 0.36 |
| `pickups/ammo_light_box.glb` | 0.24 × 0.32 × 0.50 | 3164 | 512 | 1024 | 0.16 |
| `pickups/ammo_rifle_box.glb` | 0.37 × 0.34 × 0.50 | 7606 | 512 | 1024 | 0.36 |
| `pickups/ammo_shells_box.glb` | 0.24 × 0.32 × 0.50 | 3000 | 512 | 1024 | 0.15 |
| `pickups/ammo_sniper_box.glb` | 0.24 × 0.32 × 0.50 | 3058 | 512 | 1024 | 0.16 |
| `pickups/health_large.glb` | 0.32 × 0.24 × 0.50 | 2423 | 512 | 1024 | 0.15 |
| `vehicles/offroad_tire.glb` | 0.83 × 0.83 × 0.32 | 3757 | 1024 | 1234 | 0.55 |
| `guns/medkit.glb` | 0.33 × 0.23 × 0.17 | 7400 | 1024 | 3075 | 0.58 |
The pickups keep their 512 px maps (CONTENT_PIPELINE.md, "Close-up props"). Their untextured twins
(`*_plain.glb`) are drawn by nothing yet. Turrets are guns (content/guns.json, hero tier with the weapons) and not
listed here.
