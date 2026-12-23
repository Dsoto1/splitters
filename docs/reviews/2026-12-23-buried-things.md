# Pickups, starts and vehicles lying in the ground, a floor or a wall (our own maps, 2026-12-23)

For the maps' owners. Measured on all 90 maps at main 04b5b43ac8, on each map as it is played: 5,225 pickups and player
starts. Only the maps are at fault; nothing in the match or in MapMaker waits on this list. Depths and positions in metres.

- **In the ground: 15** (9 pickups, 6 starts). MapMaker's Problems list names these (docs/MAPMAKER_SHELL.md, "In the ground").
- **In a floor, a kerb or another low solid: 90**, 75 of them deeper than 5 cm. One is on the first list too: glacier_line's `pickup_392`.
- **In a wall or a column: 35 pickups.**
- **One vehicle, one flag and two barrels** in the ground.

MapMaker's check asks about the ground only (lane A's lead, 2026-12-23): a pickup in a thin slab or a kerb is often meant.
The things in floors and walls have been measured, not looked at one by one.

## In the ground

What a match does with them, tried in Node on each:

- **Starts:** a player begins that deep and stands in the earth until they move. The first steps bring them up onto the
  ground within 0.3 s.
- **Pickups:** a player takes one within 1.1 m of it, seen from above, and 1.5 m up or down. So `pickup_gd03ztkq1w` can't be
  taken at all, and `pickup_gv71b4rghj` only from its lower side. The others lie within reach, and were taken (all but
  `pickup_228`: the test player had no gun for its ammunition).

| Map | Id | What | Depth | Position |
|---|---|---|---|---|
| cinder_foundry | `pickup_500` | weapon goo gun | 0.12 | 30, 0.12, 38 |
| cinder_foundry | `pickup_506` | health large | 0.33 | 18, -0.02, 44 |
| cinder_foundry | `pickup_510` | incendiaries | 0.32 | 40, 0.36, 34 |
| citadel | `spawn_w9sdjfv9q9` | start | 0.11 | 14.67, -4, -19.62 |
| glacier_line | `pickup_392` | health large | 0.13 | 0, -0.15, -124 |
| iron_coast | `spawn_16qtgjv4nn` | start | 0.06 | -165, 11.99, 18 |
| iron_coast | `spawn_7mzl29pqsg` | start | 0.06 | -55, 12, 18 |
| iron_coast | `spawn_6xhkw30wyj` | start | 0.10 | -33, 11.99, 18 |
| iron_coast | `pickup_gd03ztkq1w` | weapon burst rifle | 2.85 | 26, 12, -10 |
| iron_coast | `pickup_n7qcl0z07b` | health large | 0.34 | 112, 12.06, 2 |
| iron_coast | `pickup_gv71b4rghj` | health small | 1.50 | -150, 10.36, 4 |
| norman_shores | `pickup_478` | weapon shotgun | 0.38 | -56, 0, -16 |
| primeval_park | `spawn_192` | start (embers) | 0.16 | -14, -0.15, -112 |
| primeval_park | `pickup_228` | ammo explosive | 1.03 | -30, 0, 76 |
| st_johns | `spawn_2898` | start (embers) | 0.08 | -137.9, -0.35, -62.5 |

