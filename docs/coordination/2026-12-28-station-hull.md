# A station's hull and corridors, of our own

28 December 2026, lane A, St. Jasper's helper session, on `wip/kit-hull-20261228` (home pieces and SHOTS-PAST-PIECES are in it). For *Kenney and Quaternius out of the game*: the frames, walls, columns and floors of the station and laboratory maps. Built in-house in code (`tools/content/kit/hull.mjs`); nothing bought, downloaded or generated. Pieces only: no old id points at them and no map uses them yet.

**In short:** 30 pieces in three looks each (white, slate, graphite; the floor plate has two more with a dark strip). Each has the size of the old piece it can stand in for, with its front on the same side. The old ones stand 136 times on the maps. **Decided by the lead (28 December): the old window wall stays for now, the doorway and the globe are accepted** (section 2).

The lead's station machines (`kit.station.*`: consoles, tables, chair, chest, crate, canisters, skip) are a branch of their own; colours and lights are the same family.

## 1. The pieces

| Ours | In place of (placed today) | Size (w × h × d, m) | Shots meet | Triangles near / middle / far | The old piece, at any distance |
|---|---|---|---|---|---:|
| Airlock Frame, Open, `kit.hull.airlock` | `os_airlock_frame` (4 on 2) | 3.61 × 3.97 × 1.2 | concrete | 364 / 174 / 66 | 764 |
| Airlock, Shut, `kit.hull.airlock_shut` | `os_bulkhead` (none placed) | 3.61 × 3.97 × 1.2 | concrete | 688 / 274 / 74 | 1,752 |
| Airlock, Shut, with a Window, `kit.hull.airlock_window` | `os_bulkhead_window` (none placed) | 3.61 × 3.97 × 1.2 | glass | 858 / 348 / 104 | 1,872 |
| Airlock with a Gate of Light, `kit.hull.airlock_gate` | `os_laser_gate` (none placed) | 3.61 × 3.97 × 1.2 | concrete | 940 / 366 / 114 | 968 |
| Hull Section with Pipes, `kit.hull.section` | `os_wall_panel` (none placed) | 3.76 × 4 × 1.29 | glass | 862 / 412 / 92 | 960 |
| Station Column, `kit.hull.column` | `os_wall_column` (3 on 2) | 1.47 × 3.98 × 1.47 | concrete | 358 / 262 / 42 | 368 |
| Pipe Column, `kit.hull.column_pipes` | `sf_column_pipes` (11 on 3) | 0.88 × 5 × 0.88 | metal | 1,152 / 344 / 10 | 3,455 |
| Round Column, Full Height, `kit.hull.column_round` | `sf_column_round` (6 on 1) | 1 × 5 × 1 | concrete | 650 / 250 / 34 | 572 |
| Support Truss, `kit.hull.truss` | `os_truss` (4 on 2) | 3.3 × 4 × 3.3 | concrete | 672 / 192 / 144 | 312 |
| Frame Module, `kit.hull.frame_module` | `os_frame_module` (2 on 2) | 3 × 3 × 3 | concrete | 552 / 152 / 104 | 232 |
| Station Wall, Banded, `kit.hull.wall_banded` | `sf_wall_band_tall` (10 on 1) | 4 × 5 × 0.21 | cast iron | 102 / 54 / 50 | 16 |
| Station Wall, Cable Duct, `kit.hull.wall_ducts` | `sf_wall_cables_tall` (10 on 1) | 4 × 5 × 0.38 | cast iron | 414 / 126 / 60 | 1,066 |
| Station Wall, Panelled, `kit.hull.wall_panelled` | `sf_wall_plastic_tall` (10 on 1) | 4 × 5.02 × 0.77 | cast iron | 166 / 90 / 84 | 168 |
| Station Wall with Windows, `kit.hull.wall_window` | `sf_wall_window_tall` (11 on 1) | 4 × 5.02 × 0.77 | glass | 268 / 128 / 126 | 772 |
| Station Wall, Ribbed, `kit.hull.wall_ribbed` | `sf_wall_astra_tall` (11 on 1) | 4 × 5.01 × 1.21 | cast iron | 110 / 82 / 78 | 421 |
| Station Doorway, Full Height, `kit.hull.doorway` | `sf_doorway_a` (1 on 1) | 4.87 × 5.16 × 0.93 | sheet metal | 268 / 164 / 44 | 196 |
| Station Floor Plate, `kit.hull.floor_plate` | `sf_floor_squares` (3 on 1, and `sf_floor_center`, 1 on 1) | 4 × 0.01 × 4 | walked over or through, as before | 62 or 106 / 30 or 42 / 4 | 24 |
| Floor Ventilator, `kit.hull.floor_fan` | `sf_fan` (13 on 2) | 1.68 × 0.44 × 1.68 | concrete | 480 / 252 / 66 | 434 |
| Floor Light, `kit.hull.floor_light` | `sf_floor_light` (9 on 2) | 1.33 × 0.21 × 0.53 | light | 26 / 22 / 20 | 144 |
| Floor Vent, `kit.hull.floor_vent` | `sf_vent` (3 on 2) | 2 × 0.08 × 0.98 | walked over or through, as before | 102 / 74 / 46 | 328 |
| Floor Cables, `kit.hull.cables_floor` | `os_floor_cables` (5 on 3) | 1.92 × 0.16 × 2.1 | walked over or through, as before | 1,100 / 312 / 96 | 400 |
| Long Floor Cables, `kit.hull.cables_long` | `sf_cable_long` (3 on 2) | 1.56 × 0.13 × 5.74 | walked over or through, as before | 816 / 284 / 108 | 2,104 |
| Hanging Cables, `kit.hull.cables_hanging` | `sf_hanging_cables` (3 on 1) | 4 × 4.94 × 0.44 | walked over or through, as before | 996 / 340 / 142 | 2,082 |
| Round Platform, `kit.hull.platform_round` | `sf_round_platform` (none placed) | 5.99 × 0.17 × 5.99 | concrete | 688 / 304 / 152 | 720 |
| Floor Window, `kit.hull.floor_window` | `sf_glass_floor` (none placed) | 2.88 × 0.41 × 4 | glass | 184 / 64 / 52 | 460 |
| Globe of Light, `kit.hull.globe` | `os_holo_globe` (3 on 3) | 1.4 × 2.25 × 1.38 | concrete | 1,484 / 876 / 290 | 848 |
| Round Viewport, `kit.hull.viewport` | `os_viewport` (4 on 1) | 2.4 × 2.4 × 0.26 | walked over or through, as before | 598 / 308 / 98 | 920 |
| Station Wall, Low (1 m), `kit.hull.wall_low` | `sf_low_wall_plates` (2 on 1, and `sf_low_wall_triangles`, 2 on 1) | 4 × 1 × 0.2 | cast iron | 134 / 90 / 50 | 4 |
| Station Wall, Half Height (2 m), `kit.hull.wall_half` | `sf_low_wall_band` (1 on 1) | 4 × 2 × 0.2 | cast iron | 138 / 94 / 50 | 4 |
| Item Stand, `kit.hull.item_stand` | `sf_item_holder` (1 on 1) | 0.82 × 0.44 × 0.73 | concrete | 334 / 174 / 74 | 198 |

