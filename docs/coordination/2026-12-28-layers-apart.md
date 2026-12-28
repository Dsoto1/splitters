# KIT-LAYERS-APART: panes, signs and lines that change their order from far away

28 December 2026, lane A. **A task of its own, after the kits' landing.** The kits of this landing (railway, streets, yards, elevated line, station, hull,
bedroom, home) have the mend in them; the families below shipped earlier and wait.

**What one sees.** A pane, a line or a sign's border lies a few millimetres in front of its ground. Up close that is right. From far away the depth buffer
can't tell the two apart (one step is d² × 6e-7 m: 1.5 mm at 50 m, 6 mm at 100 m, 24 mm at 200 m; docs/LOOK.md, "Depth buffer"), so either face may win, and
which one changes as one moves. Found on the elevated train: from 126 m its windows stood black at night between lit doors.

**The mend.** `apart(mesh, need)` in `tools/content/kit/coplanar.mjs`, called on a finished mesh before `fill`: it moves each layer of the middle and the far
level out until it stands `need` off the one under it. The nearest level, sizes, boxes and triangle counts stay. `layerStep(size, level)`
says how much: 1.25 steps where the level is drawn furthest away.

**How far a level is drawn.** The game goes by the size on screen, not by the distances written with a family (`packages/client/src/game/propLod.ts`): a piece of
4 m keeps its nearest level to 60 m and its middle one to 150 m, and 15 % further while one walks away: 173 m, where a step is 18 mm. The first version of this page
and of the mend read the written distances (45 and 110 m, for instance), which is too near: it held to about 119 m. A test keeps the two rules together now.

**The steps.**

