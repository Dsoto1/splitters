# Our own furniture on every map: merged meshes, a surface each and in one material

Capacity and validation, 25 December 2026, main 7d4212bc6. A mesh is one draw where its square of 128 m is in view, so these are the most a picture can hold. Worked out from the map files by the game's own rules
(`kit-by-map.mts`: opaque models under 120,000 vertices times their copies; a weathered piece's surface is a material of its own today). Counted in the game on `iron_maw`, `test_coverage`, `runway_nine`, `breakyard`, `riot_junction`, `capitol_mall` and on the stage of `st_johns` with the front (69 → 12): the same numbers. Of the 90 maps four were left unopened.

**69 maps hold such furniture: 645 meshes → 234 on Low. None has more than before, 9 stay as they are (one surface a square).**

| Map | Pieces of our kit | of them merged | Meshes, a surface each | **In one material** |
|---|---|---|---|---|
| `test_coverage` | 698 | 698 | 66 | **17** |
| `st_johns` | 1381 | 987 | 41 | **8** |
| `iron_maw` | 127 | 127 | 37 | **13** |
| `runway_nine` | 65 | 65 | 22 | **4** |
| `breakyard` | 48 | 48 | 21 | **4** |
| `riot_junction` | 146 | 146 | 18 | **4** |
| `diamond_park` | 159 | 159 | 17 | **4** |
| `neon_galleria` | 162 | 162 | 17 | **4** |
| `capitol_mall` | 165 | 165 | 18 | **6** |
| `ironworks` | 26 | 26 | 15 | **4** |
| `norman_shores` | 170 | 170 | 15 | **4** |
| `apex_ring` | 96 | 96 | 17 | **7** |
| `cinder_foundry` | 52 | 52 | 14 | **4** |
| `underdrain` | 47 | 47 | 14 | **4** |
| `undergate_transit` | 115 | 115 | 14 | **4** |
| `iron_tide` | 148 | 148 | 13 | **4** |
| `primeval_park` | 56 | 56 | 13 | **4** |
| `flatpack_depot` | 249 | 249 | 12 | **4** |
| `grand_marquee` | 118 | 118 | 12 | **4** |
| `ironhold_prison` | 136 | 136 | 11 | **4** |
| `pump_tower` | 67 | 67 | 11 | **4** |
| `backwoods` | 219 | 219 | 10 | **4** |
| `concrete_annex` | 31 | 31 | 9 | **3** |
| `bunker_cross` | 187 | 187 | 9 | **4** |
| `rail_stockyard` | 43 | 43 | 7 | **2** |
| `crossroads` | 78 | 78 | 6 | **1** |
| `serene_city` | 50 | 50 | 7 | **3** |
| `blackout` | 15 | 15 | 6 | **2** |
| `iron_compound` | 16 | 16 | 6 | **2** |
| `reactor` | 33 | 33 | 6 | **2** |
| `shingle_point` | 28 | 28 | 6 | **2** |
| `whiteout_station` | 11 | 11 | 6 | **2** |
| `dockside_depot` | 52 | 52 | 5 | **1** |
| `maple_court` | 124 | 124 | 5 | **1** |
| `iron_coast` | 23 | 23 | 9 | **6** |
| `fernwood_moon` | 14 | 14 | 7 | **4** |
| `glacier_line` | 10 | 10 | 7 | **4** |
| `market_town` | 9 | 9 | 7 | **4** |
| `qasr_medina` | 10 | 10 | 7 | **4** |
| `razor_edge` | 13 | 13 | 7 | **4** |
| `hollowmere_manor` | 40 | 40 | 6 | **3** |
| `silo_complex` | 27 | 27 | 6 | **3** |
| `dead_reel` | 23 | 23 | 5 | **3** |
| `test_breakthrough` | 11 | 11 | 5 | **3** |
| `twin_spires` | 10 | 10 | 5 | **3** |
| `citadel` | 21 | 21 | 4 | **2** |
| `saltmarsh_harbor` | 6 | 6 | 4 | **2** |
| `gallows_yard` | 10 | 10 | 3 | **1** |
| `jungle_steps` | 13 | 13 | 3 | **1** |
| `coldwater_gulch` | 14 | 14 | 5 | **4** |
| `frost_basin` | 20 | 20 | 5 | **4** |
| `sunstone_crag` | 10 | 10 | 5 | **4** |
| `atomic_court` | 10 | 10 | 3 | **2** |
| `mercy_ward` | 5 | 5 | 3 | **2** |
| `obsidian_orb` | 8 | 8 | 3 | **2** |
| `sandgate` | 9 | 9 | 2 | **1** |
| `serpent_gorge` | 17 | 17 | 2 | **1** |
| `sunken_kingdom` | 8 | 8 | 2 | **1** |
| `the_spillway` | 5 | 5 | 2 | **1** |
| `training_range` | 4 | 4 | 2 | **1** |
| `eagle_spires` | 8 | 8 | 4 | **4** |
| `sandfall_colosseum` | 16 | 16 | 4 | **4** |
| `skyward` | 4 | 4 | 4 | **4** |
| `canyon` | 4 | 4 | 2 | **2** |
| `sandsweep` | 3 | 3 | 2 | **2** |
| `dustwater` | 4 | 4 | 1 | **1** |
| `pantry_raid` | 1 | 1 | 1 | **1** |
| `ravenscroft_hall` | 3 | 3 | 1 | **1** |
| `verdant_ziggurat` | 2 | 2 | 1 | **1** |

No merged piece of our kit on the other 17: `cedar_lane`, `creature_lab`, `env_showcase`, `erosion`, `fort_meadow`, `grid_rings`, `jade_sanctum`, `m3_vault`, `m4_outpost`, `pharaohs_reach`, `phase0_arena`, `practice_range`, `sky_islands`, `step_temple`, `sushi_belt_sumo`, `vinefall_sanctum`, `void_yard`.