- **Lights** (the line round a column, along a wall, in a jamb, the bars of the gate, the globe) glow steadily and at every distance. Nothing blinks, turns or fades, so *Reduce flashing* has nothing to calm.
- **The gate of light stops nobody and hurts nobody,** like the old one: for that a map sets a zone.
- **The four closed walls are cast iron** (`cast_iron`): the old ones were concrete and stopped nearly every round. Ours do the same, and are hit with metal's mark and sound.
- **The columns, the airlocks and the open frames** are painted metal to look at and still concrete to a shot, as the old ones were: concrete lets a rifle through thin parts, cast iron doesn't. No surface looks like metal and stops like concrete; the lead's call whether one is wanted (`planks_as_concrete` is the same thing for wood).
- **No lettering, no numbers, no emblems.**

## 2. The same cover, the same steps

`tools/content/compare-pieces.mts --pairs … --table`, by the game's own rules. The floor plate, the vent and the cables collide with nobody, like the old ones, so they aren't in the table. Measured with the first look of each; all looks have the same shape and boxes. (Cast iron has the class `energy`, which nothing goes through.)

| old piece | ours | boxes | ground it takes | people | bots' ground | sight | shots | worst side | gaps | material | submachine gun | rifle | precision rifle | over a limit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| os airlock frame | `kit.hull.airlock` | 3 → 7 | 5.33 | −0 +0.01 | −0.64 +0.08 | −2.3 +0.2 | −2.2 +5 | 4.8 | 0.02 | concrete | 7.66 → 7.85 | 7.14 → 7.41 | 5.88 → 6.3 | bots' ground, gap |
| os bulkhead | `kit.hull.airlock_shut` | 1 → 9 | 8.67 | −1.5 +0 | −0 +2.52 | −1.9 +0 | −0.9 +2 | 4.8 | 0.02 | concrete | 11.2 → 11.31 | 9.62 → 11 | 7.82 → 7.59 | ground, bots' ground, gap |
| os bulkhead window | `kit.hull.airlock_window` | 31 → 18 | 7.34 | −0.28 +0.11 | −0.28 +0.24 | −1 +2.7 | −1.3 +2.9 | 4.8 | 0.02 | glass | 1.75 → 1.67 | 1.75 → 1.67 | 1.75 → 1.67 | ground, bots' ground, gap |
| os laser gate | `kit.hull.airlock_gate` | 3 → 7 | 6.53 | −0 +0.01 | same | −2 +3.2 | −0.7 +14.7 | 4.8 | 0.02 | concrete | 7.86 → 8.94 | 7.47 → 8.52 | 6.48 → 7.53 | gap |
| os wall panel | `kit.hull.section` | 18 → 20 | 7.69 | −0.17 +0.24 | −0.16 +0.08 | −0.3 +2.7 | −0.6 +4.7 | 3.4 | 0.01 | glass | 1.57 → 1.83 | 1.57 → 1.83 | 1.57 → 1.83 | ground, bots' ground, gap, rifle |
| os wall column | `kit.hull.column` | 11 → 16 | 4.76 | −0.54 +0.03 | −0 +3.44 | −5.4 +2.6 | −0.1 +16.1 | 0.3 | 0 | concrete | 3.66 → 4.23 | 3.57 → 4.1 | 3.17 → 3.87 | ground, bots' ground, rifle |
| sf column pipes | `kit.hull.column_pipes` | 1 → 1 | 2.62 | same | same | −0 +0.5 | −9.3 +5.4 | 15.1 | 0.08 | metal | 5.13 → 4.75 | 4.51 → 4.39 | 3.71 → 3.8 | gap |
| sf column round | `kit.hull.column_round` | 3 → 4 | 2.76 | −0.15 +0.04 | −0 +1.88 | −6.3 +0 | −0.5 +0.2 | 0.7 | 0 | concrete | 4.99 → 4.97 | 4.99 → 4.93 | 4.57 → 4.53 | ground, bots' ground |
| os truss | `kit.hull.truss` | 12 → 16 | 11.99 | −0 +0.32 | −0 +1.04 | −12.9 +0 | −4.4 +3 | 5.2 | 0 | concrete | 9.25 → 9.32 | 8.41 → 8.67 | 4.9 → 5.09 | ground, bots' ground |
| os frame module | `kit.hull.frame_module` | 16 → 16 | 11.65 | −0.23 +0.16 | −0.12 +0 | −16.9 +1.3 | −9.7 +11.5 | 12.1 | 0 | concrete | 5.95 → 6.11 | 5.41 → 5.4 | 3.19 → 2.81 | ground, bots' ground |
| sf wall band tall | `kit.hull.wall_banded` | 5 → 7 | 4.65 | same | same | −0 +1.1 | −0 +2.6 | 0 | 0 | concrete → cast iron | 12.38 → 12.76 | 12.37 → 12.76 | 12.37 → 12.76 | material |
| sf wall cables tall | `kit.hull.wall_ducts` | 7 → 9 | 4.4 | −0.22 +0 | same | −0.5 +1.1 | −0.2 +2.5 | 17.4 | 0 | concrete → cast iron | 12.42 → 12.8 | 12.16 → 12.8 | 11.49 → 12.8 | ground, material |
| sf wall plastic tall | `kit.hull.wall_panelled` | 10 → 17 | 4.9 | same | same | −0.1 +0.9 | −0 +3 | 60 | 0 | concrete → cast iron | 12.42 → 12.86 | 12.42 → 12.86 | 12.41 → 12.86 | worst side, material |
| sf wall window tall | `kit.hull.wall_window` | 24 → 22 | 4.77 | −0 +0.14 | same | −35 +1 | −35.6 +2.4 | 83.4 | 6.24 | glass | 9.76 → 0.33 | 9.76 → 0.3 | 9.76 → 0.3 | ground, shots, worst side, gap, rifle |
| sf wall astra tall | `kit.hull.wall_ribbed` | 24 → 28 | 5.98 | −0.15 +0.21 | −1.64 +0.28 | −0.9 +1.2 | −0.3 +2.5 | 6.1 | 0.01 | concrete → cast iron | 12.56 → 13.02 | 12.43 → 13.02 | 11.66 → 13.02 | ground, bots' ground, gap, material |
| sf doorway a | `kit.hull.doorway` | 20 → 15 | 6.47 | −0 +0.43 | −1.04 +0.2 | −2.6 +2.7 | −3.6 +4 | 5.1 | 0.35 | wood → **thin metal** | 12.66 → 14.13 | 4.06 → 13.36 | 3.73 → 11.28 | ground, bots' ground, gap, rifle, material |
| sf fan | `kit.hull.floor_fan` | 8 → 12 | 4.14 | −0.27 +0.14 | −0 +4.12 | −11.1 +0.7 | −0.5 +11.2 | 0.9 | 0 | concrete | 0.6 → 0.66 | 0.56 → 0.64 | 0.51 → 0.57 | ground, bots' ground |
| sf floor light | `kit.hull.floor_light` | 3 → 2 | 0 | same | same | −1.6 +2.1 | −1.5 +27.4 | 12.2 | 0 | energy | 0.16 → 0.2 | 0.16 → 0.2 | 0.16 → 0.2 | rifle |
| sf round platform | `kit.hull.platform_round` | 9 → 18 | 0 | same | same | −5.2 +2.3 | −0.9 +16.8 | 2.6 | 0 | concrete | 0.89 → 1.02 | 0.88 → 1 | 0.88 → 0.82 | – |
| sf glass floor | `kit.hull.floor_window` | 7 → 8 | 17.25 | −0 +0.01 | same | −5.9 +8.4 | −0.6 +17.1 | 4.4 | 0 | glass | 1.12 → 1.4 | 1.12 → 1.4 | 1.12 → 1.4 | rifle |
| os holo globe | `kit.hull.globe` | 11 → 12 | 4.3 | −0.42 +0.02 | −0 +3.96 | −57 +1.2 | −50.6 +2.1 | 54.8 | 0.63 | concrete | 1.67 → 0.87 | 1.58 → 0.82 | 1.19 → 0.55 | ground, bots' ground, shots, worst side, gap, rifle |
| sf low wall plates | `kit.hull.wall_low` | 1 → 22 | 4.43 | same | same | −0.4 +0 | −0 +5.2 | 0 | 0 | metal → cast iron | 2.37 → 2.5 | 2.37 → 2.5 | 2.37 → 2.5 | material |
| sf low wall triangles | `kit.hull.wall_low` | 1 → 22 | 4.43 | same | same | −0.4 +0 | −0 +5.2 | 0 | 0 | concrete → cast iron | 2.37 → 2.5 | 2.37 → 2.5 | 2.37 → 2.5 | material |
| sf low wall band | `kit.hull.wall_half` | 1 → 22 | 4.43 | −0.02 +0 | same | −0.5 +0 | −0 +4.9 | 0 | 0 | concrete → cast iron | 4.82 → 5.11 | 4.82 → 5.11 | 4.82 → 5.11 | material |
| sf item holder | `kit.hull.item_stand` | 3 → 10 | 1.53 | −0.16 +0 | −0 +2.4 | −11.7 +3 | −6 +28.5 | 10.7 | 0 | concrete | 0.22 → 0.26 | 0.19 → 0.23 | 0.09 → 0.15 | ground, bots' ground, rifle |
| sf railing 4 | `kit.fence.stair_rail` ×1.12 | 1 → 31 | 4.58 | −0.46 +0 | same | seen through | −59.5 +167.3 | 76 | 0 | concrete → **thin metal** | 0.27 → 0.24 | 0.01 → 0.13 | 0.01 → 0.12 | ground, shots, worst side, rifle, material |

