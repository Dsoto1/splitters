# KIT-LAYERS-APART: panes, signs and lines that change their order from far away

28 December 2026, lane A. **A task of its own, after the kits' landing.** The kits of this landing (railway, streets, yards, elevated line, station, hull,
bedroom, home) have the mend in them; the families below shipped earlier and wait.

**What one sees.** A pane, a line or a sign's border lies a few millimetres in front of its ground. Up close that is right. From far away the depth buffer
can't tell the two apart (one step is d² × 6e-7 m: 1.5 mm at 50 m, 6 mm at 100 m, 24 mm at 200 m; docs/LOOK.md, "Depth buffer"), so either face may win, and
which one changes as one moves. Found on the elevated train: from 126 m its windows stood black at night between lit doors.

**The mend.** `apart(mesh, need)` in `tools/content/kit/coplanar.mjs`, called on a finished mesh before `fill`: it moves each layer of the middle and the far
level out until it stands `need` off the one under it. The nearest level, sizes, boxes and triangle counts stay. Each kit has its own two distances (`APART`): 1.2
steps and a little at the end of the level's range.

**The steps.**

1. Great windows and the other church windows first (`kit.window.*`), then the crest and the rug, the rest by area.
2. Call `apart` in the generator, `node tools/content/kitprops.mjs`, and add the type to the list in `kitprops.test.mjs` ("no two layers are closer than the
   depth buffer tells apart").
3. Pictures at the middle and the far distance, by day and night, before and after: glass and leading move by up to 1 cm at the middle level.
4. Look at the cairns before mending them: theirs may be stones that lie against each other, not layers.

A gap of 0.0 is another fault: two faces in one plane (these are on the known list of the coplanar test). `apart` leaves them; they want an order by hand.

**What is left** (`node tools/content/close-layers.mjs`, the first look of each family; what covers less than a pixel there is left out). "Middle" and "far" are
the second and third level of detail; a view through a scope keeps a nearer level for longer, so the same can show there sooner.

| Family | Level | Drawn from … to (m) | Needs (mm) | Closest (mm) | Pairs | They cover (m²) |
|---|---|---|---:|---:|---:|---:|
| `kit.window.great_front` | middle | 40 … 110 | 8.7 | 4.0 | 297 | 46.52 |
| `kit.window.great` | middle | 40 … 110 | 8.7 | 4.0 | 338 | 29.86 |
| `kit.library.rug` | far | 50 … 120 | 10.4 | 2.0 | 3 | 23.29 |
| `kit.monument.cairn` | middle | 25 … 90 | 5.8 | 4.0 | 148 | 22.89 |
| `kit.sign.crest_floor` | far | 45 … 120 | 10.4 | 2.0 | 179 | 22.13 |
| `kit.monument.cairn_arch` | middle | 25 … 90 | 5.8 | 4.0 | 120 | 19.80 |
| `kit.window.stained` | far | 70 … 140 | 14.1 | 4.0 | 18 | 19.04 |
| `kit.window.rose_arch` | middle | 40 … 110 | 8.7 | 5.0 | 83 | 16.32 |
| `kit.window.rose` | far | 70 … 140 | 14.1 | 4.0 | 28 | 12.00 |
| `kit.booth.guard_post` | middle | 28 … 90 | 5.8 | 4.0 | 148 | 9.53 |
| `kit.booth.guard_post` | far | 90 … 180 | 23.3 | 10.0 | 3 | 5.78 |
| `kit.window.leaded_band` | far | 70 … 140 | 14.1 | 4.0 | 6 | 4.71 |
| `kit.school.wall` | far | 45 … 120 | 10.4 | 4.0 | 16 | 4.16 |
| `kit.sport.court_sand` | middle | 40 … 120 | 10.4 | 4.0 | 5 | 3.13 |
| `kit.sign.crest_wall` | far | 40 … 120 | 10.4 | 5.0 | 27 | 2.86 |
| `kit.wall.panel_window` | far | 50 … 120 | 10.4 | 3.0 | 2 | 2.50 |
| `kit.sport.court_lines` | middle | 45 … 120 | 10.4 | 2.5 | 34 | 2.03 |
| `kit.window.leaded` | far | 70 … 140 | 14.1 | 4.0 | 4 | 1.92 |
| `kit.console.panel` | middle | 20 … 55 | 2.2 | 1.8 | 6 | 1.66 |
| `kit.shop.bakery_stand` | far | 60 … 120 | 10.4 | 0.0 | 2 | 1.62 |
| `kit.shop.bakery_stand` | middle | 22 … 60 | 2.6 | 0.0 | 9 | 1.41 |
| `kit.sport.court_lines` | far | 120 … 200 | 28.8 | 2.5 | 8 | 1.07 |
| `kit.shop.checkout` | middle | 20 … 55 | 2.2 | 2.0 | 3 | 0.86 |
| `kit.container.site_office` | middle | 30 … 90 | 5.8 | 4.0 | 17 | 0.57 |
| `kit.sign.clock_face` | far | 70 … 140 | 14.1 | 4.0 | 12 | 0.57 |
| `kit.sign.gateway` | middle | 30 … 90 | 5.8 | 5.0 | 24 | 0.53 |
| `kit.cabinet.mirror_wall` | middle | 12 … 120 | 10.4 | 4.0 | 1 | 0.51 |
| `kit.roof.gable_swept` | middle | 40 … 110 | 8.7 | 2.0 | 4 | 0.47 |
| `kit.roof.gable_swept` | far | 110 … 200 | 28.8 | 2.0 | 2 | 0.42 |
| `kit.cabinet.sink_mirror` | far | 35 … 120 | 10.4 | 2.0 | 1 | 0.32 |
| `kit.board.pennants` | far | 35 … 120 | 10.4 | 0.0 | 4 | 0.25 |
| `kit.sport.hoop_wall` | middle | 25 … 70 | 3.5 | 2.0 | 8 | 0.25 |
| `kit.board.notice` | far | 45 … 120 | 10.4 | 10.0 | 4 | 0.24 |
| `kit.sport.volleyball_net` | far | 70 … 140 | 14.1 | 2.0 | 4 | 0.18 |
| `kit.stall.market` | middle | 14 … 40 | 1.2 | 0.0 | 2 | 0.17 |
| `kit.lamp.post_banner` | middle | 20 … 70 | 3.5 | 3.0 | 6 | 0.17 |
| `kit.shop.produce_stand` | middle | 18 … 50 | 1.8 | 0.0 | 4 | 0.14 |
| `kit.pipe.junction` | middle | 22 … 60 | 2.6 | 0.0 | 8 | 0.08 |
| `kit.camp.frame` | far | 45 … 120 | 10.4 | 3.0 | 2 | 0.06 |
| `kit.container.shipping` | middle | 30 … 90 | 5.8 | 4.0 | 2 | 0.03 |
| `kit.container.shipping_40` | middle | 30 … 90 | 5.8 | 4.0 | 2 | 0.03 |
| `kit.container.dry_58` | middle | 30 … 90 | 5.8 | 4.0 | 2 | 0.03 |
| `kit.container.dry_57` | middle | 30 … 90 | 5.8 | 4.0 | 2 | 0.03 |
| `kit.container.dry_50` | middle | 30 … 90 | 5.8 | 4.0 | 2 | 0.03 |
| `kit.fence.rail` | middle | 14 … 45 | 1.5 | 0.0 | 6 | 0.03 |

41 families, 45 levels.
