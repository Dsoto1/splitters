# The six questions before testing (START-FACES-WALL)

Core-feel, 24 December 2026, 12:50 UTC. The rule is on `proto/start-faces-wall` af178bced (not for landing). No matches have run
on it. Measured in real matches as they are set up, all 90 maps. "The way" is the first 4 m of bots' routes from the start to up
to a dozen starts across the map; an angle to it is the mean over those routes.

**The rule changed (0061c822c → af178bced).** Two faults:
- Stairs and slopes counted as walls. Six starts look up steps or a slope that one walks up, and were turned away: sunstone_crag's
  two, four on a private map. Ground one can walk straight on for 4.5 m (at most 0.5 m up in a pace of 0.4 m) is a way now.
- It ran before doors and breakable things were in the world, so a start could be turned into one: reactor `spawn_065` ended 0.4 m
  from a console. Whether a start looks at a wall is asked of the level as built; the new direction is chosen with all in place.

Now **106 of 2,468 starts turn** (112 before); 15 by more than 90 degrees. The other 105 turn as they did before.

## 1. Every turn over 90 degrees

Read from the maps' shapes and routes, not from pictures (those four maps with pictures are in the README).

| map | start | place | looked at | turns | degrees from the way | |
|---|---|---|---|---|---|---|
| diamond_park | spawn_1751 | 9.8, 0, -30.6 | plain wall or block, 2.1 m | +105: 17.8 m free | 156 → 88 | right |
| diamond_park | spawn_1763 | -30.6, 0, 9.8 | plain wall or block, 2.1 m | -105: 17.8 m free | 146 → 74 | right |
| hollowmere_manor | spawn_151 | -21, 4, 2.5 | plain wall or block, 1 m | -105: 42.4 m free | 131 → 124 | better than the wall, not at the way out |
| hollowmere_manor | spawn_158 | 21, 4, 2.5 | plain wall or block, 1 m | +105: 42.4 m free | 131 → 124 | better than the wall, not at the way out |
| ironhold_prison | spawn_744 | 72.1, 0, 96.5 | plain wall or block, 0.3 m | +105: 13.5 m free | 99 → 156 | worse: the way out is as far to the other side; turn it by hand |
| jade_sanctum | spawn_248 | 2.1, 2.7, 16.9 | plain wall or block, 1.5 m | -100: 10.9 m free | 106 → 50 | right |
| market_town | spawn_025 | -40, 0, -14 | plain wall or block, 1.5 m | +130: 12.9 m free | 140 → 22 | right |
| market_town | spawn_029 | -44.0, 0, 27.9 | plain wall or block, 0.3 m | +100: 49 m free | 121 → 34 | right |
| neon_spire | spawn_711 | 56, 0, 48.8 | plain wall or block, 0.6 m | +125: 12.8 m free | 78 → 55 | right |
| phase0_arena | sp_hub | 10.5, 0, 8 | plain wall or block, 1.5 m | +160: 9.6 m free | - | no route to compare (retired map) |
| ravenscroft_hall | spawn_120 | 9.7, 0, -2.1 | plain wall or block, 1.9 m | +100: 21.6 m free | 144 → 44 | right |
| ravenscroft_hall | spawn_123 | -14.0, 0, 12.1 | plain wall or block, 0.3 m | +100: 13.7 m free | 129 → 117 | better than the wall, not at the way out |
| reactor | spawn_065 | 54, 0, 18 | a console at 0.2 m, a wall at 1.5 m behind it | +95: 21.6 m free | 109 → 14 | right |
| silo_complex | spawn_098 | 38, 0, 16 | plain wall or block, 1.5 m | +100: 20.2 m free | 111 → 59 | right |
| sunken_kingdom | spawn_0418 | 76.5, 0, -69.8 | plain wall or block, 0.5 m | +95: 60 m free | 97 → 14 | right |

Over the 105 turned starts with a route: 82 → 64 degrees from the way; the way within 45 degrees of the view for 22 % → 51 %.
15 end more than 30 degrees further from it than before (one on a private map): citadel spawn_093 (83 → 118); diamond_park spawn_1758 (66 → 101); dockside_depot spawn_175 (84 → 158); hollowmere_manor spawn_135 (97 → 132); ironhold_prison spawn_744 (99 → 156); mercy_ward spawn_261 (76 → 108); mercy_ward spawn_262 (77 → 116); pump_tower spawn_135 (109 → 140); ravenscroft_hall spawn_109 (128 → 168); silo_complex spawn_101 (85 → 120); silo_complex spawn_102 (77 → 112); silo_complex spawn_103 (28 → 61); silo_complex spawn_104 (39 → 84); sunken_kingdom spawn_0374 (81 → 118).
Of two sides, taking the one with more open view was tried: worse. Asking the navmesh gives about 52 degrees, but searches routes
while the match is set up, and a match without bots may have no navmesh. Proposed: leave it, turn the bad few by hand in MapMaker.

## 2. Views that look meant
No turned start has a working door, gate, window or button it faces within 6 m, but for one button 36 degrees aside and 4 m off
(hollowmere_manor `spawn_135`). Two on st_johns (`spawn_2902`, `spawn_2903`) have a decorative door beside the wall they look at;
the routes out leave 79 to 89 degrees round, and they turn by 80. A door or a breakable thing counts as no wall, so no exception
is needed. In a nook (half or more of all directions blocked nearer than 3 m), 15 on shipped maps: breakyard spawn_fqun5ibknc, breakyard spawn_y1j1ptg1p9, diamond_park spawn_1746, diamond_park spawn_1748, diamond_park spawn_1758, diamond_park spawn_1760, flatpack_depot spawn_634, hollowmere_manor spawn_126, hollowmere_manor spawn_151, hollowmere_manor spawn_158, ravenscroft_hall spawn_123, reactor spawn_065, serene_city spawn_425, st_johns spawn_2902, st_johns spawn_2903.

## 3. The two breakable things
dockside_depot `spawn_165` (crates at 2.8 m, 19 m free behind) and reactor `spawn_066` (computers at 2.8 m, 13 m behind) keep
their view, before and after those are broken.

## 4. At the border
No turned start looks out of the play area. Three on obsidian_orb look across a gap at a wall 20 to 40 m off, inside the map.

## 5. The start with no way free
phase0_arena `sp_upper_s` (a retired map): a wall at 1.5 m, at most 5 m of view in any direction. It stays as it is.

## 6. The same places
Diamond Park: Capture the Flag, 72 at once, three seeds; Deathmatch, 40 at once (4 look another way); Zombies, 12 players (none
came in at a turned start). Everyone at the same place with and without the rule, in the unit test. Starts made up for a full match
are never given a turn; none were made in these runs. Starts set by a script: the code isn't touched; not run.

**Squad spawns are not the same.** A squadmate is put behind a teammate by the way that teammate looks, a moment into play. In Team
Deathmatch with 40, the first differs by 24 cm, later ones more, and squadmates look the teammate's way, turned or not. That is
today's rule for squads; the first note's "squad starts are untouched" was too strong.