**What needs a word before a swap:**

- **The window wall has no panes.** The old one's panes stopped every round and hid from bots, while a player looked through. Our kit has no see-through material, so ours is an opening with bars and a few painted glints: one sees and shoots through it, nobody climbs through. That is another wall in a fight. It stands 11 times in Creature Lab. **Decided:** the old one stays for now; when Creature Lab gets its own rework, our frame goes in with one of MapMaker's glass blocks behind it.
- **The doorway is metal and was wood.** A rifle's rounds went through the old jambs nearly a metre thick; ours stops them. One stands in Creature Lab. **Decided:** accepted as it is.
- **The globe is drawn in thin lines.** The old one was a solid ball that hid a head and stopped rounds; one sees and shoots past ours, and only the stand gives cover. That was the order (a see-through globe). Three are placed.
- **Bots' ground.** Bots come closer to our round and eight-sided bodies (columns, shut airlock, fan, globe), up to 4 m² more. They lose 1.6 m² at the ribbed wall and 1 m² at the doorway. The ways round each placed piece are to be walked at the swap.
- **The round viewport hangs too deep in Halcyon Station's walls.** All four old ones stand out of the wall by 4 cm only, so their pane is inside it today and one
  sees a ring round bare wall. Ours has its pane 9 cm behind its front and would look the same there. At the swap the four want to come 10 cm further out.
