# CRADLE-5 · how a mapmaker's own structures can receive look D through MapMaker

22 Dec 2026 · the cradle5-routes helper (lane A). Evidence only: nothing is built into the product, no style is
switched on, no map format number is taken, no file under `maps/` is touched or opened. Every fixture is a plain
wall, room, pier or terrace tile on a new empty map made in MapMaker. Nothing here is about, or meant for, any
particular map.

Look D = jade frieze (`core.jade_band`), damp foot, cornice: three kinds of trim a style gives a building.

- **Builds** (section 9): plain main `104c7b02d`; the lost-edits fix `d170c5b58`; main with throwaway picture styles,
  where look D is the style `proto_g3_j3` and `proto_g3_j0` is the same look with no trim.
- **Rendering:** software (SwiftShader, Playwright Chromium). Hardware is not measured.
- **Checks:** 188 in the browser, in 12 final runs on the three builds: all pass (and 60 notes). 8 headless result
  files beside them. Every one is in `results.json` with its build; the earlier runs that failed on script faults
  are listed there and in section 11.
- The tool-change options and the review request are in `REVIEW.md`.

## 1. The answer

| Kind of own structure | Takes D today? | How | What is missing |
|---|---|---|---|
| Room drawn with the Build tool | **Yes, in full.** 2 × 1 bays: 48 pieces (12 frieze, 24 damp, 12 cornice), the same in MapMaker's view and in the played map | Change style (C) on the building, or the theme's style. Stored with the building, so every linked copy wears it | A style that gives `frieze`, `damp` and `cornice`: no shipped style does. A style of your own cannot carry them |
| Structure made in the Structure Designer, kept in My structures, placed | **Yes, in full.** Two storeys of 2 × 1 bays: 60 (24, 24, 12). A storey with its own style takes that style's trim: upper storey plain 36, ground storey plain 24 | The same; Storey styles rows on the card | The same. The designer keeps props and lights only: a free block drawn in it is lost on Save (section 2) |
| Free-standing wall drawn with the Build tool (closes no room) | **Partly.** 8 m: 12 pieces. Frieze on both faces (4), damp foot on the outline's face only (8), no cornice | The same | Damp on the other face; any coping |
| Own set piece saved from free blocks (a "fixed piece") | **No.** 0 pieces in D, in a shipped trim style on the copy, under a theme whose style gives trim, and in the played map | Nothing. A finish reaches whole parts only (section 3) | Any route at all (REVIEW.md, F1) |
| Own set piece of kit tiles (terrace, stair) and props | **No.** 0 pieces. Paint, a style and Materials do not change the kit's fixed finishes either | Nothing | Bands on kit tiles: nothing planned. Finishes: REVIEW.md, F5 |
| A building saved together with anything else as one set piece | **No.** It becomes 19 plain blocks, 0 pieces. (One building saved alone stays a building and keeps its 32) | – | A structure that carries its own extra blocks |
| A building after Explode | **No.** 18 ordinary blocks stay, its 32 pieces go | – | – |
| A D building after "Save as my style…" | **No.** 48 before, 0 after | – | Trim kept in a style of your own (REVIEW.md, F2) |

## 2. A · which kinds of own structure take trim

**The code that decides it.** Trim is never a part and never stored. `setPieceTrim`
(packages/shared/src/map/setPieces.ts:621) starts with `const b = def.building; if (!b) return [];` (:622-623). The
trim comes from the copy's own style when it has one, else from the storey's, else from the building's (`trimOf`,
:625-628), as the `building.trim` section of that style. `expandSetPieces` asks for it only `if (def.building && …)`
(:771). `buildingTrim` (packages/shared/src/editor/buildingTrim.ts:205) lays the pieces from the building's derived
walls, outline and roofed bays. The drawn-only boxes go into `buildMapDecor` and never into `buildMapGeometry`
(packages/shared/src/map/geometry.ts:1085, :693, :698).

| | In MapMaker's view | In the played map (Play test) | Script, build |
|---|---|---|---|
| A1 room 2 × 1 bays, drawn by pointer, Change style to D by a click | 48 = 12 frieze, 24 damp, 12 cornice | 48, the same by kind | a1-kinds, g3 |
| the same room in the plain style / in the theme's style | 0 / 0 | – | a1-kinds, g3 |
| a room of 1 × 1 bay in D | 32 = 8, 16, 8 | 32 | a1-kinds, g3 |
| A2 designed structure, two storeys of 2 × 1 bays, D, placed from My structures | 60 = 24, 24, 12 | 60 | a2-designer, g3 |
| free-standing Build-tool wall, two bay edges | 12 = 4 frieze, 8 damp | 12 | a1-kinds, c1-standin, g3 |
| A3 four free blocks saved as a set piece, the copy in D | 0 | 0 | a1-kinds, c1-standin, g3 |
| A3 the same piece in Medieval Village on the copy; under the theme Imperial Arena | 0; 0 | 0 | b1, main and the fix build |
| A4 own piece of `jungle.terrace`, `jungle.terrace_stair` and a crate | 0 | 0 | b2-kit-tiles, main |
| A5 a building and one free block saved as one piece, the copy in D | 0 (19 block parts, no building data) | 0 | a1-kinds, g3 |
| A5 one building alone, "Save as set piece…" | stays a building (building data kept) | – | a1-kinds, g3 |
| A5 "Explode to tiles" on a D building | 18 blocks stay, 32 pieces go; Undo brings both back | – | a1-kinds, g3 |

- **A2, building data.** The saved structure has `building` (two storeys, its style D) and `things: [prop]`; 32 parts;
  it is in My structures; a placed copy holds nothing of its own (`pack` empty). Toast: "Saved Neutral house · rev 1 ·
  in My structures · 1 gameplay piece left out (they stay on the map)".
