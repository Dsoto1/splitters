# KIT-LAYERS-APART: panes, signs and lines that change their order from far away

28 December 2026, lane A. **Done for every kit piece** (branch `wip/layers-apart-20261228`, after the kits' landing). This page says what was wrong, what the build does
now, what it can't do, and what is left.

**What one sees.** A pane, a line or a sign's border lies a few millimetres in front of its ground. Up close that is right. From far away the depth buffer can't tell the two
apart (one step is d² × 6e-7 m: 1.5 mm at 50 m, 6 mm at 100 m, 24 mm at 200 m; docs/LOOK.md, "Depth buffer"), so either face may win, and which one changes as one moves.
Found on the elevated train: from 126 m its windows stood black at night between lit doors.

**What the build does.** `layersApart` (`tools/content/kit/coplanar.mjs`), called by `tools/content/kitprops.mjs` on every finished middle and far level: where two layers are
too close for the distance the level is drawn to, it moves each layer out until it stands 1.25 steps off the one under it, and presses the piece back into its size where it
sticks out. The nearest level, sizes, collision boxes and triangle counts stay; a level that needs nothing stays as it was, byte for byte. New kits need nothing of their own.

It comes after a level's look was chosen (`farLook.mjs`), not inside the generators, as first planned: 40 of the 62 types ship a middle or far level that is recoloured or baked
from the nearest one, and moving layers before that choice changed it (the Honours Board's far level went from 32 to 50 triangles, over its budget). The kits of 28 December
(railway, streets, yards, elevated line, station, hull, bedroom, home) call `apart` in their generators as well; nothing is left for the build to do there.

**How far a level is drawn.** The game goes by the size on screen, not by the distances written with a family (`packages/client/src/game/propLod.ts`): a piece of 4 m keeps its
nearest level to 60 m and its middle one to 150 m, and 15 % further while one walks away: 173 m, where a step is 18 mm. A test keeps the two rules together.

**The test** (`kitprops.test.mjs`, "at the middle and the far level no two layers of any piece are closer …") looks at the finished levels of every look of every family.

**On top stays on top.** Moving layers never puts one behind another: of 19,273 pairs in all levels none changed its order (`turnedRound`, and the test "no layer goes behind
another when they are moved apart"). What the step can't know is a layer that was drawn behind by mistake. The gym's half-round window (`kit.roof.vault_bay`, `arch_end` and
`arch_end_colour`) was one: from outside its bars lay 1 mm behind the glass at every level, so up close they never showed, from far away in broken bits, and with the step not at
all. Now they stand 2 cm in front of the glass on both faces, and the far level draws them too (108 triangles, 60 before; budget raised to that). It has its own test. The rest
of what lies wholly behind something bigger, at any level, was read through once: boards under straps, tops under charts and cloths, the ground of a pane; all meant so.

**Corners stay closed.** A face that moves out takes the faces it shares an edge with along: their corners go with it, and pieces of one face in two colours move together. The
first version moved each face alone. A box then stood open at its edges by as much as its front had moved, up to 3 cm, and at 55 m one looked into a bakery stand through a slit
of one pixel (seen in the pictures of 28 December). 2,852 edges in 98 looks stood open; 18 are left in three, of 16 mm at most: a few squares of leaded glass and the foot of the
framed pictures' cards, where more planes meet than one corner can follow (`openEdges`, and the test "no edge between two faces opens when they are moved apart").

**From afar a field has a colour of its own place.** From 165 m the bakery stands' headers were pale grey, where the middle level shows them green or red: a few looks at a field for the far level's colour had met the white line painted along it. Each four-sided field of a far level is now compared with what the middle level shows in the same place (28 or 56 looks): where its colour is not the average of that, and is as good as nowhere there or beside a colour that clearly has the field, it gets the one that has half of it, else the average (`coloursLike` in tools/content/kit/farLook.mjs). Asked of all families, seen straight from four sides and from above in 14 patches across: patches whose colour neither level before has there or beside it, 6,311 before and 3,327 after, of 488,742; what is left is mostly stripes and small parts that one field stands for. 513 files changed, no triangle more but at two places: the bakery stands' back got its header as a field of its own, and the banded post marker, a black box from afar till now, has its base and bands (28 triangles of the 30 allowed). Stained glass keeps one colour from afar.

**The supplies and the hall joined** (34 pieces, wip/kit-supply-20261228 at ac43d589e): the same steps over all their levels. The hanging banner's cloth goes up to its bar at the far level too. The game's flame sits higher and a little larger on the wall torch (0.57 m, 0.48), the torch (1.18 m, 0.82) and the camp fire (0.14 m, 0.38), so that it covers the tip of the piece's own flame. The camp fire's effect is ragged and leaves gaps, so its own flame ends at 0.6 m now, not at 0.9 (`fire` in its generator); its size and its boxes stay.

**Inside the boxes.** What this work had moved outwards on the pipe junction, the bike rack and the bus stop's picture (3 to 6 mm at the nearest level) stood outside their collision boxes, where a shot goes through; it goes inwards now, or 1 mm out. The sill of the gym's window ended beyond the arc and stuck out through the roof's edge; it ends where the arc does. The roof's boards end at the gable: past it their underside showed as a thin broken line along the arc. A far level whose corrected colours would leave two colours in one plane (a court's crossing lines) keeps its own.

**What it looks like**, on High, the models before over the models after:

![Windows from 110 m](2026-12-28-layers-apart/windows-110.jpg)
![The gym's gable from 110 m, and from inside at 165 m](2026-12-28-layers-apart/gable.jpg)
![Bakery stands and others from behind, 165 m](2026-12-28-layers-apart/stands-165.jpg)

**What changed.** 358 of 1,269 model files with the mends below, 26 kB more in all. The two rugs are drawn in one plane at their lighter levels, each band round the next (24 and 10 triangles).

**Not moved.**

- The nearest level. Two millimetres hold to 58 m and it is drawn to 69 m: on lights and seams that may show in between, in lines of a pixel or less.
- Through a scope a nearer level is kept for longer (three times as far at 3×), so the same can show there from further away.
- Pieces too thin for more. Their layers are spread over the thickness they have, and hold to the metres in this table (`THIN` in the test):

| Piece (its worst look) | Level | Drawn from … to (m) | Needs (mm) | Closest (mm) | Holds to (m) | Pairs | They cover (m²) |
|---|---|---|---:|---:|---:|---:|---:|
| `kit.sign.crest_floor#purple` | middle | 53 … 173 | 17.9 | 3.0 | 71 | 170 | 20.19 |
| `kit.sign.crest_floor#purple` | far | 150 … 200 | 24.0 | 4.5 | 87 | 100 | 19.32 |
| `kit.cabinet.closet_front_pair#oak` | middle | 55 … 173 | 17.9 | 8.0 | 115 | 8 | 3.39 |
| `kit.sign.crest_wall#purple` | far | 80 … 200 | 24.0 | 22.5 | 194 | 12 | 1.72 |
| `kit.sport.court_lines#purple` | middle | 60 … 173 | 17.9 | 7.2 | 110 | 16 | 1.51 |
| `kit.cabinet.closet_front#oak` | middle | 30 … 117 | 8.2 | 8.0 | 115 | 1 | 1.36 |
| `kit.sport.court_lines#purple` | far | 150 … 200 | 24.0 | 7.3 | 111 | 8 | 1.07 |
| `kit.sign.honours#captain` | middle | 36 … 138 | 11.5 | 9.9 | 128 | 4 | 0.72 |
| `kit.school.pictures#officers` | middle | 53 … 173 | 17.9 | 10.2 | 130 | 3 | 0.45 |
| `kit.sign.gateway#parade_field` | middle | 60 … 173 | 17.9 | 12.8 | 146 | 2 | 0.10 |

Which of these thin pieces stand on a map where one looks from further than that? Only St. Jasper's has any (measured from all 3,211 places of its navmesh, eye at 1.6 m, on the
physics of a match; the drawn view may be narrower):

| Piece | Holds to (m) | On St. Jasper's | Seen from at most (m) |
|---|---:|---|---|
| `kit.sign.gateway` | 146 | 1, the parade field's | 298, from 419 lines of sight beyond 146 m |
| `kit.school.pictures` | 130 | 13; 11 can be seen from further, through doors and windows | 365 |
| `kit.sign.honours` | 128 | 3; 2 can be seen from further | 300 |
| `kit.sign.crest_floor` | 71 | 1 | 65: enough |
| `kit.sign.crest_wall` | 194 | 2 | 116: enough |
| `kit.sport.court_lines`, both closet fronts | 110, 115 | none on a game's map (one closet front on the coverage map) | |

What would still change there is a line or a border of the sign, 10 to 13 mm thick in a piece 7 to 12 cm deep, from beyond those distances. Making the pieces deeper would cure it
(a new size, so a decision of its own).

## Two faces in one plane: mended

Another fault, seen at any distance: two faces of different colours in one plane, on the nearest level too. A list of families that did it stood in the test since November
("Coplanar kit layers" in the queue; 39 at the end). In 26 of them it lies inside a solid, faces the ground or covers less than 10 cm² in one place. In the other 13, and in the
school's stacked chairs, it could be seen: at 524 places over all looks and levels. Each is mended in its generator by 3 to 8 mm; sizes and boxes stay:

- Bakery Stand: at its ends the pillars and baskets stand furthest out, then the rack, then the base (they shared one plane, 0.9 m² of it on the nearest level). Produce Stand:
  the slats' lines, the trays, the heap's top.
- Market Stall: the two poles end behind the canvas's gables. Framed Crate: the shaded edge round each panel stands off the tube.
- Pennants: the cord hangs in front of them. Notice Board: each sheet lies over the one before.
- Pipe Junction: its blocks and panel; the Valve's wheel; the Coolant Pipe's side lines.
- Rail Fence, Chainlink Fence and Gate, Bike Rack, Bus Stop, the School Cabinet's stacked chairs (far level), the panelled window's bars, the volleyball net's posts.
- From today's kits: the Locomotive's smokebox hinges and the land on the Light Globe.

The list is gone. The test "no piece shows two faces of different colours in one plane, near or far" looks at every finished level (`onePlane` in `kit/coplanar.mjs`; what lies
inside a solid or faces the ground doesn't count). Budgets of the lighter levels rose for two kinds: bakery 542 to 568 and 108 to 116 triangles, produce 110 to 112.

## Before (`node tools/content/close-layers.mjs`, the worst look of each family)

What covers less than a pixel at that distance is left out.

| Piece (its worst look) | Level | Drawn from … to (m) | Needs (mm) | Closest (mm) | Holds to (m) | Pairs | They cover (m²) |
|---|---|---|---:|---:|---:|---:|---:|
| `kit.window.great_front#figured` | middle | 60 … 173 | 17.9 | 3.0 | 71 | 367 | 123.38 |
| `kit.roof.vault_bay#arch_end` | middle | 60 … 173 | 17.9 | 1.0 | 41 | 84 | 43.70 |
| `kit.roof.vault_bay#arch_end` | far | 150 … 200 | 24.0 | 6.0 | 100 | 28 | 43.21 |
| `kit.window.great#stone` | middle | 60 … 173 | 17.9 | 4.0 | 82 | 244 | 27.25 |
| `kit.monument.cairn#fieldstone` | middle | 60 … 173 | 17.9 | 4.0 | 82 | 145 | 22.77 |
| `kit.sign.crest_floor#purple` | middle | 53 … 173 | 17.9 | 2.0 | 58 | 170 | 20.19 |
| `kit.monument.cairn_arch#fieldstone` | middle | 60 … 173 | 17.9 | 4.0 | 82 | 119 | 19.78 |
| `kit.sign.crest_floor#purple` | far | 150 … 200 | 24.0 | 2.0 | 58 | 100 | 19.32 |
| `kit.window.stained#blue` | far | 150 … 200 | 24.0 | 4.0 | 82 | 18 | 19.04 |
| `kit.window.rose_arch#blue` | middle | 60 … 173 | 17.9 | 5.0 | 91 | 83 | 18.08 |
| `kit.roof.truss_bay#gallery_front` | far | 150 … 200 | 24.0 | 5.0 | 91 | 1 | 17.32 |
| `kit.window.rose#blue` | far | 150 … 200 | 24.0 | 4.0 | 82 | 24 | 11.77 |
| `kit.roof.truss_bay#gallery_front` | middle | 60 … 173 | 17.9 | 5.0 | 91 | 34 | 9.84 |
| `kit.window.stained#shields` | middle | 60 … 173 | 17.9 | 2.0 | 58 | 60 | 8.58 |
| `kit.appliance.freezer_upright#white` | middle | 44 … 168 | 16.9 | 2.0 | 58 | 37 | 8.37 |
| `kit.booth.guard_post#lannon` | middle | 60 … 173 | 17.9 | 4.0 | 82 | 109 | 8.33 |
| `kit.booth.guard_post#lannon` | far | 150 … 200 | 24.0 | 10.0 | 129 | 3 | 5.78 |
| `kit.window.rose#blue` | middle | 57 … 173 | 17.9 | 4.0 | 82 | 66 | 5.32 |
| `kit.wall.fieldstone#fieldstone` | middle | 52 … 173 | 17.9 | 4.0 | 82 | 68 | 5.28 |
| `kit.school.table_group#chart` | middle | 36 … 138 | 11.4 | 2.0 | 58 | 33 | 4.86 |
| `kit.window.leaded_band#cream` | far | 138 … 200 | 24.0 | 4.0 | 82 | 6 | 4.71 |
| `kit.wall.pier_lamp#fieldstone` | middle | 37 … 142 | 12.1 | 4.0 | 82 | 46 | 4.66 |
| `kit.window.leaded_band#cream` | middle | 41 … 159 | 15.1 | 4.0 | 82 | 12 | 4.64 |
| `kit.wall.pier#fieldstone` | middle | 29 … 110 | 7.2 | 4.0 | 82 | 42 | 4.51 |
| `kit.roof.gable_swept#half_timber` | middle | 60 … 173 | 17.9 | 2.0 | 58 | 19 | 4.10 |
| `kit.school.wall#map` | far | 143 … 200 | 24.0 | 4.0 | 82 | 9 | 3.98 |
| `kit.wall.panel_window#window` | middle | 60 … 173 | 17.9 | 2.0 | 58 | 9 | 3.72 |
| `kit.cabinet.closet_front_pair#oak` | middle | 55 … 173 | 17.9 | 8.0 | 115 | 8 | 3.39 |
| `kit.room.cadet#lived_in` | middle | 60 … 173 | 17.9 | 8.0 | 115 | 8 | 3.39 |
| `kit.room.cadet_mirrored#lived_in` | middle | 60 … 173 | 17.9 | 8.0 | 115 | 8 | 3.39 |
| `kit.sport.court_sand#sand` | middle | 60 … 173 | 17.9 | 4.0 | 82 | 5 | 3.13 |
| `kit.console.panel#grey` | middle | 34 … 131 | 10.2 | 1.8 | 55 | 11 | 2.91 |
| `kit.wall.fieldstone_short#fieldstone` | middle | 28 … 108 | 7.0 | 4.0 | 82 | 40 | 2.88 |
| `kit.wall.fireplace#landscape` | middle | 60 … 173 | 17.9 | 2.0 | 58 | 13 | 2.65 |
| `kit.wall.panel_window#window` | far | 150 … 200 | 24.0 | 3.0 | 71 | 3 | 2.59 |
| `kit.sign.crest_wall#purple` | far | 80 … 200 | 24.0 | 5.0 | 91 | 19 | 2.58 |
| `kit.room.office#orders` | middle | 60 … 173 | 17.9 | 2.0 | 58 | 11 | 2.53 |
| `kit.sign.crest_wall#purple` | middle | 24 … 92 | 5.1 | 5.0 | 91 | 30 | 2.41 |
| `kit.window.leaded#stone` | far | 91 … 200 | 24.0 | 4.0 | 82 | 4 | 1.92 |
| `kit.window.leaded#stone` | middle | 27 … 105 | 6.6 | 4.0 | 82 | 8 | 1.91 |
| `kit.table.altar#green` | middle | 57 … 173 | 17.9 | 12.0 | 141 | 1 | 1.72 |
| `kit.shop.bakery_stand#oak` | far | 140 … 200 | 24.0 | 0.0 | 0 | 2 | 1.62 |
| `kit.library.runner#red` | middle | 60 … 173 | 17.9 | 2.0 | 58 | 2 | 1.60 |
| `kit.sport.court_lines#purple` | middle | 60 … 173 | 17.9 | 2.5 | 65 | 16 | 1.51 |
| `kit.room.sink_pair#white` | middle | 60 … 173 | 17.9 | 1.0 | 41 | 8 | 1.50 |
| `kit.school.desk_group#orders` | middle | 37 … 142 | 12.1 | 2.0 | 58 | 5 | 1.47 |
| `kit.cabinet.closet_front#oak` | middle | 30 … 117 | 8.2 | 8.0 | 115 | 1 | 1.36 |
| `kit.sport.fittings#diving_board` | middle | 60 … 173 | 17.9 | 2.0 | 58 | 1 | 1.36 |
| `kit.sport.fittings#diving_board` | far | 150 … 200 | 24.0 | 2.0 | 58 | 1 | 1.36 |
| `kit.school.cabinet#specimens` | far | 126 … 200 | 24.0 | 4.0 | 82 | 1 | 1.34 |
| `kit.shop.serving_line#steel` | middle | 51 … 173 | 17.9 | 2.0 | 58 | 4 | 1.09 |
| `kit.sport.court_lines#purple` | far | 150 … 200 | 24.0 | 2.5 | 65 | 8 | 1.07 |
| `kit.shop.bakery_stand#oak` | middle | 42 … 161 | 15.5 | 0.0 | 0 | 5 | 1.06 |
| `kit.shop.checkout#grey` | middle | 34 … 130 | 10.1 | 2.0 | 58 | 3 | 0.86 |
| `kit.cabinet.sink_mirror#white` | middle | 28 … 108 | 7.1 | 1.0 | 41 | 4 | 0.75 |
| `kit.sign.honours#bronze` | middle | 36 … 138 | 11.5 | 2.0 | 58 | 2 | 0.71 |
| `kit.school.table#lab_bench` | middle | 47 … 173 | 17.9 | 3.0 | 71 | 3 | 0.69 |
| `kit.library.rug#red` | middle | 58 … 173 | 17.9 | 2.0 | 58 | 1 | 0.67 |
| `kit.room.sink_pair#white` | far | 150 … 200 | 24.0 | 2.0 | 58 | 2 | 0.64 |
| `kit.room.office#orders` | far | 150 … 200 | 24.0 | 2.0 | 58 | 1 | 0.57 |
| `kit.sign.honours#officer` | far | 120 … 200 | 24.0 | 2.0 | 58 | 1 | 0.57 |
| `kit.crate.framed#orange` | middle | 24 … 91 | 5.0 | 0.0 | 0 | 19 | 0.52 |
| `kit.cabinet.mirror_wall#steel` | middle | 20 … 200 | 24.0 | 4.0 | 82 | 1 | 0.51 |
| `kit.school.pictures#officers` | middle | 53 … 173 | 17.9 | 2.0 | 58 | 4 | 0.50 |
| `kit.roof.ridge_bay#end` | far | 150 … 200 | 24.0 | 22.0 | 191 | 2 | 0.42 |
| `kit.roof.gable_swept#half_timber` | far | 150 … 200 | 24.0 | 2.0 | 58 | 2 | 0.42 |
| `kit.door.walk_in#steel` | middle | 34 … 132 | 10.4 | 2.0 | 58 | 1 | 0.42 |
| `kit.school.wall#portrait` | middle | 43 … 164 | 16.2 | 2.0 | 58 | 4 | 0.41 |
| `kit.school.pictures#scenes` | far | 150 … 200 | 24.0 | 2.0 | 58 | 3 | 0.37 |
| `kit.cabinet.sink_mirror#white` | far | 94 … 200 | 24.0 | 2.0 | 58 | 1 | 0.32 |
| `kit.camp.cart#oak` | middle | 60 … 173 | 17.9 | 12.0 | 141 | 3 | 0.31 |
| `kit.appliance.stove#white` | middle | 20 … 78 | 3.6 | 2.0 | 58 | 1 | 0.26 |
| `kit.board.pennants#school` | far | 150 … 200 | 24.0 | 0.0 | 0 | 4 | 0.25 |
| `kit.door.oak#oak` | middle | 41 … 157 | 14.8 | 12.0 | 141 | 3 | 0.24 |
| `kit.door.oak_open#oak` | middle | 48 … 173 | 17.9 | 12.0 | 141 | 3 | 0.24 |
| `kit.board.notice#oak` | far | 140 … 200 | 24.0 | 10.0 | 129 | 4 | 0.24 |
| `kit.door.oak_ajar#oak` | middle | 47 … 173 | 17.9 | 12.0 | 141 | 3 | 0.22 |
| `kit.door.oak_slim#oak` | middle | 38 … 144 | 12.4 | 12.0 | 141 | 3 | 0.18 |
| `kit.door.oak_slim_open#oak` | middle | 42 … 161 | 15.5 | 12.0 | 141 | 3 | 0.18 |
| `kit.door.oak_slim_open_pair#oak` | middle | 42 … 161 | 15.5 | 12.0 | 141 | 3 | 0.18 |
| `kit.stall.market#red` | middle | 53 … 173 | 17.9 | 0.0 | 0 | 2 | 0.17 |
| `kit.door.oak_slim_ajar#oak` | middle | 41 … 157 | 14.7 | 12.0 | 141 | 3 | 0.16 |
| `kit.shop.bottle_return#green` | middle | 29 … 112 | 7.5 | 2.0 | 58 | 3 | 0.15 |
| `kit.shop.produce_stand#mixed` | middle | 29 … 111 | 7.3 | 0.0 | 0 | 4 | 0.14 |
| `kit.fence.chainlink#galvanised` | far | 150 … 200 | 24.0 | 19.5 | 180 | 2 | 0.13 |
| `kit.sign.warning#wet_floor` | middle | 20 … 56 | 1.9 | 1.5 | 50 | 6 | 0.12 |
| `kit.container.site_office#red` | middle | 60 … 173 | 17.9 | 4.0 | 82 | 2 | 0.11 |
| `kit.lamp.post_banner#crimson` | middle | 60 … 173 | 17.9 | 3.0 | 71 | 2 | 0.10 |
| `kit.sign.gateway#parade_field` | middle | 60 … 173 | 17.9 | 5.0 | 91 | 2 | 0.10 |
| `kit.door.oak_slim_open_pair_left#glazed` | middle | 42 … 161 | 15.5 | 14.0 | 153 | 2 | 0.10 |
| `kit.door.painted#white` | middle | 41 … 157 | 14.8 | 14.0 | 153 | 2 | 0.10 |
| `kit.door.painted_open#white` | middle | 48 … 173 | 17.9 | 14.0 | 153 | 2 | 0.10 |
| `kit.sport.hoop_wall#white` | middle | 60 … 173 | 17.9 | 2.0 | 58 | 2 | 0.09 |
| `kit.monument.bird#bronze` | middle | 29 … 111 | 7.5 | 6.0 | 100 | 1 | 0.09 |
| `kit.shop.awning#red` | middle | 45 … 172 | 17.8 | 12.5 | 144 | 2 | 0.09 |
| `kit.monument.marker#black` | middle | 20 … 74 | 3.3 | 3.0 | 71 | 4 | 0.08 |
| `kit.shop.produce_stand#fruit` | far | 96 … 200 | 24.0 | 0.0 | 0 | 1 | 0.07 |
| `kit.spool.cable#wood` | middle | 27 … 104 | 6.5 | 4.0 | 82 | 2 | 0.07 |

77 families, 98 levels.

## Looked at again, 31 December 2026

Every kit piece at every level, now also faces under 10 cm² and layers closer than the depth buffer's step at the nearest level. 20 pieces at the places that measured worst, four pictures each a centimetre apart, near ones from 2.5 m and thin layers from as far as they are drawn (software Chromium, each piece by itself; no map was walked). All on High; on Low the notice board, hood, curtains, truss, coins, skip, guard frame, water barrier, cargo stack, rug and scanner.

- **Small faces in one plane** (cork notice, honours board, range hood, curtains, truss, oak doors, shopping cart, control cabinet, office, coins): 0.1 to 9 cm², nothing seen to change.
- **Thin layers at the nearest level** (town skip, high guard frame, water barrier, low cargo crate and cargo stack, framed pictures, gym gable, generator): nothing seen to change at 35 to 59 m.
- **Two that do change, left as they are:** the scanner's hazard strip, 1.5 mm off its beam, loses its stripes now and then from about 50 m (3 pixels high there); the library rug changes colours in patches from 58 m straight above, where nobody stands.
- **Not this:** a heap of coins has flickering specks at the edges of its stacks from near. One sees between its thin coins there; no two faces lie in one plane.