- **The gate, the round column's sides, the fan, the floor light:** a few more shots strike ours, because our boxes hold what is drawn.

**Mended after measuring:** the round platform's turned boxes had cost bots 12.9 m² of its rim (their map finds no floor on turned boxes); it has straight ones now and is within every limit.

**What the boxes hold.** `node tools/content/outside-boxes.mjs hull`: every piece within the test's limit, but the globe, whose light nobody can hit (in the test's list with that word).

## 3. No sun through the pieces

`docs/coordination/2026-12-27-camp-kit/leaks.mjs`, cm² on average over 24 directions of the sun; in brackets before I closed seams.

| Piece | Average | Worst direction |
|---|---:|---:|
| `kit.hull.airlock` | 15 | 48 |
| `kit.hull.airlock_shut` | 14 | 46 |
| `kit.hull.airlock_window` | 16 | 49 |
| `kit.hull.airlock_gate` | 24 | 58 |
| `kit.hull.section` | 71 (456) | 207 |
| `kit.hull.column` | 105 (444) | 145 |
| `kit.hull.column_pipes` | 188 (1010) | 341 |
| `kit.hull.column_round` | 144 (438) | 274 |
| `kit.hull.truss` | 66 | 173 |
| `kit.hull.frame_module` | 39 (181) | 80 |
| `kit.hull.wall_banded` | 8 (150) | 61 |
| `kit.hull.wall_ducts` | 8 (258) | 48 |
| `kit.hull.wall_panelled` | 7 (383) | 49 |
| `kit.hull.wall_window` | 100 (280) | 822 |
| `kit.hull.wall_ribbed` | 2 (170) | 11 |
| `kit.hull.doorway` | 13 | 34 |
| `kit.hull.floor_plate` | 0 | 0 |
| `kit.hull.floor_fan` | 1 (301) | 3 |
| `kit.hull.floor_light` | 0 | 0 |
| `kit.hull.floor_vent` | 0 (96) | 2 |
| `kit.hull.cables_floor` | 8 | 35 |
| `kit.hull.cables_long` | 29 | 129 |
| `kit.hull.cables_hanging` | 83 | 263 |
| `kit.hull.platform_round` | 134 (888) | 136 |
| `kit.hull.floor_window` | 26 | 38 |
| `kit.hull.globe` | 36 | 67 |
| `kit.hull.viewport` | 46 | 135 |
| `kit.hull.wall_low` | 40 | 175 |
| `kit.hull.wall_half` | 28 | 144 |
| `kit.hull.item_stand` | 33 | 54 |