Other things in the ground (a mover's shaft or a ladder's foot belongs there and isn't listed):

| Map | Id | What | Depth | Position |
|---|---|---|---|---|
| sunstone_crag | `mount_4x0k24d5ww` | vehicle (troop truck) | 0.06 | 98, 2.35, -25.5 |
| glacier_line | `flag_409` | flag | 0.10 | -4, -0.15, -107.5 |
| frost_basin | `destructible_039` | barrel | 0.13 | -20, 11.85, -100 |
| frost_basin | `destructible_092` | barrel | 0.13 | -20, 11.85, 100 |

## In a floor, a kerb or another low solid

"Depth" is how far the top of what it lies in is over it; "In" names that thing and its size (width × height × depth).

| Map | Id | What | Depth | In | Position |
|---|---|---|---|---|---|
| atomic_court | `pickup_142` | weapon rifle | 0.15 | `tile_018` 8 × 0.15 × 1.4 | 12, 0, 28 |
| atomic_court | `pickup_147` | health large | 0.15 | `tile_039` 8 × 0.15 × 1.4 | 32, 0, 28.5 |
| canyon | `pickup_128` | weapon rifle | 0.15 | `tile_001` 8 × 0.5 × 8 | -8, -0.15, -76 |
| canyon | `pickup_129` | weapon smg | 0.15 | `tile_003` 8 × 0.5 × 8 | 8, -0.15, -76 |
| canyon | `pickup_130` | ammo rifle | 0.15 | `tile_002` 8 × 0.5 × 8 | -2, -0.15, -82 |
| canyon | `pickup_131` | grenades | 1.25 | `tile_002` 8 × 0.5 × 8; `tile_002` 1.5 × 1.1 × 1 | 2, -0.15, -82 |
| canyon | `pickup_132` | weapon rifle | 0.15 | `tile_013` 8 × 0.5 × 8 | 8, -0.15, 76 |
| canyon | `pickup_133` | weapon smg | 0.15 | `tile_011` 8 × 0.5 × 8 | -8, -0.15, 76 |
| canyon | `pickup_134` | ammo rifle | 0.15 | `tile_012` 8 × 0.5 × 8 | 2, -0.15, 82 |
| canyon | `pickup_135` | grenades | 1.25 | `tile_012` 8 × 0.5 × 8; `tile_012` 1.5 × 1.1 × 1 | -2, -0.15, 82 |
| canyon | `pickup_136` | weapon rockets | 0.15 | `tile_021` 8 × 0.5 × 8 | 24, -0.15, 0 |
| canyon | `pickup_137` | weapon sniper | 0.15 | `tile_022` 8 × 0.5 × 8 | -24, -0.15, -8 |
| cedar_lane | `pickup_140` | health small | 0.15 | `tile_020` 1.2 × 0.15 × 4.2 | -6, 0, -12.6 |
| crossroads | `pickup_152` | weapon sniper | 0.25 | `prop_293` 1.85 × 0.25 × 1.62 | 64, 1, 58 |
| diamond_park | `pickup_1828` | health small | 1.00 | `prop_1478` 2.1 × 1 × 1.6 | 46, 0, -33 |
| diamond_park | `pickup_1848` | health small | 1.00 | `prop_1552` 2.1 × 1 × 1.6 | -33, 0, 46 |
| dustwater | `pickup_194` | ammo | 0.25 | `tile_023` 16 × 0.25 × 2.6 | 24, 0, 4.8 |
| eagle_spires | `spawn_401` | start | 0.14 | `block_143` 4 × 0.3 × 18 | 0, -0.14, -29.5 |
| eagle_spires | `spawn_402` | start | 0.14 | `block_144` 4 × 0.3 × 18 | 0, -0.14, 29.5 |
| fernwood_moon | `spawn_1101` | start (tide) | 0.13 | `block_475` 26.4 × 0.13 × 18.4 | -10, -0.15, -84 |
| fernwood_moon | `spawn_1102` | start (tide) | 0.13 | `block_475` 26.4 × 0.13 × 18.4 | -10, -0.15, -74 |
| fernwood_moon | `spawn_1103` | start (tide) | 0.13 | `block_475` 26.4 × 0.13 × 18.4 | 7.6, -0.15, -81 |
| gallows_yard | `pickup_103` | ammo | 0.75 | `tile_003` 3 × 0.75 × 4 | -2, 0, 16 |
| gallows_yard | `pickup_104` | ammo | 0.75 | `tile_004` 3 × 0.75 × 4 | 66, 0, 16 |
| glacier_line | `spawn_354` | start (tide) | 0.13 | `block_041` 40 × 0.13 × 36 | -16, -0.15, 96 |
| glacier_line | `spawn_355` | start (tide) | 0.13 | `block_041` 40 × 0.13 × 36 | 16, -0.15, 96 |
| glacier_line | `spawn_356` | start (tide) | 0.13 | `block_041` 40 × 0.13 × 36 | -14, -0.15, 110 |
| glacier_line | `spawn_357` | start (tide) | 0.13 | `block_041` 40 × 0.13 × 36 | 16, -0.15, 110 |
| glacier_line | `spawn_358` | start (tide) | 0.13 | `block_042` 28 × 0.13 × 22 | -58, -0.15, 110 |
| glacier_line | `spawn_359` | start (tide) | 0.13 | `block_042` 28 × 0.13 × 22 | -42, -0.15, 120 |
| glacier_line | `spawn_364` | start (tide) | 0.13 | `block_043` 28 × 0.13 × 22 | 42, -0.15, 116 |
| glacier_line | `spawn_365` | start (tide) | 0.13 | `block_043` 28 × 0.13 × 22 | 58, -0.15, 110 |
| glacier_line | `pickup_392` | health large | 0.15 | `tile_181` 8 × 0.5 × 8 | 0, -0.15, -124 |
| grand_marquee | `pickup_517` | weapon shotgun | 0.50 | `block_445` 16 × 2.5 × 2.5 | 40, 2, 31 |
| iron_coast | `pickup_6sf31yquqr` | weapon revolver | 0.06 | `sp_setpiece_rfcudrh978_1` 8 × 0.5 × 8 | 7, 15.94, 100 |
| iron_maw | `spawn_embers_006` | start (embers) | 0.11 | `sp_nw_hq_0` 8 × 0.5 × 8 | -131.3, -0.11, 120.75 |
| iron_maw | `pickup_034` | ammo explosive | 0.19 | `t2_c2` 8 × 0.5 × 8 | -86.57, -24.19, -74.44 |
| iron_tide | `pickup_504` | weapon railgun | 0.10 | `block_323` 0.6 × 0.1 × 4 | 0, 8, 100 |
| iron_tide | `pickup_529` | grenades | 0.15 | `block_346` 24 × 0.15 × 8 | 0, 0, -88 |
| iron_tide | `pickup_530` | grenades | 0.10 | `block_316` 0.6 × 0.1 × 4 | 0, 8, 32 |
| iron_tide | `pickup_546` | health small | 0.10 | `block_303` 0.6 × 0.1 × 4 | 0, 8, -72 |
| ironhold_prison | `spawn_741` | start | 0.10 | `block_675` 15 × 0.1 × 28 | 72, 0, 32 |
| m3_vault | `g_pickup_020` | health small | 0.75 | `g_tile_003` 3 × 0.75 × 4 | 14, 0, -14 |
| maple_court | `spawn_437` | start | 0.10 | `block_307` 0.2 × 0.1 × 14 | 52, 0, 2 |
| maple_court | `pickup_455` | weapon rockets | 0.10 | `block_307` 0.2 × 0.1 × 14 | 52, 0, 8 |
| market_town | `spawn_026` | start | 0.25 | `tile_dsymoezexa` 0.45 × 0.25 × 2.2 | 40, 0, -14 |
| neon_galleria | `pickup_698` | weapon rockets | 0.25 | `block_607` 20 × 0.25 × 1.1 | 0, 4, 24 |
| neon_spire | `pickup_731` | weapon burst rifle | 0.15 | `sp_tile_001_12` 8 × 0.15 × 8 | 12, 0, 2 |
| neon_spire | `pickup_735` | ammo | 0.90 | `sp_tile_001_24` 8 × 0.15 × 8; `sp_tile_001_26` 5.6 × 0.75 × 1.2 | 18, 0, 12 |
| norman_shores | `spawn_397` | start | 0.02 | `block_347` 58.67 × 0.11 × 0.2 | 14, 7, 48 |
| obsidian_orb | `pickup_276` | weapon burst rifle | 0.20 | `tile_021` 10 × 0.2 × 10 | -4, 0, -30 |
| obsidian_orb | `pickup_288` | grenades | 0.05 | `block_091` 8.1 × 0.1 × 8.1 | 0, 0, 1.6 |
| pantry_raid | `spawn_354` | start (embers) | 0.40 | `block_334` 3.4 × 0.4 × 3.4 | 93.68, 12, 54.72 |
| pantry_raid | `spawn_355` | start (embers) | 0.12 | `block_122` 1.3 × 0.12 × 0.35 | 70, 12, 61.5 |
| pantry_raid | `spawn_356` | start (tide) | 0.25 | `block_221` 5.02 × 0.25 × 5.02 | 36.5, 8, 15.5 |
| pantry_raid | `spawn_357` | start (tide) | 0.25 | `block_224` 5.02 × 0.25 × 5.02 | 36.5, 8, 28.5 |
| pharaohs_reach | `pickup_381` | health large | 0.25 | `tile_078` 7.5 × 0.25 × 0.5 | 0, -4, -20 |
| primeval_park | `spawn_173` | start | 0.15 | `tile_006` 8 × 0.5 × 8 | -12, -0.15, -72 |
| primeval_park | `spawn_175` | start | 0.15 | `tile_008` 8 × 0.5 × 8 | 20, -0.15, -72 |
| primeval_park | `spawn_200` | start (tide) | 0.05 | `block_152` 16 × 0.1 × 16 | 76, 3, 76 |
| primeval_park | `spawn_201` | start (tide) | 0.05 | `block_152` 16 × 0.1 × 16 | 92, 3, 76 |
| primeval_park | `spawn_202` | start (tide) | 0.05 | `block_152` 16 × 0.1 × 16 | 76, 3, 92 |
| primeval_park | `spawn_203` | start (tide) | 0.05 | `block_152` 16 × 0.1 × 16 | 92, 3, 92 |
| primeval_park | `pickup_216` | weapon smg | 0.15 | `tile_008` 8 × 0.5 × 8 | 24, -0.15, -76 |
| primeval_park | `pickup_218` | health large | 0.15 | `tile_006` 8 × 0.5 × 8 | -16, -0.15, -70 |
| primeval_park | `pickup_231` | weapon lmg | 0.05 | `block_152` 16 × 0.1 × 16 | 76, 3, 92 |
| primeval_park | `pickup_232` | health large | 0.05 | `block_152` 16 × 0.1 × 16 | 92, 3, 76 |
| reactor | `pickup_077` | weapon flak | 0.25 | `tile_040` 1 × 2.25 × 7 | 44, -2, 16 |
| reactor | `pickup_084` | health small | 1.00 | `tile_041` 0.45 × 3 × 3.5 | 72, -2, 16 |
| reactor | `pickup_085` | health small | 0.25 | `tile_043` 7 × 0.25 × 0.5 | 32, -4, 4 |
| runway_nine | `spawn_903` | start (response) | 0.05 | `block_798` 40 × 0.2 × 40 | 86, 0, -40 |
| runway_nine | `spawn_904` | start (response) | 0.05 | `block_798` 40 × 0.2 × 40 | 86, 0, -30 |
| runway_nine | `spawn_905` | start (response) | 0.05 | `block_798` 40 × 0.2 × 40 | 60, 0, -40 |
| runway_nine | `spawn_906` | start (response) | 0.05 | `block_798` 40 × 0.2 × 40 | 58, 0, -10 |
| runway_nine | `pickup_947` | weapon rifle | 0.05 | `block_798` 40 × 0.2 × 40 | 80, 0, -24 |
| runway_nine | `pickup_950` | health small | 0.05 | `block_798` 40 × 0.2 × 40 | 60, 0, -32 |
| serene_city | `pickup_499` | ammo rifle | 0.90 | `tile_008` 0.5 × 0.9 × 1.9 | 4, 0, -14 |
| serpent_gorge | `pickup_245` | ammo | 0.25 | `tile_086` 4 × 0.25 × 0.5 | 32, 0, 60 |
| st_johns | `spawn_2927` | start | 0.10 | `block_2257` 32.39 × 0.5 × 10.97 | -88.19, -0.73, -133.97 |
| step_temple | `spawn_amleo2l0kj` | start | 0.25 | `tile_jo92buckom` 0.45 × 0.25 × 3.2 | 43.1, 0, -8 |
| step_temple | `spawn_u5uhixt8oj` | start | 0.25 | `tile_w42hr4qujz` 3.2 × 0.25 × 0.45 | 40.19, 0, 43.06 |
| step_temple | `spawn_inq9aipltk` | start | 0.25 | `tile_zpwk35dqcp` 0.45 × 0.25 × 3.2 | -11.05, 0, 40.06 |
| step_temple | `spawn_ok7o5ywlld` | start | 0.25 | `tile_2jqidvnp6y` 3.2 × 0.25 × 0.45 | -8.06, 0, -11.05 |
| the_spillway | `pickup_7dj9472tp2` | armor large | 0.37 | `block_t4u8p4wfos` 56 × 28 × 16 | -80, 27.63, 56 |
| training_range | `pickup_521` | health small | 0.10 | `mark_100_s` 0.3 × 0.1 × 42 | 100, 0, -4 |
| training_range | `pickup_522` | health small | 0.10 | `mark_100_n` 0.3 × 0.1 × 42 | 100, 0, 4 |
| underdrain | `pickup_1150` | ammo shells | 0.03 | `block_741` 12 × 0.1 × 6 | -36, -8, -35 |
| verdant_ziggurat | `pickup_136` | dynamite | 1.25 | `block_047` 2.4 × 1.25 × 0.5 | 24, 0, 6 |
| verdant_ziggurat | `pickup_137` | grenades | 1.20 | `prop_070` 2.6 × 0.3 × 1.8; `prop_070` 2.1 × 0.9 × 1.3 | -8, 0, 22 |
| whiteout_station | `pickup_flwp1kfu2j` | armor small | 1.00 | `sp_setpiece_851iun8m1d_6` 23.5 × 1 × 7.75 | 24, 0, -18 |

## In a wall or a column

Here "Depth" is how far the wall goes up over the pickup. It is out of sight inside, and can still be taken from beside the
wall if its middle is within 1.1 m.

| Map | Id | What | Depth | In | Position |
|---|---|---|---|---|---|
| apex_ring | `pickup_2249` | armor small | 4.30 | `block_1418` 0.3 × 4 × 9.6; `block_1421` 30 × 0.3 × 28 | -80, 6.4, 138 |
| apex_ring | `pickup_2250` | armor small | 4.30 | `block_1420` 0.3 × 4 × 6.4; `block_1421` 30 × 0.3 × 28 | -80, 6.4, 150 |
| atomic_court | `pickup_138` | weapon smg | 4.35 | `tile_002` 2.6 × 0.9 × 0.5; `tile_020` 8 × 4 × 0.5; `tile_002` 16 × 0.35 × 8 | 8, 0, 52 |
| atomic_court | `pickup_139` | weapon smg | 4.35 | `tile_004` 1.6 × 4 × 0.5; `tile_004` 16 × 0.35 × 8 | 56, 0, 12 |
| atomic_court | `pickup_148` | ammo | 4.35 | `tile_002` 2.5 × 4 × 0.5; `tile_002` 16 × 0.35 × 8 | 4, 0, 44 |
| atomic_court | `pickup_149` | ammo | 4.35 | `tile_004` 2.5 × 4 × 0.5; `tile_004` 16 × 0.35 × 8 | 60, 0, 20 |
| capitol_mall | `pickup_1239` | weapon burst rifle | 8.00 | `tile_629` 8 × 4 × 0.5 | 76, 0, 44 |
| cinder_foundry | `pickup_482` | health small | 2.25 | `block_060` 3 × 2 × 0.5; `block_062` 3 × 2.25 × 0.5 | -32, 0, -12 |
| cinder_foundry | `pickup_483` | health small | 2.25 | `block_061` 3 × 2 × 0.5; `block_063` 3 × 2.25 × 0.5 | 32, 0, -12 |
| coldwater_gulch | `pickup_030` | weapon burst rifle | 4.00 | `tile_001` 1 × 4 × 1 | -6, 0, 98 |
| coldwater_gulch | `pickup_031` | weapon smg | 4.00 | `tile_001` 1 × 4 × 1 | 6, 0, 98 |
| coldwater_gulch | `pickup_080` | weapon burst rifle | 4.00 | `tile_051` 1 × 4 × 1 | 6, 0, -98 |
| coldwater_gulch | `pickup_081` | weapon smg | 4.00 | `tile_051` 1 × 4 × 1 | -6, 0, -98 |
| crossroads | `pickup_154` | armor large | 3.50 | `tile_005` 0.24 × 3.5 × 6.5 | 12, 4, 62 |
| flatpack_depot | `pickup_698` | health small | 16.00 | `tile_100` 0.5 × 4 × 1.5; `block_244` 0.3 × 12 × 8 | 52, 0, 28 |
| flatpack_depot | `pickup_707` | ammo | 16.00 | `tile_103` 0.5 × 16 × 8 | 52, 0, 52 |
| grand_marquee | `pickup_506` | ammo rifle | 12.00 | `tile_095` 2.5 × 4 × 0.5; `tile_119` 2.5 × 4 × 0.5; `tile_143` 8 × 4 × 0.5 | -20, 0, 60 |
| grand_marquee | `pickup_516` | ammo fuel | 12.00 | `tile_092` 2.5 × 4 × 0.5; `tile_093` 8 × 4 × 0.5 | 36, 0, 52 |
| halcyon_station | `pickup_130` | ammo rifle | 8.00 | `tile_014` 0.5 × 4 × 8 | 12, 0, -14 |
| iron_tide | `pickup_500` | weapon sniper | 12.00 | `block_378` 0.8 × 12 × 0.8 | 16, 16, 0 |
| m3_vault | `pk_armor_armory` | armor large | 4.00 | `t_armory` 0.5 × 4 × 8 | 19.5, 0, 6.5 |
| mercy_ward | `pickup_282` | health small | 4.00 | `prop_224` 3 × 3.75 × 0.27; `tile_028` 8 × 0.5 × 8 | 15, 4, 7 |
| neon_spire | `pickup_755` | health small | 12.00 | `tile_047` 8 × 4 × 0.5; `tile_048` 8 × 4 × 0.5 | 4, 0, -20 |
| primeval_park | `pickup_222` | grenades | 4.70 | `tile_001` 0.5 × 4 × 2.5; `block_015` 17 × 0.7 × 17 | 12, 4, -78 |
| ravenscroft_hall | `pickup_135` | armor small | 2.40 | `tile_013` 1.6 × 2.4 × 0.8 | 8, 0, -8 |
| riot_junction | `pickup_865` | armor large | 5.40 | `tile_217` 0.6 × 5 × 0.6; `tile_217` 13 × 0.4 × 9 | 81.6, 0, 125.6 |
| runway_nine | `pickup_961` | weapon burst rifle | 4.00 | `tile_125` 8 × 4 × 0.5 | -4, 0, 68 |
| serene_city | `pickup_487` | health small | 4.00 | `tile_020` 8 × 4 × 0.5 | 8, -4, 28 |
| serene_city | `pickup_504` | ammo light | 4.00 | `tile_007` 0.5 × 4 × 2.5 | 44, 0, 60 |
| sunken_kingdom | `pickup_0439` | weapon auto shotgun | 2.25 | `tile_0035` 0.5 × 2 × 2.9; `tile_0035` 0.5 × 2.25 × 2.9 | -40, 4, 62 |
| sunken_kingdom | `pickup_0440` | weapon smg | 4.00 | `tile_0030` 0.5 × 4 × 1.8 | -84, 4, 60 |
| sunken_kingdom | `pickup_0478` | ammo | 4.00 | `tile_0013` 0.5 × 4 × 2.5 | -4, 0, -26 |
| sunken_kingdom | `pickup_0481` | ammo | 4.00 | `tile_0085` 8 × 4 × 0.5 | 0, -4, -44 |
| verdant_ziggurat | `pickup_141` | health small | 2.60 | `tile_006` 1 × 2.6 × 1 | 10.5, 0, 2.5 |
| whiteout_station | `pickup_l5sunr1l89` | weapon smg | 8.00 | `sp_setpiece_pp02jpbpii_0` 1.5 × 8 × 1.5 | -40, 0, -8 |