1. Great windows and the other church windows first (`kit.window.*`), then the crest and the rug, the rest by area.
2. Call `apart(m, layerStep(size, level))` in the generator, `node tools/content/kitprops.mjs`, and add the type to the list in `kitprops.test.mjs` ("no two layers are closer than the
   depth buffer tells apart").
3. Pictures at the middle and the far distance, by day and night, before and after: glass and leading move by up to 2 cm at the middle level. A thin
   piece is squeezed back into its size by `fill`, its layers with it.
4. Look at the cairns before mending them: theirs may be stones that lie against each other, not layers.

A gap of 0.0 is another fault: two faces in one plane (these are on the known list of the coplanar test). `apart` leaves them; they want an order by hand.

**Not moved:** the nearest level. Two millimetres hold to 58 m and it is drawn to 69 m: on the hull's lights and seams that may show in between, in lines of a pixel
or less. Bent skins (round straps, a throw over a bed) stay too: they want their millimetres in the generator.

**What is left** (`node tools/content/close-layers.mjs`, the first look of each family; what covers less than a pixel there is left out). "Middle" and "far" are
the second and third level of detail; a view through a scope keeps a nearer level for longer, so the same can show there sooner.

| Family | Level | Drawn from … to (m) | Needs (mm) | Closest (mm) | Pairs | They cover (m²) |
|---|---|---|---:|---:|---:|---:|
| `kit.library.rug` | middle | 58 … 173 | 19.6 | 2.0 | 9 | 47.35 |
| `kit.window.great_front` | middle | 60 … 173 | 19.6 | 4.0 | 258 | 45.36 |
| `kit.window.great` | middle | 60 … 173 | 19.6 | 4.0 | 244 | 27.25 |
| `kit.library.rug` | far | 150 … 200 | 26.4 | 2.0 | 3 | 23.29 |
| `kit.monument.cairn` | middle | 60 … 173 | 19.6 | 4.0 | 145 | 22.77 |
| `kit.sign.crest_floor` | middle | 53 … 173 | 19.6 | 2.0 | 170 | 20.19 |
| `kit.monument.cairn_arch` | middle | 60 … 173 | 19.6 | 4.0 | 119 | 19.78 |
| `kit.sign.crest_floor` | far | 150 … 200 | 26.4 | 2.0 | 100 | 19.32 |
| `kit.window.stained` | far | 150 … 200 | 26.4 | 4.0 | 18 | 19.04 |
| `kit.window.rose_arch` | middle | 60 … 173 | 19.6 | 5.0 | 83 | 18.08 |
| `kit.window.rose` | far | 150 … 200 | 26.4 | 4.0 | 24 | 11.77 |
| `kit.window.stained` | middle | 60 … 173 | 19.6 | 4.0 | 62 | 8.49 |
| `kit.appliance.freezer_upright` | middle | 44 … 168 | 18.6 | 2.0 | 37 | 8.37 |
| `kit.booth.guard_post` | middle | 60 … 173 | 19.6 | 4.0 | 109 | 8.33 |
| `kit.booth.guard_post` | far | 150 … 200 | 26.4 | 10.0 | 3 | 5.78 |
| `kit.window.rose` | middle | 57 … 173 | 19.6 | 4.0 | 66 | 5.32 |
| `kit.wall.fieldstone` | middle | 52 … 173 | 19.6 | 4.0 | 68 | 5.28 |
| `kit.roof.gable_swept` | middle | 60 … 173 | 19.6 | 2.0 | 23 | 5.15 |
| `kit.window.leaded_band` | far | 138 … 200 | 26.4 | 4.0 | 10 | 5.11 |
| `kit.school.wall` | middle | 43 … 164 | 17.8 | 4.0 | 25 | 4.77 |
| `kit.wall.pier_lamp` | middle | 37 … 142 | 13.3 | 4.0 | 46 | 4.66 |
| `kit.window.leaded_band` | middle | 41 … 159 | 16.7 | 4.0 | 12 | 4.64 |
| `kit.wall.pier` | middle | 29 … 110 | 7.9 | 4.0 | 42 | 4.51 |
| `kit.school.wall` | far | 143 … 200 | 26.4 | 4.0 | 9 | 3.98 |
| `kit.wall.panel_window` | middle | 60 … 173 | 19.6 | 2.0 | 9 | 3.72 |
| `kit.cabinet.closet_front_pair` | middle | 55 … 173 | 19.6 | 8.0 | 8 | 3.39 |
| `kit.sport.court_sand` | middle | 60 … 173 | 19.6 | 4.0 | 5 | 3.13 |
| `kit.console.panel` | middle | 34 … 131 | 11.3 | 1.8 | 11 | 2.91 |
| `kit.wall.fieldstone_short` | middle | 28 … 108 | 7.7 | 4.0 | 40 | 2.88 |
| `kit.wall.panel_window` | far | 150 … 200 | 26.4 | 3.0 | 3 | 2.59 |
| `kit.sign.crest_wall` | far | 80 … 200 | 26.4 | 5.0 | 19 | 2.58 |
| `kit.sign.crest_wall` | middle | 24 … 92 | 5.6 | 5.0 | 30 | 2.41 |
| `kit.window.leaded` | far | 91 … 200 | 26.4 | 4.0 | 6 | 2.19 |
| `kit.window.leaded` | middle | 27 … 105 | 7.3 | 4.0 | 8 | 1.91 |
| `kit.table.altar` | middle | 57 … 173 | 19.6 | 12.0 | 1 | 1.72 |
| `kit.shop.bakery_stand` | far | 140 … 200 | 26.4 | 0.0 | 2 | 1.62 |
| `kit.library.runner` | middle | 60 … 173 | 19.6 | 2.0 | 2 | 1.60 |
| `kit.sport.court_lines` | middle | 60 … 173 | 19.6 | 2.5 | 16 | 1.51 |
| `kit.school.desk_group` | middle | 37 … 142 | 13.4 | 2.0 | 5 | 1.47 |
| `kit.shop.bakery_stand` | middle | 42 … 161 | 17.1 | 0.0 | 9 | 1.41 |
| `kit.cabinet.closet_front` | middle | 30 … 117 | 9.0 | 8.0 | 1 | 1.36 |
| `kit.wall.fireplace` | middle | 60 … 173 | 19.6 | 3.0 | 2 | 1.13 |
| `kit.shop.serving_line` | middle | 51 … 173 | 19.6 | 2.0 | 4 | 1.09 |
| `kit.sport.court_lines` | far | 150 … 200 | 26.4 | 2.5 | 8 | 1.07 |
| `kit.shop.checkout` | middle | 34 … 130 | 11.1 | 2.0 | 3 | 0.86 |
| `kit.cabinet.sink_mirror` | middle | 28 … 108 | 7.8 | 1.0 | 4 | 0.75 |
| `kit.sign.honours` | middle | 36 … 138 | 12.6 | 2.0 | 2 | 0.71 |
| `kit.school.table` | middle | 47 … 173 | 19.6 | 3.0 | 3 | 0.69 |
| `kit.container.site_office` | middle | 60 … 173 | 19.6 | 4.0 | 11 | 0.62 |
| `kit.cabinet.mirror_wall` | middle | 20 … 200 | 26.4 | 4.0 | 1 | 0.51 |
| `kit.school.pictures` | middle | 53 … 173 | 19.6 | 2.0 | 4 | 0.50 |
| `kit.roof.gable_swept` | far | 150 … 200 | 26.4 | 2.0 | 2 | 0.42 |
| `kit.door.walk_in` | middle | 34 … 132 | 11.4 | 2.0 | 1 | 0.42 |
| `kit.school.table_group` | middle | 36 … 138 | 12.5 | 6.0 | 6 | 0.37 |
| `kit.cabinet.sink_mirror` | far | 94 … 200 | 26.4 | 2.0 | 1 | 0.32 |
| `kit.camp.cart` | middle | 60 … 173 | 19.6 | 12.0 | 3 | 0.31 |
| `kit.appliance.stove` | middle | 20 … 78 | 4.0 | 2.0 | 1 | 0.26 |
| `kit.board.pennants` | far | 150 … 200 | 26.4 | 0.0 | 4 | 0.25 |
| `kit.door.oak` | middle | 41 … 157 | 16.3 | 12.0 | 3 | 0.24 |
| `kit.door.oak_open` | middle | 48 … 173 | 19.6 | 12.0 | 3 | 0.24 |
| `kit.board.notice` | far | 140 … 200 | 26.4 | 10.0 | 4 | 0.24 |
| `kit.door.oak_ajar` | middle | 47 … 173 | 19.6 | 12.0 | 3 | 0.22 |
| `kit.door.oak_slim` | middle | 38 … 144 | 13.7 | 12.0 | 3 | 0.18 |
| `kit.door.oak_slim_open` | middle | 42 … 161 | 17.0 | 12.0 | 3 | 0.18 |
| `kit.door.oak_slim_open_pair` | middle | 42 … 161 | 17.0 | 12.0 | 3 | 0.18 |
| `kit.door.oak_slim_open_pair_left` | middle | 42 … 161 | 17.0 | 12.0 | 3 | 0.18 |
| `kit.stall.market` | middle | 53 … 173 | 19.6 | 0.0 | 2 | 0.17 |
| `kit.door.oak_slim_ajar` | middle | 41 … 157 | 16.2 | 12.0 | 3 | 0.16 |
| `kit.shop.bottle_return` | middle | 29 … 112 | 8.3 | 2.0 | 3 | 0.15 |
| `kit.fence.site_panel` | far | 150 … 200 | 26.4 | 19.5 | 2 | 0.15 |
| `kit.shop.produce_stand` | middle | 29 … 111 | 8.1 | 0.0 | 4 | 0.14 |
| `kit.fence.chainlink` | far | 150 … 200 | 26.4 | 19.5 | 2 | 0.13 |
| `kit.lamp.post_banner` | middle | 60 … 173 | 19.6 | 3.0 | 2 | 0.10 |
| `kit.sign.gateway` | middle | 60 … 173 | 19.6 | 5.0 | 2 | 0.10 |
| `kit.sport.hoop_wall` | middle | 60 … 173 | 19.6 | 2.0 | 2 | 0.09 |
| `kit.monument.bird` | middle | 29 … 111 | 8.2 | 6.0 | 1 | 0.09 |
| `kit.shop.awning` | middle | 45 … 172 | 19.6 | 12.5 | 2 | 0.09 |
| `kit.monument.marker` | middle | 20 … 74 | 3.6 | 3.0 | 4 | 0.08 |
| `kit.spool.cable` | middle | 27 … 104 | 7.2 | 4.0 | 2 | 0.07 |
| `kit.cabinet.trophy` | middle | 37 … 141 | 13.1 | 5.0 | 1 | 0.03 |

66 families, 80 levels.