This also found two real holes: the pipes of the pipe column and of the hull section had no tops, so one looked into them from above. They are closed. What is left are slim parts near each other (pipes in their cage, bars, cables, collars), whose shadows shrink apart.

## 4. The pictures

In every picture the old piece stands at the left, then ours.

- [First group, High and Low](2026-12-28-station-hull/sheet-first-group.jpg) and [second group](2026-12-28-station-hull/sheet-second-group.jpg)
- [Each piece at its three levels of detail](2026-12-28-station-hull/sheet-levels.jpg), beside the old one, which has only one. All three are taken from the same spot, to compare them: the lighter levels were forced in my picture studio, not in the game. In a match the middle level comes at 20 to 60 m and the far one at 60 to 150 m, by the piece's size on the screen (`propLod.ts`)
- [From behind and from above](2026-12-28-station-hull/sheet-back-above.jpg)

![First group](2026-12-28-station-hull/sheet-first-group.jpg)

![Second group](2026-12-28-station-hull/sheet-second-group.jpg)

**Looked at:** both groups and the leftovers on High and Low from the front, from behind, at 15 m and from above; the three levels on High; the palette pictures in MapMaker. What the pictures changed:

- The cable duct and the hanging cables are open at the back now, as the old ones are.
- The gate's lights were thin lines that vanished against white; they are bars of light now, redder.
- The pipe column's pipes were too slim for its cage.
- The viewport faced the wrong way, and its far level had no back.
- The far level of the white pipe column was a black box, and the floor plate with a strip lost the strip.
- On Low the painted plates have no grain, like every piece there.

