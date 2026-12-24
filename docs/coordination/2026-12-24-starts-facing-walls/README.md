# Starts that look at a wall (START-FACES-WALL)

**The rule changed at 12:47 UTC (af178bced): stairs, doors and breakables. See `the-six-questions.md`; the counts below are from before.**

Counted by lane B's lead on 24 December 2026, main 01958a957, all 90 maps. Nothing is built.

**How:** from each start's own place, at eye height (1.6 m), straight along the way it faces, to the first solid thing: blocks,
props and what can be broken. For a start that ends nearer than 4 m the same was measured in 16 directions.

| | starts |
|---|---|
| all | 2,468 |
| something solid nearer than 2.5 m | 88 |
| nearer than 4 m | 237 |
| of these, 8 m or more free in another direction | 236 |

On Runway Nine, the first Story mission: 7 of 35 nearer than 4 m, two of them at about 2 m (the picture:
`docs/ancient-suns/2026-12-24-two-seats/in-play-and-at-the-start.jpg`). Most of a map's starts nearer than 2.5 m: Diamond Park 12
of 54, Pump Tower 6 of 28.

**Not looked at:** whether a start faces its wall on purpose, moving parts and doors, and players put beside a taken start in a
crowded base (GPT: they get that start's facing).

**The rule proposed** (GPT, 24 December, 08:24 UTC; with the owner): a fixed start with less than 3 m free ahead turns, as the match
is set up, to the direction nearest its own that has at least 8 m free; it stays as it is where there is none. Its place, how it is
chosen and starts set by a script, a squad or the editor stay as they are.

The script: `startwall.ts` here.

## Counted by GPT's rule (core-feel, 11:20 UTC 24 December 2026, main ff4c4b8e1)

Less than 3 m free straight ahead at eye height, by what stands there (houses, blocks, props, hills and trees; no players,
vehicles or moving parts); then every 5 degrees round, the nearest with 8 m free. All 90 maps, 2,468 starts.

- **115 starts on 43 maps look at something nearer than 3 m.** 114 of them have 8 m free another way.
- **The rule as worded turns them too little.** The nearest free way is usually the one that just slips past the corner of the
  same wall: afterwards 74 of 114 still have wall nearer than 3 m over 40 % or more of the view (80 degrees across).
- **One more condition mends it: nothing within 3 m up to 15 degrees to either side as well** (and where no way is that open,
  the rule as worded). Then 2 are left. The turns are longer.

| | rule as worded | with 15 degrees clear |
|---|---|---|
| starts that turn | 114 | 114 |
| the middle turn, the longest | 35, 145 degrees | 55, 160 degrees |
| turned by more than 90 degrees | 7 | 19 |
| near wall in the view, mean (today 71 %) | 38 % | 23 % |
| starts with 40 % or more of it left | 74 | 2 |

**Which look deliberate?** The map file doesn't say so of any. Looked for within 3 m of each: no lift or other mover, no door,
ladder, trap or pad; one button, 2 m beside obsidian_orb's `spawn_228`. Closest to a booth or a cell are those with half or more
of all directions blocked nearer than 3 m (last column). These, and the one at the button, are the ones to look at before a yes.
phase0_arena's `sp_upper_s` has no way free and stays as it is by itself.

**What the match itself knows** at that moment is the still world, without what can be broken: two starts, one on
dockside_depot and one on reactor, look at a breakable thing and so would not turn.

**On `proto/start-faces-wall` 0061c822c, not for landing:** `sim/spawnFacing.ts`, asked once for each start as the match is
set up; of two ways just as near always the one to the greater yaw. The start keeps its own yaw, by which it is shared when taken
(`besideSpot`); only who starts there, player or bot, looks the open way (`SpawnSpot.facing`). Proven in a unit test: Diamond
Park's bases filled with 72, three seeds, everyone at the same place with and without the rule; the first prototype (c927f054a),
which turned the start itself, fails it. How a start is chosen, starts set by a script, a squad or the editor are untouched. No bot
matches yet (after a yes).

**Pictures** (High, software rendering, the player's own first look at the same start): for the owner `today-and-15-degrees.jpg`, two to
a map: Runway Nine `spawn_895` (turned by 80 degrees), Diamond Park `spawn_1746` (80), Pump Tower `spawn_133` (35), Neon Spire
`spawn_711` (125, one of the longest). `all-three.jpg` adds the rule as first
worded; on Neon Spire it is the same as the 15 degrees. Drawn by `starts.mjs`. On Pump Tower a teammate stands in front.

Private playtest maps are counted above and left out of the list below. "Turn / wall": degrees, then per cent of the view with
wall nearer than 3 m.

| map | start | place | free ahead, m | wall today, % | as worded | with 15 degrees | blocked round, % |
|---|---|---|---|---|---|---|---|
| atomic_court | spawn_129 | 44, 0, 44 | 2.5 | 35 | +15 / 35 | +30 / 29 | 8 |
| backwoods | spawn_133 | 30, 4, -6 | 1.5 | 71 | +20 / 47 | +35 / 29 | 46 |
| breakyard | spawn_fqun5ibknc | -18, 0, 17 | 2.5 | 88 | +75 / 0 | +75 / 0 | 50 |
| breakyard | spawn_x6mabr780w | 9, 0, 18.5 | 1.0 | 100 | +85 / 35 | +90 / 29 | 40 |
| breakyard | spawn_y1j1ptg1p9 | 17, 0, 18 | 1.5 | 100 | -80 / 24 | -80 / 24 | 50 |
| capitol_mall | spawn_1160 | 110, 0, -3 | 1.5 | 71 | +20 / 47 | +45 / 18 | 21 |
| capitol_mall | spawn_1161 | 110, 0, 3 | 1.5 | 71 | -20 / 47 | -45 / 18 | 21 |
| capitol_mall | spawn_1178 | -128, 1.5, 4 | 1.6 | 41 | -5 / 41 | -20 / 29 | 19 |
| capitol_mall | spawn_1179 | -128, 1.5, -4 | 1.6 | 41 | +5 / 41 | +20 / 29 | 19 |
| cinder_foundry | spawn_411 | -29.5, 0, -22 | 1.5 | 88 | -35 / 47 | -50 / 29 | 25 |
| cinder_foundry | spawn_412 | 29.5, 0, -22 | 1.5 | 88 | +35 / 47 | +50 / 29 | 25 |
| citadel | spawn_093 | 19, 0, 30 | 1.5 | 71 | +20 / 47 | +35 / 29 | 43 |
| concrete_annex | spawn_163 | 48, 0, 16 | 1.3 | 53 | +65 / 0 | +65 / 0 | 18 |
| crossroads | spawn_124 | 44, 0, 2 | 1.5 | 65 | -15 / 47 | -30 / 29 | 19 |
| crossroads | spawn_125 | 20, 0, 2 | 1.5 | 65 | +15 / 47 | +30 / 29 | 19 |
| diamond_park | spawn_1746 | 11, -1.2, -10 | 2.0 | 82 | -30 / 76 | +80 / 18 | 60 |
| diamond_park | spawn_1747 | 16, -1.2, -10 | 2.0 | 100 | +75 / 18 | +75 / 18 | 32 |
| diamond_park | spawn_1748 | 21, -1.2, -10 | 2.0 | 82 | +30 / 76 | -80 / 12 | 57 |
| diamond_park | spawn_1751 | 9.8, 0, -30.6 | 2.1 | 100 | +90 / 47 | +105 / 29 | 38 |
| diamond_park | spawn_1753 | 17.8, 0, -30.6 | 2.1 | 59 | -10 / 47 | -25 / 29 | 26 |
| diamond_park | spawn_1755 | 25.8, 0, -30.6 | 1.8 | 100 | -90 / 0 | -90 / 0 | 38 |
| diamond_park | spawn_1758 | -10, -1.2, 11 | 2.0 | 82 | +30 / 76 | -80 / 18 | 60 |
| diamond_park | spawn_1759 | -10, -1.2, 16 | 2.0 | 100 | +75 / 18 | +75 / 18 | 32 |
| diamond_park | spawn_1760 | -10, -1.2, 21 | 2.0 | 82 | -30 / 76 | +80 / 12 | 57 |
| diamond_park | spawn_1763 | -30.6, 0, 9.8 | 2.1 | 100 | -90 / 47 | -105 / 29 | 38 |
| diamond_park | spawn_1765 | -30.6, 0, 17.8 | 2.1 | 59 | +10 / 47 | +25 / 29 | 26 |
| diamond_park | spawn_1767 | -30.6, 0, 25.8 | 1.8 | 100 | +90 / 0 | +90 / 0 | 38 |
| dockside_depot | spawn_165 | 9, 0, 9 | 2.8 | 29 | +15 / 29 | +30 / 29 | 6 |
| dockside_depot | spawn_175 | 46, 4, 55 | 2.5 | 65 | +80 / 47 | -90 / 0 | 25 |
| flatpack_depot | spawn_628 | -1, 0, 12 | 2.5 | 76 | +35 / 47 | +50 / 29 | 18 |
| flatpack_depot | spawn_629 | -1, 0, 24 | 2.5 | 76 | +70 / 6 | +70 / 6 | 18 |
| flatpack_depot | spawn_634 | 34, 0, 12 | 2.0 | 100 | -55 / 41 | +65 / 29 | 53 |
| frost_basin | spawn_119 | 0, 4, 2 | 2.1 | 53 | +40 / 65 | -70 / 0 | 42 |
| glacier_line | spawn_366 | -30, -0.15, 70 | 2.8 | 18 | +10 / 18 | +25 / 18 | 4 |
| glacier_line | spawn_367 | 30, -0.15, 70 | 2.8 | 18 | +10 / 18 | +25 / 18 | 4 |
| halcyon_station | spawn_097 | 9, 0, -27 | 2.4 | 41 | -20 / 41 | -35 / 29 | 21 |
| hollowmere_manor | spawn_126 | 14.5, 0, 29.5 | 1.0 | 100 | -85 / 35 | -90 / 29 | 53 |
| hollowmere_manor | spawn_135 | -5, 4, 30.5 | 2.0 | 94 | +40 / 47 | -65 / 29 | 24 |
| hollowmere_manor | spawn_151 | -21, 4, 2.5 | 1.0 | 100 | -105 / 12 | -105 / 12 | 62 |
| hollowmere_manor | spawn_158 | 21, 4, 2.5 | 1.0 | 100 | +105 / 12 | +105 / 12 | 62 |
| iron_coast | spawn_0s8zcokp63 | -99, 0, -52.5 | 0.7 | 100 | -60 / 47 | -75 / 29 | 38 |
| iron_coast | spawn_fmwcqu26hr | 77, -0.05, -54 | 2.2 | 100 | -65 / 29 | -65 / 29 | 25 |
| iron_compound | spawn_219 | 52.8, 0, -4.8 | 1.0 | 100 | +85 / 35 | +90 / 29 | 40 |
| iron_compound | spawn_220 | 19.2, 0, -4.8 | 1.0 | 100 | +85 / 35 | +90 / 29 | 40 |
| iron_maw | spawn_embers_003 | -116.7, -0.17, 124.75 | 1.0 | 53 | -5 / 47 | -20 / 29 | 31 |
| iron_maw | spawn_embers_022 | -181, 0.02, 120 | 1.5 | 100 | +50 / 41 | +60 / 29 | 40 |
| iron_maw | spawn_embers_023 | -178, 0.05, 128 | 2.3 | 65 | +30 / 29 | +30 / 29 | 21 |
| iron_maw | spawn_embers_024 | -181, 0.02, 136 | 1.6 | 94 | +45 / 41 | +55 / 29 | 40 |
| ironhold_prison | spawn_744 | 72.07, 0, 96.55 | 0.2 | 100 | +90 / 47 | +105 / 29 | 49 |
| ironworks | spawn_77mpren8bn | 33, 0, 32 | 1.6 | 88 | -75 / 29 | -75 / 29 | 43 |
| jade_sanctum | spawn_247 | 2.13, 0.05, 10.13 | 1.7 | 100 | +60 / 47 | +75 / 29 | 38 |
| jade_sanctum | spawn_248 | 2.13, 2.72, 16.87 | 1.5 | 100 | -85 / 47 | -100 / 29 | 46 |
| m3_vault | g_spawn_013 | 1, 0, -17 | 1.8 | 29 | -10 / 29 | -25 / 29 | 25 |
| m3_vault | sp_start_3 | 2, 0, -2 | 1.5 | 71 | -20 / 47 | -35 / 29 | 35 |
| m3_vault | sp_start_4 | 2, 0, 2 | 1.5 | 71 | +20 / 47 | +35 / 29 | 35 |
| market_town | spawn_025 | -40, 0, -14 | 1.5 | 88 | +35 / 65 | +130 / 0 | 50 |
| market_town | spawn_026 | 40, 0, -14 | 1.5 | 88 | -35 / 47 | -50 / 29 | 38 |
| market_town | spawn_029 | -44.03, 0, 27.9 | 0.3 | 100 | +60 / 65 | +100 / 18 | 43 |
| mercy_ward | spawn_261 | -8, 0, -15 | 2.5 | 41 | +20 / 41 | -60 / 0 | 10 |
| mercy_ward | spawn_262 | 8, 0, -15 | 2.5 | 41 | +20 / 41 | +60 / 0 | 10 |
| neon_galleria | spawn_651 | -54, 4, 0 | 2.6 | 41 | -20 / 41 | +35 / 29 | 10 |
| neon_galleria | spawn_662 | 54, 4, 0 | 2.6 | 41 | +20 / 41 | +35 / 29 | 10 |
| neon_spire | spawn_708 | -32, 0, 48 | 0.7 | 88 | +60 / 47 | +75 / 29 | 25 |
| neon_spire | spawn_711 | 56, 0, 48.75 | 0.6 | 100 | +125 / 0 | +125 / 0 | 28 |
| obsidian_orb | spawn_227 | -9.5, 0, -23 | 2.5 | 41 | +5 / 41 | +20 / 29 | 42 |
| obsidian_orb | spawn_228 | 9.5, 0, -23 | 2.5 | 41 | -5 / 41 | -20 / 29 | 42 |
| obsidian_orb | spawn_234 | 4, 4, -21.8 | 1.3 | 100 | -85 / 24 | -85 / 24 | 35 |
| obsidian_orb | spawn_237 | 2, 0, -15 | 2.5 | 65 | -15 / 47 | -30 / 29 | 25 |
| phase0_arena | sp_hub | 10.5, 0, 8 | 1.5 | 76 | +145 / 41 | +160 / 29 | 38 |
| phase0_arena | sp_upper_s | 16, 4, 5.5 | 1.5 | 76 | +0 / 76 | +0 / 76 | 58 |
| pump_tower | spawn_118 | 1.5, 8, 2 | 1.5 | 53 | -5 / 47 | -20 / 29 | 29 |
| pump_tower | spawn_128 | 22, 0, 2.5 | 1.5 | 53 | -5 / 47 | -20 / 29 | 21 |
| pump_tower | spawn_133 | 2, 16, 2 | 1.5 | 71 | -20 / 47 | -35 / 29 | 35 |
| pump_tower | spawn_134 | 22, 16, 2 | 1.5 | 71 | +20 / 47 | +35 / 29 | 35 |
| pump_tower | spawn_135 | 2, 16, 22 | 1.5 | 71 | +20 / 47 | +35 / 29 | 35 |
| pump_tower | spawn_136 | 22, 16, 22 | 1.5 | 71 | -20 / 47 | -35 / 29 | 35 |
| qasr_medina | spawn_80pn9rk83a | 12, 0, -14 | 2.0 | 12 | +5 / 12 | +20 / 12 | 3 |
| rail_stockyard | spawn_254 | 52, 0, 55 | 2.5 | 41 | +5 / 41 | +20 / 29 | 10 |
| ravenscroft_hall | spawn_109 | -8, 0, -10.4 | 2.2 | 18 | +10 / 18 | -40 / 12 | 4 |
| ravenscroft_hall | spawn_120 | 9.74, 0, -2.15 | 1.9 | 88 | +100 / 6 | +100 / 6 | 47 |
| ravenscroft_hall | spawn_123 | -13.97, 0, 12.1 | 0.3 | 100 | +90 / 41 | +100 / 29 | 51 |
| reactor | spawn_056 | -1, 0, 23 | 1.8 | 47 | -10 / 47 | -25 / 29 | 29 |
| reactor | spawn_065 | 54, 0, 18 | 0.2 | 100 | +95 / 29 | +95 / 29 | 62 |
| reactor | spawn_066 | 66, 0, 18 | 2.8 | 29 | -5 / 29 | -20 / 29 | 42 |
| riot_junction | spawn_831 | 72, 0, 128 | 1.9 | 71 | +20 / 47 | +40 / 24 | 24 |
| runway_nine | spawn_895 | 1, 6.79, -26.8 | 2.0 | 100 | -70 / 47 | +80 / 18 | 49 |
| runway_nine | spawn_903 | 86, 0, -40 | 2.0 | 18 | +10 / 18 | +25 / 18 | 25 |
| serene_city | spawn_425 | -29, -4, 6 | 1.3 | 94 | -40 / 47 | -55 / 29 | 65 |
| serene_city | spawn_427 | -30, -4, 19 | 2.9 | 71 | +35 / 29 | +35 / 29 | 43 |
| serene_city | spawn_435 | -30, -4, 22 | 1.5 | 71 | +20 / 47 | +35 / 29 | 46 |
| serene_city | spawn_447 | 30, -4, -7 | 2.5 | 65 | +15 / 47 | +30 / 29 | 44 |
| silo_complex | spawn_095 | 39, 0, 39 | 0.8 | 88 | +40 / 47 | +55 / 29 | 29 |
| silo_complex | spawn_098 | 38, 0, 16 | 1.5 | 100 | +100 / 0 | +100 / 0 | 32 |
| silo_complex | spawn_101 | 24, 4, 1 | 2.5 | 41 | +20 / 41 | +35 / 29 | 17 |
| silo_complex | spawn_102 | 16, 4, 39 | 2.5 | 41 | +20 / 41 | +35 / 29 | 10 |
| silo_complex | spawn_103 | 9.4, 0, 9.27 | 0.5 | 71 | +45 / 29 | +45 / 29 | 21 |
| silo_complex | spawn_104 | 30.6, 0, 30.73 | 0.5 | 71 | +30 / 47 | +45 / 29 | 21 |
| silo_complex | spawn_138 | 2.93, 0.05, -0.2 | 2.2 | 35 | +25 / 24 | +25 / 24 | 19 |
| st_johns | spawn_2902 | -118.3, 0, -76 | 1.2 | 100 | +70 / 41 | +80 / 41 | 65 |
| st_johns | spawn_2903 | -95, 0, -76 | 1.2 | 71 | +80 / 41 | +80 / 41 | 68 |
| st_johns | spawn_2926 | 5.065, 0.13, -78.966 | 2.5 | 59 | +10 / 47 | +25 / 29 | 38 |
| sunken_kingdom | spawn_0371 | -80, 4, -20 | 1.5 | 35 | +65 / 0 | +65 / 0 | 8 |
| sunken_kingdom | spawn_0374 | -80, 4, 20 | 1.5 | 35 | +65 / 0 | +65 / 0 | 8 |
| sunken_kingdom | spawn_0409 | 36, 4, 64 | 2.7 | 41 | +20 / 41 | +35 / 29 | 10 |
| sunken_kingdom | spawn_0418 | 76.46, 0, -69.81 | 0.5 | 100 | +85 / 41 | +95 / 29 | 44 |
| sunstone_crag | spawn_715 | 0, 2.34, -84 | 2.3 | 82 | +60 / 41 | -60 / 12 | 22 |
| sunstone_crag | spawn_716 | 0, 2.34, 84 | 2.3 | 82 | +60 / 41 | -60 / 12 | 22 |
| the_spillway | spawn_p733eiwk3a | 112, 5.09, -80 | 2.5 | 82 | -55 / 18 | -55 / 18 | 31 |
| whiteout_station | spawn_upath7ls4y | -12, 0, 30 | 2.8 | 53 | -35 / 12 | -35 / 12 | 14 |