- **A5, mixtures.** A designed structure carries props and lights only: `designedStructure`
  (packages/shared/src/editor/structureDesign.ts:226) keeps those as `things` and counts the rest as left out (:251);
  the designer's list says "1 gameplay piece (spawns, pickups, doors…) stay on the map: Save leaves it out" (:380) for
  the free block. **The sentence is wrong: the block is not on the map afterwards.** The played map of that run holds
  33 things: 31 blocks, as many as the structure has block parts, its one prop and the map's spawn. Lane A has this
  as DESIGNER-LEFTOUT (the lead's notes); its fix on `wip/fix-own-looks` refuses such a thing as it is placed in the
  designer. Not on main, not tried here.
  A selection that holds a building and anything else saves "as its parts"
  (packages/client/src/editor/setPieceTools.ts:1035-1036): 19 block parts, family `custom`, no building data.
- **The trim is drawn only.** In the Play test of a1-kinds the played map carries 92 trim pieces, and none of them is
  among the 70 boxes the game builds its level from. Three rays shot at the D room's south wall, at the frieze
  (3.25 m up), at the cornice cap (3.95 m) and at the damp foot (0.3 m), each meet the building's own block 4.000 m
  away: the trim standing 1 to 21 cm in front of it stops nothing.
- **Which face of a free-standing wall gets the damp:** the one that looks out of the bay the wall belongs to (the
  storey's outline, buildingTrim.ts:306). On that face the frieze runs over the end posts too (4.06 m on a 4 m edge);
  on the other face it runs between them (2.8 m). In a1-kinds that was the wall's north face, in c1-standin its south
  face (h2; sheet 1, panels 4 and 5; sheet 6).
- Pictures: sheet 1 (Play test, Medium as set; MapMaker's view for the last panel).

## 3. B · every way a finish reaches a part of a fixed piece

Fixture: four free blocks, 2 × 4 × 0.5 m each (plaster, tint `#d9d4c8`), saved with "Save as set piece…" as "Neutral
wall" (family `custom`, 4 block parts; the dialog: "4 blocks · 1 × 1 cells, 1 level(s) · 0 ports · mirrors · its
materials stay as they are"), placed twice. **Run on both builds: main `104c7b02d` and the lost-edits fix `d170c5b58`.
41 checks pass on each, 0 fail, and every check has the same outcome and the same data on both (ids aside).** No
difference between the builds was seen on any route.

| Route | What is stored | What shows | Undo / Redo | Save, reload, Open | Export, Import | Play test |
|---|---|---|---|---|---|---|
| Paint on one copy's part ("this surface only") | `overrides.paint["1"] = {material, tint}` on that copy | the whole block, every face, foot to top | pass | pass | pass | jade from the south, from the north, at 0.3 m and at 3.7 m; surface kind struck: stone |
| "Use style role" (Stone) on the piece | the map's definition: `role: stone` on all 4 parts. The library's version keeps plaster | every copy: the theme's or the copy's style's stone; paint on one part still wins | pass | pass | pass | – |
| then the Style row on one copy (Medieval Village) | `pack` on the copy | that copy: castle stone on all four parts | pass | pass | pass | – |
| then the map's theme (Imperial Arena) | the theme | unstyled copy: limestone on its unpainted parts; the styled copy keeps its style | pass | pass | pass | – |
| A copy's Materials (Stone: red brick) | `overrides.roles.stone` on the copy | its three unpainted parts brick; the other copy untouched | pass | pass | pass | brick; surface kind: brick |
| "Make option" (part 3, "Band"), then Off on one copy | definition: option `band: on/off`, part 3 `when {band: on}`; copy: `overrides.options.band = off` | that copy has 3 parts, the other 4 | pass | pass | pass | nothing drawn and nothing to hit where the part is off |
| "Save as my style…" | `lookDefs`: `my_neutral_own` with `id`, `displayName`, `roles` only (10 roles); the copy's `pack` | a second copy set to it shows the same stone; paint on one part does not travel | – | pass | pass | brick on both |

- **Always the whole part.** A block is one material on every face (`BlockEntity`, packages/shared/src/map/schema.ts:629;
  `structurePaintTarget` gives a block part no slot, packages/shared/src/editor/paintTargets.ts:75). Paint on a part is
  one `{material, tint}` for the block. A role, a copy's Materials and a style of your own change the role's material.
  An option switches a part on or off; it does not change a finish.
- **Banding part of a face without cutting the block: no way.** No per-face or partial paint; no decal among the
  things a map can hold (schema.ts entity kinds); a material repeats over the whole block (the jade band: 8 rows on a
  4 m block, sheet 3). The only bands MapMaker draws on part of a wall are a style's trim on a building and the frame
  of a doorway cut in a block.
- **Export:** format 79, 1 definition, 2 copies, 1 style of your own, 20,586 bytes; no trim in the file.
- **How "Save as my style…" words it:** "The style Neutral wall shows now (Imperial Arena, with your paint across
  it), kept in this browser under My styles. It fits any building or set piece; paint on single parts stays with this
  piece."

### The limit of the routes that edit the piece: one more copy from the palette (both builds)

"Use style role" and "Make option" change the map's version of the piece. The browser's library (My set pieces) keeps
the version first saved. Placing one more copy from the palette puts the library's version back into the map:
`placeSetPiece` (packages/client/src/editor/setPieceTools.ts:274-294) takes it whenever the two differ (:284), on main
and on the fix build alike. For a structure `placeStructure` does not (:349).

| | main `104c7b02d` | the lost-edits fix `d170c5b58` |
|---|---|---|
| Before: parts with the role / options in the map's version | 4 of 4 / 1 | 4 of 4 / 1 |
| Toast on placing the third copy | "Placed Neutral wall; this map's copy of it now matches your library's" | the same |
| After: parts with the role / options | **0 of 4 / 0** | **0 of 4 / 0** |
| What every copy shows | plain plaster again; a copy's stored "off" now names an option the piece does not offer (a validation warning) | the same |
| One Undo | the edited version is back | the same |
| The palette card of the piece | "Export…", "Delete from my pieces"; no "Save to my pieces" | the same |
| Workaround that worked | "Delete from my pieces", then "Save to my pieces" (the map's version goes to the library); a copy placed after that keeps role and option | the same |

The table is from b1 (both routes, then the third copy). b3-third-copy repeats it for "Use style role" alone with
pictures, on both builds (5 checks pass on each): two limestone walls before, three plaster walls after (sheet 4).

So a maker who edits a piece on the map and then places it again loses the edit on every copy, with one toast line to
say so. MapMaker has no direct "save this map's version to my pieces" while the library holds the piece.

Lane A has this as OWN-PIECE-PLACE (the lead's notes, QUEUE): a fix is built on `wip/fix-own-piece-place`
(`4af11248e`), which keeps the map's version and offers "Use your library's version" beside it. It is not on main
and was not tried here. Both builds measured here still have the limit.

### Kit tiles (B, last part; main)

Fixture: Temple Terrace (`jungle.terrace`), Terrace Stair (`jungle.terrace_stair`) and a crate, saved as "Neutral
terrace" (tile, tile, prop; "2 tiles, 1 prop · 2 × 2 cells, 2 level(s) · 8 ports · turns only · its materials stay as
they are"), placed twice.

- **Which surfaces paint reaches: none that shows.** Of the terrace's 10 drawn boxes 9 carry a fixed finish (mossy
  stone, carved stone, moss); the one that follows paint is the floor slab at −0.5 to 0 m, under the terrace. All 39
  of the stair's drawn boxes are fixed (h3, h5, headless). A box's own finish wins when it is drawn
  (packages/client/src/mapMeshes.ts:582-583). The whole Jungle kit is like this: of the 784 drawn boxes of its 32
  tiles, 752 are fixed, and the 32 that follow paint are floor slabs (h3).
- **Paint is stored all the same, and the status line says it shows.** A click on the terrace top with "this surface
  only": the status line reads "Pillars, cover & steps · Temple Terrace · Neutral terrace (set piece, part 1) ·
  Structure theme Prototype: Prototype Orange ✓ → Style: none → Your paint: none"; history changes;
  `overrides.paint["0"].solids = jade band`. The next click on the south face reads "Your paint: Jade Stepped Band ✓"
  and overwrites the same slot with brick: top and face share the slot `solids`. The Paint tool asks only for the
  face's slot, not for the box's own finish (`structurePaintTarget`, paintTargets.ts:51-70; `boxSlots` in
  packages/shared/src/editor/paintLayers.ts:38-44 knows the difference).
- **Nothing changes in the picture.** Before any paint against after six paints, Select tool in hand: 8 of 15,750
  pixels on the terrace top, 0 of 18,375 on the south face, 0 of 30,000 on the stair (b2-diff). After the copy's Style
  row was set to Imperial Arena: 4, 0 and 0. The yellow tint seen right after a click is the Paint tool's pointer
  highlight (sheet 5).
- The card of this piece has no Materials rows and no "Use style role" rows (it has no roles and no block parts).
- A click aimed at the crate painted the terrace behind it. Props are refused by rule ("Prop: its own model, not
  paintable", paintTargets.ts:59, :76 and :85); the refusal line itself was not seen in the browser.
- Play test: 0 trim pieces; rays at the terrace top, face and base and at the stair's tread and cheek meet mossy stone
  and carved stone.

## 4. C · the per-part stand-in for D on a neutral fixed wall

Made on the neutral copy only, to show why it is no equivalent. **It is not a recommendation for any map.**

Each of the wall's four blocks is cut at 0.6 and 3.0 m: a foot 0 to 0.6 m in the damp band's darkest shade
(`#b49864` over the look's ochre), the body, a jade band block 3.0 to 3.5 m, a limestone coping block 3.5 to 4.0 m.
The room's stand-in cuts its ten upright blocks the same way and adds four coping blocks standing proud.

| Fixture (same size, same stops) | Solid blocks | Collision boxes | Drawn-only pieces |
|---|---|---|---|
| Wall, Build tool, D | 4 | 4 | 12 (4 frieze, 8 damp) |
| Wall, fixed piece, plain | 4 | 4 | 0 |
| Wall, fixed piece, stand-in | **16 (+12)** | **16 (+12)** | 0 |
| Room 2 × 1 bays, Build tool, D | 20 | 20 | 40 (10 frieze, 20 damp, 10 cornice) |
| Room, fixed piece, plain | 20 | 20 | 0 |
| Room, fixed piece, stand-in | **44 (+24)** | **44 (+24)** | 0 |

(Counts in MapMaker's view by c1-standin; collision boxes from the exported map as played, `buildMapGeometry`, by
h6-collision. The room here has one bay edge open, so 40 pieces, not 48.)

**Every difference found**

Seen on the 8 m wall at 6 m and 18 m from both sides (sheet 6), on the room (sheets 7 and 8),
and read from the exported fixture map (h6, h10):

1. **Solid blocks.** Every cut is one more solid block and one more collision box: +12 on the wall, +24 on the room.
   Real D adds none: its pieces are drawn only.
2. **Parts to keep.** The piece has 16 parts instead of 4 (44 instead of 20). Each is painted, given a role and re-cut
   by hand when the wall changes.
3. **The band.** Real: 3 cm proud of the face, running over the end posts and round a room's corners. Stand-in: a
   block of the wall's own thickness, flush with it, ending where the block ends.
   **Its pattern.** A block's pattern is laid from the map's zero, in height and along the wall; a style's frieze is
   laid from its own foot and its own start (`texFoot`, buildingTrim.ts:57-61; setPieces.ts:645). Seen in a Play
   test (sheet 9, panel 5): a band block with its foot at 3.25 m shows the tips of one row under the feet of the
   next; one that starts 0.3 m off the 0.5 m grid begins and ends with a cut motif. The stand-in here has its band
   at 3.0 m and starts on the grid, so its motifs are whole.
4. **The foot.** Real: 1.2 cm proud, dark to 0.42 m, then three thin steps to the wall's colour at 0.6 m
   (`TRIM.damp`, buildingTrim.ts:118). Stand-in: one shade, one hard line at 0.6 m, flush.
5. **The top.** Real D gives a free-standing wall no coping at all, and a room a cornice in two pieces that stand 10
   and 21 cm proud and 4 cm over the roof's edge (buildingTrim.ts:388-389). Stand-in: a limestone block that takes the
   wall's top 0.5 m, flush.
6. **Which faces.** Real D on a free-standing wall: frieze on both faces, damp on one. On a room: frieze outside and
   inside, damp and cornice outside only. Stand-in: a block is one material all round, so foot, band and coping show
   on both faces, on the wall's ends and on its top. Indoors the stand-in room has a dark foot stripe along
   every inner wall and a jade block on each post; real D has no damp indoors.
7. **The style.** Real D comes and goes with the style, and its damp and cornice follow the copy's Materials
   (section 5). In the stand-in the band and the foot are fixed materials on parts. Headless, on the exported map
   (h10): in the plain style the Build-tool wall has 0 pieces and the stand-in keeps band, foot and coping; in
   Medieval Village the stand-in's body turns to castle stone and its coping to oak, and the jade band and the ochre
   foot stay on it.
8. **At 18 m** both read as a wall with a green band and a darker foot. The foot's hard line still shows; the steps
   of the real damp do not.
9. **The fixtures themselves differ** in two things that are not D: the Build-tool wall has limestone end posts
   (0.6 m), the fixed walls are four plain blocks; and the Build-tool wall's blocks are 3.4 m long, the fixed wall's
   2 m.

Not compared: shadows cast by the extra blocks, and how the two light at night.

## 5. D · what real D needs to reach any structure today

- **No shipped style gives it.** `content/styles/*.json` on main: no file holds `frieze`, `damp` or `salt`. Four
  styles give trim at all: collegiate (course, plinth, skirting, sills, cornice, pilasters), imperial (the same and
  lintels), medieval (course, plinth, skirting, sills), urban (course, skirting, sills, lintels, cornice). The kinds
  exist in code (`TRIM_KINDS`, buildingTrim.ts:38). MapMaker has no switch for a kind: a style's file decides.
- **A style of your own is roles only.** `SetPieceLookDef` = `id`, `displayName`, `roles` (schema.ts:1349);
  `lookAsPack` passes no `building` section (setPieces.ts:81). MAPMAKER_DRESS.md:79-80 lists it as left out.
- **So a D building loses its trim when it is switched to a saved style.** Tried: "Save as my style…" on the D room:
  the building's style becomes `my_neutral_d_copy`, 48 pieces before, 0 after; Undo brings the 48 back (a1-kinds, g3).
  The dialog says the saved style is "the style Building shows now". The same holds on main for shipped styles: a
  room in Imperial Arena 24 → 0, Collegiate Gothic 24 → 0, Urban 18 → 0, Medieval Village 12 → 0 (h7, headless).
  (This is by design of a saved style, and not the fault OWN-LOOKS, where a building loses a style of your own when
  another piece is deleted.)
- **A storey with its own style** takes that style's trim (setPieces.ts:625-628). Two storeys in D: 60. Level 1 plain:
  36 (12 frieze, 24 damp: the upper frieze and the cornice go with its style). Ground storey plain: 24 (12 frieze, 12
  cornice: the damp foot belongs to the ground storey's style). Undo: 60 (a2-designer, g3; Play test pictures, sheet 2).
- **Change style on a building** is stored with the building (`building.style`), not on the copy (`pack` stays
  empty): `dressBuildingCommand`, packages/shared/src/editor/buildTool.ts:211-229, "so every linked copy wears them".
  Tried with one copy; not tried with two linked copies.
- **A copy's Materials on top of D** (Stone: red brick, Trim: quay granite): the 24 damp pieces follow Stone (brick,
  in the damp's four shades), the 12 cornice pieces follow Trim (granite), the 12 frieze pieces stay jade: the frieze
  names a material, damp and cornice name roles. Two Undo steps put it back (a1-kinds, g3; sheet 2).

## 6. E · the way without any tool change, and what it cannot make

The Build tool draws on a 4 m bay grid, and the Structure Designer builds with the same tool. Its Parts tab offers
41 cards and no number field: 8 parts (room, floor, wall, ceiling, roof, erase, steps, hole), 13 openings, 6 stairs,
6 deck heights, 5 kinds of seats and 3 post looks. The tool's state is a part, an opening kind, a stair kind, a post
look, a deck height and a seats kind (packages/client/src/editor/editorParts.ts:73): no size and no angle. All of
this was tried in D on a new map (e1-build-limits, g3; sheet 9).

| What hand-made block structures use | With the Build tool | Shown by |
|---|---|---|
| A free-standing wall that closes no room | **Yes.** One bay edge: a wall 2.8 × 4 × 0.5 m between two posts 0.6 × 4.14 × 0.6 m ("A wall standing on its own · a small structure of its own"). In D: 6 pieces (2 frieze, 4 damp): damp on one face, no coping | tried |
| A wall anywhere, of any length | **No.** Whole bay edges only. Pointed at (−13.3, −30.9), the wall is made along the grid line z = −32, from x = −16 to −12 | tried |
| A wall thinner or thicker than 0.5 m | **No.** `BUILD_WALL = 0.5` (packages/shared/src/editor/buildingShapes.ts:21); a building's edge holds a style, an anchor and a door, no size (packages/shared/src/map/schema.ts:1500). 13 walls made: all 0.5 m, posts 0.6 m | tried; rule |
| A wall lower or taller than the kit's | **Only** 4 m, 3.5 m under a slab (packages/shared/src/editor/building.ts:881), a half wall (cap at 1.1 to 1.18 m, building.ts:36; its posts 1.32 m) and a railing (posts 1.22 m). A half wall and a railing take 0 pieces in D (`NO_TRIM`, buildingTrim.ts:135) | tried; rule |
| Heights off the storey grid | Storeys stand on whole levels of 4 m (schema.ts:1574). A plinth of 0.25 to 1.5 m in 0.25 m steps raises a whole building (schema.ts:1649): tried at 0.5 m, the room (with a door) keeps its 52 pieces and the damp's line stays 0.6 m over the ground (pieces from −0.52 to 0.6 m; walls from 0.5 m). A deck: 0.5 to 3 m in 0.5 m steps (schema.ts:1548) | tried; rule |
| A pier and a flat span between two piers | **Only as a roofed bay.** A ceiling over two bays on four posts: a slab 8 × 0.5 × 4 m at 3.5 m with the flat roof's parapet on it, posts 0.5 or 0.6 m square and 3.5 m tall. No beam, no span narrower than a bay, no other height. 0 pieces in D | tried |
| Steps and terraces | Stairs climb one storey (six kinds, schema.ts:1508). A deck is a floor on thin legs (0.2 m), railed. Steps to a deck are solid: risers 0.25 m high and 0.5 m deep across the bay, 2 m a flight at most (`STEPS_MAX_RISE`, building.ts:1393). Seats are four solid rows across a bay, 1 m deep, each 0.5 m higher (0.5 to 2 m). No solid terrace of a free height or depth. All of them: 0 pieces in D | tried |
| Blocks turned 45° or leaning | **No.** A building's blocks are made with yaw 0 (buildingShapes.ts:35) and a copy turns by quarter turns (`Rotation`, schema.ts:188). R took the room from rotation 0 to 1 and its 52 pieces with it. No pitch or roll | tried; rule |
| Openings of free sizes | **No.** 13 cards (`BUILD_OPENINGS`, packages/shared/src/editor/buildTool.ts:37): 12 kinds and "Leave open", each with its own size, in the middle of a bay edge or at a bay corner over two bays. Wide opening and Window row on one bay: "Too wide for one bay: put it at a bay corner (it then spans two bays)" | tried |

What D does at an opening, seen on the way: a doorway splits the damp foot (8 damp pieces on the bay instead of 4); an
archway splits the frieze (4 pieces instead of 2). In a Play test (sheet 9, panel 3) the archway reaches up into the
frieze and leaves a stub of it at each post, and the round arch's ring of stones stands in front of the frieze. Both
are for the G3 pictures to judge.

A free block can be any size from 0.05 m, turned to any angle and tilted up to 45° (`BlockEntity`, schema.ts:629), and
its doorways take a free place and width. That is why hand-made structures use blocks, and none of it takes trim.

One more thing seen, for lane A to judge: after the ceiling on four posts was made, MapMaker's validation list held
"the map's set piece local.building_15: parts[10] (block): its corner at [-0.25, -4.25] (up to 3.50 m) is outside the
footprint". It was there before the plinth was set and before the turn. `local.building_15` is the fifteenth
structure of the run, the ceiling on posts; by its numbers the part is one of the two 0.5 m posts put down with the
Post part, centred on the bay's outer corner and so 0.25 m outside. Not looked into further.

## 7. F · the tool changes (described, not built)

The short form, the recommendation, the alternatives, the owner's decisions and the GPT review request are in
`REVIEW.md`. The detail per option:

| | Code it touches | Tests and pictures it needs |
|---|---|---|
| **F1** a wall mark on a block of your own set piece | The part: `SetPieceBlockPart` (packages/shared/src/map/schema.ts:1406) gains a field. The trim: `setPieceTrim` stops at "no building data" (packages/shared/src/map/setPieces.ts:622-623) and `expand` asks only for buildings (:771): both need a second branch. The bands: `buildingTrim` (packages/shared/src/editor/buildingTrim.ts:205) lays them from a derived building, so a builder for one block's face is new. MapMaker: a row on the piece's card (packages/client/src/editor/setPieceDefEdit.ts) and a command beside `useStyleRoleCommand` (packages/shared/src/editor/setPieceAuthor.ts:86). The number: `MAP_FORMAT_VERSION` (packages/shared/src/map/mapKeys.ts:11) | Unit: pieces by kind for a marked block, for each outside face, on a turned and a mirrored copy, with a copy's own style and Materials; `buildMapGeometry` the same with and without the mark; the cap. Save, Export and Import keep the mark; an older build refuses the file. A MapMaker flow: mark, Undo, Redo, Play test. Pictures: top-down, 6 m, 18 m, from inside under a roof (no line of sun), High, Medium and Low |
| **F2** trim kept in a style of your own | `SetPieceLookDef` (schema.ts:1349) gains `building`; `lookAsPack` (setPieces.ts:81) passes it on; `saveLookCommand` (packages/shared/src/editor/myLooks.ts:143) copies it from the style worn. b) a Trim panel in My styles | Unit: "Save as my style…" on a room keeps its pieces (today 48 → 0; in the shipped styles 24, 24, 18 and 12 → 0); a storey's own saved style; Export and Import; an older build refuses. Pictures: the room before and after saving |
| **F3** a style switch alone | one file in `content/styles/`, then `pnpm content:rebuild` | The style's own look pictures (the G3 item's). If an existing style: every shipped map that wears it, looked at again |
| **F4** fixed blocks turned into building walls | a recogniser from blocks to bays, edges and storeys (new); the reverse exists (`pieces.explode`) | Unit: only blocks on bay lines, 0.5 m thick and storey-high convert; `buildMapGeometry` unchanged by the conversion. Everything else must be refused with its reason |
| **F5** kit finishes that follow the style, off by default | The kit's boxes carry their finish in code (packages/shared/src/map/packTilesJungle.ts; a box's own `surface` wins, packages/client/src/mapMeshes.ts:582-583): each fixed box gets a paint slot with today's finish as its default, kit by kit; a switch on the tile or the piece | Unit and pictures: every tile of the kit unchanged with the switch off (the all-maps test, the map tour); each tile once with it on |
| **F6** to **F8** (REVIEW.md), and **F9**: the library's version must not replace an edited piece unasked (lane A's OWN-PIECE-PLACE, already under way) | F6 the "Save as my style…" dialog's note (packages/client/src/editor/setPieceTools.ts:1175); F7 `structurePaintTarget` (packages/shared/src/editor/paintTargets.ts:51-87) asks `boxSlots` (packages/shared/src/editor/paintLayers.ts:38-44); F8 `buildingTrim`'s outline and damp for a wall with open ground on both sides (:306, :371); F9 `placeSetPiece` (packages/client/src/editor/setPieceTools.ts:274-294) | F6 a dialog test; F7 a unit test of the refusal and of the status line; F8 pictures of a free wall in each of the four shipped trim styles, before and after; F9 OWN-PIECE-PLACE's own tests and `editorpieces` |

Three facts checked for it here:

- **A stored mark needs a format number.** Today's loader was given a map with an unknown key on a block part of an
  own set piece, on a style of your own in `lookDefs` and on a free block: it loads with 0 errors and all three keys
  are gone, so the next Save writes the map without them. The same file under format 80 is refused: "map format v80
  is newer than this game supports (v79)" (h8, headless, main; `MAP_FORMAT_VERSION = 79`, mapKeys.ts:11).
- **"The same code that dresses a building's walls" does not take a lone block.** `buildingTrim` reads walls by their
  rule and storey address in a derived building, the storey's outline and its roofed bays, and lays boxes along the
  two grid directions only (buildingTrim.ts:205-232, :306, :371, :388).
- **Counts.** A building's trim is capped at 2,048 pieces (`MAX_TRIM_PIECES`, buildingTrim.ts:132) and a played map
  at 16,384 (`MAX_PLAYED_TRIM`, setPieces.ts:611). The 2 × 1 room takes 8 pieces a bay edge (2 frieze, 4 damp, 2
  cornice); a wall face marked under F1 would take about 7 (1, 4, 2).

## 8. G · the neutral fixtures compared outdoors and indoors

Three rooms of 2 × 1 bays with one bay edge open to the south, in a row on one map: the Build-tool room in D; the same
room exploded and saved as a set piece, its copy in D (plain); and that piece with the stand-in. Pictured in a Play
test from the same stops: 6 m and 18 m south of the face, and inside twice (looking west along the room, and at the
north wall). High: sheet 7. Low: sheet 8. The three walls of section 4 on High: sheet 6 (6 m, 18 m, the other face).

| | Build-tool room in D | Fixed piece, plain | Fixed piece, stand-in |
|---|---|---|---|
| Solid blocks / collision boxes | 20 / 20 | 20 / 20 | 44 / 44 |
| Drawn-only pieces | 40 | 0 | 0 |
| 6 m outside | Jade band over wall and posts, 3 cm proud; a cornice in two steps over the walled bay; a damp foot that fades in steps. Over the open bay edge there is no cornice and the roof slab's pale edge shows | Ochre walls, limestone posts, the roof slab's pale edge across the whole front. Nothing else | Band, foot and coping, all flush. A hard line at the foot. The coping is a flat strip with no overhang. Band and foot blocks sit on the posts too |
| 18 m outside | Band, cornice and darker foot all still read | A plain box | Close to D at this distance: a band and a darker foot. No shadow line under a cornice |
| Inside | The frieze runs under the ceiling on every inner wall. No damp foot and no cornice indoors | Plain walls | The band shows indoors too, and so does the foot: a dark stripe along every inner wall, and a jade block on top of each post. The blocks are one material all round |
| High against Low | The same 40 pieces, as crisp on Low. Low has no shadows and less grass; the room is as bright inside as outside | The same | The same |

Seen in the pictures, beyond the comparison:

- **No line of sun indoors** at the D room's wall heads from either inside stop on High (the fault TRIM-SUN-SLIT,
  fixed on main `104c7b02d`). Two stops, one time of day: not a systematic check.
- **Real D at an open bay edge:** the cornice and the outer frieze stop at the opening, and the roof slab's pale edge
  shows there (10 cornice pieces, not 12). For the G3 pictures to judge, not this item.
- **The inner frieze's pattern is cut by a few centimetres** where its two pieces meet at the bay joint of the long
  wall (seen from 3.2 m on High, enlarged). Also for G3.
- The camera is the player's own eye in the Play test, 1.62 m over what the player stands on: at 1.47 m outdoors
  (a new map's ground lies at −0.15 m) and at 1.62 m on the room's floor. The far pictures are cut to their middle on
  the sheets; the raw pictures are whole.

## 9. Builds, commands, how the fixtures were made

| Name in results.json | Commit | Served from | Port |
|---|---|---|---|
| `main` | `104c7b02d` (built by the session) | `/home/user/splitters/packages/client` | 4821 |
| `own-fix` | `d170c5b58` (the lost-edits fix: the commit of lane A's lead, built in this container by the editor-reliability helper; differs from main in `piecesFor` and in `placeSetPiece`'s order) | `/home/user/wt/own/packages/client` | 4822 |
| `g3` | `104c7b02d` plus 19 throwaway styles `proto_g3_*` in the generated set-piece table, uncommitted (built by the g3-rooms helper) | `/home/user/wt/g3/packages/client` | 4820 |

The D style used: `proto_g3_j3` = stone `core.plaster` `#e8c078`, trim `core.pbr_limestone`, and
`building.trim: { frieze: { material: core.jade_band }, damp: { role: stone }, cornice: { role: trim } }`.

```
# servers (light; no lock)
cd <served from> && pnpm exec vite preview --port <port> --strictPort --host 127.0.0.1
# browser runs: one at a time, each through the shared lock (the scripts are scripts/*.txt here; drop the .txt)
export CHROMIUM=/opt/pw-browsers/chromium
BUILD=main    CLIENT=http://127.0.0.1:4821 /home/user/bin/heavy node b1-fixed-finishes.mjs
BUILD=own-fix CLIENT=http://127.0.0.1:4822 /home/user/bin/heavy node b1-fixed-finishes.mjs
BUILD=main    CLIENT=http://127.0.0.1:4821 /home/user/bin/heavy node b3-third-copy.mjs      # and own-fix on 4822
BUILD=main    CLIENT=http://127.0.0.1:4821 /home/user/bin/heavy node b2-kit-tiles.mjs
python3 b2-diff.py <raw dir> main b2-diff-main.json
BUILD=g3 CLIENT=http://127.0.0.1:4820 /home/user/bin/heavy node a1-kinds.mjs
BUILD=g3 CLIENT=http://127.0.0.1:4820 /home/user/bin/heavy node a2-designer.mjs
BUILD=g3 CLIENT=http://127.0.0.1:4820 /home/user/bin/heavy node e1-build-limits.mjs
BUILD=g3 CLIENT=http://127.0.0.1:4820 GRAPHICS=high SHOTS=walls /home/user/bin/heavy node c1-standin.mjs
BUILD=g3 CLIENT=http://127.0.0.1:4820 GRAPHICS=high SHOTS=rooms /home/user/bin/heavy node g1-pictures.mjs
BUILD=g3 CLIENT=http://127.0.0.1:4820 GRAPHICS=high SHOTS=roomStandin /home/user/bin/heavy node g1-pictures.mjs   # see below
BUILD=g3 CLIENT=http://127.0.0.1:4820 GRAPHICS=low  SHOTS=rooms /home/user/bin/heavy node g1-pictures.mjs
# headless (no browser, no lock; Node 22)
node --experimental-transform-types --no-warnings h1-headless.mts h1-headless.json      # also h2 to h5, h7 to h9
node --experimental-transform-types --no-warnings h6-collision.mts <raw dir>/c1-g3-map.json <fixture ids> h6-collision.json
node --experimental-transform-types --no-warnings h10-standin-style.mts <raw dir>/c1-g3-map.json <fixture ids> h10-standin-style.json
node --experimental-transform-types --no-warnings h11-fixture-boxes.mts <raw dir>/c1-g3-map.json <fixture ids>
python3 sheet-spec.py <raw dir> spec.json && python3 sheets.py spec.json <out dir>
python3 merge-results.py <out dir> results.json
```

The scripts hold this session's scratch paths (`c5lib.mjs`, `SCRATCH`) and import Playwright from
`/home/user/splitters/node_modules`.

**How the fixtures were made.** Each run starts from File, New map (96 m, empty).

- **By the pointer itself:** the first room of a1-kinds (a real drag with the Build tool) and its Change style (a real
  click); paint (clicks with the Paint tool).
- **By the Build tool's own pointer handlers, called from the page** (hover point, pointer down, pointer up, with the
  card's part, opening, stair, deck or seats kind set as a click on the card sets it): every other room, wall,
  opening, ceiling, post, deck, flight of steps and seat.
- **By MapMaker's own dialogs, rows and menus:** "Save as set piece…", the Structure Designer's Save and Back to map,
  the cards' Style, Storey styles, Materials, option and "Edit the piece" rows, "Save as my style…", Undo and Redo
  (the keys), File Save, Open, Export, Import, the palette cards' menu, the Play test button.
- **By the editor's own commands and functions, not by pointer:** free blocks, kit tiles and props (`addEntities`,
  `addTiles`: the Place tool's commands); copies of a set piece or a structure (`placeSetPiece`, the palette's own
  place function); the map's theme (`setTheme`, the command the Map card runs); Change style after the first room
  (the Change style tool's own `applyAt` on the copy); "Explode to tiles" (`pieces.explode`, the function its row
  calls); and, in g1-pictures, the stand-in room moved back by one cell (`updateSetPieces`, the Move command).

The played map is read as MapMaker hands it to the Play test.

**One fault of the fixture map, corrected before the pictures.** In the map c1-standin exported, the stand-in room
stood one cell (8 m) east and north of its stop: its coping blocks stand 0.1 m proud, so the saved piece's footprint
is a cell wider and its anchor moved. g1-pictures moves it back and checks that all six fixtures stand at their stops
and that the trim is unchanged (40, 12, 0) before it takes a picture. The counts of section 4 are not touched by it.

## 10. Where the lead's 15:28 answer is confirmed, qualified or contradicted

The answer is in lane A's notes (QUEUE, the CRADLE-5 entry, "Can look D go on a fixed piece?").

| The lead's statement | Here | Evidence |
|---|---|---|
| `setPieceTrim` gives nothing for a piece without building data | **Confirmed** | setPieces.ts:622-623 and :771; 0 pieces on every fixed piece tried, in MapMaker and in the played map |
| A wall of four blocks made into a set piece and given the D style: 0 | **Confirmed** | a1-kinds, c1-standin, g1 (g3); the same in a shipped trim style on main and on the fix build (b1) |
| A room of 2 × 1 bays from the Build tool in D: 48 (12 frieze, 24 damp, 12 cornice) | **Confirmed** | a1-kinds: MapMaker's view and the played map; h1 headless |
| What reaches a fixed piece's part is always the whole part: paint on one copy, the style's role, a choice of the piece, the copy's Materials | **Confirmed**, with two notes. A choice shows or hides a part; it gives no finish of its own. A style of your own is one more route (roles only) | b1, 41 of 41 on main and on the fix build |
| On a tile part one finish for each surface | **Qualified.** It is stored per surface, but on the terrace and stair tiles nothing drawn changes, and MapMaker's status line still marks the paint as shown | b2-kit-tiles, b2-diff, h3, h5 |
| The terrace and stair tiles keep their carved stone | **Confirmed** | the same |
| The trial wall is not look D: a hard line at the foot, a band cut off the 0.5 m grid, every cut one more solid block | **Confirmed**, and more differences listed in section 4 | c1-standin, h6: +12 solid blocks and collision boxes on a wall, +24 on a room. The cut band: seen in a Play test (e1-build-limits; sheet 9, panel 5) |
| From the same entry, an earlier note: on a band of free blocks the pattern repeats every 0.5 m from the map's own zero, so a foot at any other height cuts it | **Confirmed**, and it holds along the wall too: a block that starts 0.3 m off the grid begins and ends with a cut motif | e1-build-limits, Play test (sheet 9, panel 5) |
| (a) A wall drawn with the Build tool or in the Structure Designer takes D like every building | **Qualified.** A room and a designed structure: in full. A wall that closes no room: frieze on both faces, damp on one, no cornice. And the tool cannot draw most of what blocks are used for (section 6) | a1-kinds, a2-designer, e1-build-limits; h1 |
| (b) Marked blocks "go to the same code that dresses a building's walls" | **Qualified.** That code takes a derived building (bays, outline, roofed bays), not a block. A marked block needs its own rules and band builder | buildingTrim.ts:205-232; REVIEW.md, section 4 |
| The mark is for one block from floor to ceiling with no openings, on the faces the maker chooses, drawn only | **Agreed** as the shape of F1. What it leaves open is listed in REVIEW.md ("Why F1 is M") | – |
| Its tests: the same pieces as on a building's wall of that size, turned and mirrored; corners; no line of sun | **Agreed**, and more in section 7: collision unchanged, the cap, Save and Export, an older build's refusal, each graphics setting | section 7 |
| It needs a map format number | **Confirmed** | h8: an unknown key on a block part, a free block and a style of your own is dropped without a word; the same file as v80 is refused |
| "(none reserved)" | **Qualified.** HANDOFF's table shows v80 free (line 1424); docs/MAPMAKER_BLOCKS.md plans v80, v81 and v82 for other things; docs/MAPMAKER_DRESS.md:79-80 names v80 for trim in a style of your own | REVIEW.md, section 5 |
| Size "S to M" | **Not agreed: M** | REVIEW.md, "Why F1 is M" |
| "Use style role", "Make option" and each copy's Materials work on your own set pieces | **Confirmed** on main and on the fix build, with the limit the lead has since written up as OWN-PIECE-PLACE: one more copy from the palette puts the library's version back on every copy. The numbers here agree with that entry, on both builds | b1, b3 (section 3) |
| No style gives frieze, damp or salt; MapMaker has no switch for them | **Confirmed** | `content/styles/*.json` on main |

One statement in the docs is out of date, not the lead's: docs/MAPMAKER_DRESS.md:128-129 says a free-standing wall
gets no trim. On main it gets some: 12 pieces on 8 m in D, and skirting and plinth in the shipped styles (h7).

## 11. What failed, and what is not verified

**Failed, then run again. Every one was a fault of a script or of a fixture, none of the product.** The first runs
are kept in `results.json` under `earlierRuns` with their failed checks.

- b1 on main, first run: 11 checks failed. The Paint click was aimed at a point on the ground ("Structure paint
  doesn't paint the ground. Use Ground paint (Shift+B)."), so no paint was stored and what counts on it failed with
  it. Second run: 3 Play test checks failed, the ray probe gave no answer. Third run: 41 of 41. The fix build ran
  once, with the corrected script: 41 of 41.
- a1-kinds, first run: 1 check failed. It looked for the trim among the boxes the game builds its level from. They
  are not there: trim is drawn only. The check now expects none and three rays were added. Second run: 28 of 28.
- c1-standin, first run: stopped by the helper during its pictures (81 s a picture at 1400 × 820 on High). Second
  run at 1120 × 660 with fewer frames a picture: 11 of 11.
- e1-build-limits, first run: 3 checks failed: a wrong selector for the Parts tab; a check that did not allow for
  the 0.6 m posts; and a door pointed at a bay corner, which MapMaker refused with its own message ("At a bay
  corner an opening spans two bays, and a building's wall already stands in the second: point at the middle of
  the bay for a one-bay opening"). Second run: 12 of 12.
- The stand-in room stood one cell off its stop in the exported fixture map (section 9). Its four High pictures
  were taken again; the Low pictures were taken after the correction.
- A picture of the stand-in's band in MapMaker's view was useless: the level view only outlines what stands about
  3 m up and higher. It was taken again in a Play test.
- a2-designer's three Play test pictures of the storey styles show the player's pistol (the script hid the weapon
  once a page, not once a Play test). The sheet cuts it off; the raw pictures have it.
- b2-kit-tiles: a click aimed at the crate painted the terrace behind it. And the first pixel comparison was
  spoilt by the Paint tool's pointer highlight; the numbers given are from pictures taken with the Select tool.

**Not verified**

- **Hardware rendering.** Everything was drawn by software (SwiftShader).
- **The three walls on Low, and the rooms on Medium.** Walls: High only. Rooms: High and Low. Sheets 1 to 3 are
  Medium as set; the view's own quality was read back in the High and Low runs only.
- **Speed.** No frame time, draw call or memory figure was taken for any fixture. The stand-in's cost is counted in
  blocks and collision boxes only.
- Shadows cast by the stand-in's extra blocks; any fixture at night.
- A line of sun indoors, beyond the two inside stops at one time of day.
- The Paint tool's refusal of a prop, in the browser (the rule is in code).
- Change style on a building that has two linked copies.
- "Make option" followed by one more copy, in pictures (b1 checked it by its data on both builds; b3 pictures
  "Use style role" only).
- How many buildings in shipped maps would change if an existing style were given D: no map was opened.
- F1 to F9 are read from code, not prototyped. Their sizes are estimates.
- Kit tiles other than the Jungle kit's; the two tiles tried in the browser are its terrace and its stair.
- The stand-in on a room with doors or windows (the rooms here have one bay edge open and no other opening).
- Why a post put down with the Build tool's Post part raises the "outside the footprint" warning (section 6).

## 12. Files

All in this folder (`docs/design/art/2026-12-22-cradle5-fixed-pieces/`):

- `README.md`: this file.
- `REVIEW.md`: the missing capabilities and the tool-change options, with the GPT review request.
- `results.json`: every check with what it checked, pass or fail, its data and its build; the headless results; the
  earlier runs and why they were run again.
- `sheets/`: nine labelled sheets (JPEG).
  1. `sheet-1-kinds-in-D.jpg`: A, the kinds of own structure in D.
  2. `sheet-2-D-on-buildings.jpg`: D, a copy's Materials, a saved style, storeys with their own style.
  3. `sheet-3-finishes-on-a-fixed-wall.jpg`: B, the routes on both builds.
  4. `sheet-4-one-more-copy.jpg`: B, the limit, on both builds.
  5. `sheet-5-kit-tiles.jpg`: B, kit tiles.
  6. `sheet-6-walls-D-and-stand-in.jpg`: C, the three walls at 6 m, 18 m, the other face, and enlarged.
  7. `sheet-7-rooms-high.jpg` and 8. `sheet-8-rooms-low.jpg`: G, the three rooms at 6 m, 18 m and inside.
  9. `sheet-9-build-tool-limits.jpg`: E, what the Build tool makes.
- `scripts/`: every script as `.txt`. Browser: `c5lib.mjs` (shared steps), `a1-kinds`, `a2-designer`,
  `b1-fixed-finishes`, `b2-kit-tiles`, `b3-third-copy`, `c1-standin`, `e1-build-limits`, `g1-pictures`, `chain.sh`
  (the queue). Headless: `h1` to `h11`, `probe-import`. Results and sheets: `b2-diff.py`, `merge-results.py`,
  `sheet-spec.py`, `sheets.py`.

Raw pictures (91, not in the repository): `/tmp/claude-0/s/846626614838/scratchpad/cradle5/raw`. Logs and
each script's own result file: `/tmp/claude-0/s/846626614838/scratchpad/cradle5/out`. The exported fixture map of
section 4: `/tmp/claude-0/s/846626614838/scratchpad/cradle5/raw/c1-g3-map.json` (a neutral throwaway, never to be
committed under `maps/`).

Nothing else was written: no file under `packages/`, `content/`, `e2e/`, `maps/` or `tools/`, in no worktree; no
commit, no push.

## Looked at by this session's lead (19:05 to 19:30 UTC)

- **All nine sheets** in their final form, against their captions and this text. Nothing in a sheet contradicts the
  text.
- **The counts recounted from `results.json`:** 188 passes, 0 failures and 60 notes in the 12 final browser runs
  (28, 18, 41, 41, 8, 5, 5, 11, 5, 7, 7, 12).
- **Every file and line repeated in the session's summary** was read on `104c7b02d`.
- **Two checks of its own, with fixtures of its own** (`lead-check/`): look D headless on a Build-tool room, a
  fixed piece and a saved style (48, 0, 0); and what today's loader does with a key it does not know (dropped without
  a word; the same file as format 80 refused).
- **The kit-tile fixture** is two palette tiles of the shipped Jungle kit (a terrace and a stair) and a crate, side by
  side on an empty map, as any mapmaker can place them. It follows no map.
- **The study styles are gone again.** The throwaway styles and the map of the `g3` build were taken out of their
  worktree at 19:26 UTC (`node tools/proto/art02-g3-fixture.mjs off`); they were never committed. To repeat a run on
  that build, turn the fixture on and build again (the ART02-G3 folder's README, "To repeat").
- One wording corrected: the `own-fix` build is the commit of lane A's lead, built in this container.