## 5. The leftovers

Four more on the lead's word (06:05 UTC), the last four rows of the table in section 1: a round viewport, one low wall in two heights and an item stand.

![The leftovers](2026-12-28-station-hull/sheet-leftovers.jpg)

- **The viewport** has its front at +z, like the old one (four hang in Halcyon Station, so turned); its pane is dark with a few pale painted points, dimmer than the old one's bright squares.
- **Railing:** no new piece. Our iron stair rail (`kit.fence.stair_rail`) at 1.12 of its size has the length of `sf_railing_4` (three in Creature Lab). It is 1.12 m high instead of 0.86, and its bars are closer: a shot through it meets iron more often. The table's last row; in a swap the scale goes into the alias.
- **Left to Creature Lab's own rework,** no pieces: the wide stair (1) and the five floor markings. The slot vent on Iron Tide (`sf_vent_wide`, 1) can take our floor vent, smaller.

The rest of the two groups (floor plates, corners, broken walls, ramps, doors) stands on no map.

## 6. What was checked

- The kit's tests (sizes, budgets, three levels each lighter than the last, own seeds, lights lit at every level, no two faces of different colour in one plane), the box test, the collision and surface tests, MapMaker's palette, the retired pieces and all content tests: 526 tests in 57 files, all pass; typecheck too.
- `pnpm content:rebuild` and the content check after it: OK.
- Section 2's table and section 3's leaks on the final shapes.

**Not tried:** the whole unit suite and the browser flows (GitHub's check, when the lead sends it), a match, a phone, a real graphics card, the pieces on a map.
