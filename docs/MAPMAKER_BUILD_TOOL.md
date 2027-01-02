# MapMaker's Build tool (phase 0.5 spec, for the owner's sign-off before phase 1)

The design is docs/MAPMAKER_PARTS.md (decisions 1–17, the phases); this is how a player uses it and what it is made of.
The owner tries the clickable mock (below) and answers the open questions at the end; phase 1 starts after "go".

**The owner's rule** holds throughout: every piece of the Build tool grows out of a system MapMaker already has (tiles,
set pieces, tile option twins, blocks, palette, inspector, levels). Nothing is built beside an old system and left
derelict; an old system retires only when everything using it has moved over and the all-maps tests pass.

**The mock:** `docs/map-briefs/mapmaker/build-tool-mock.html`, one self-contained page (open it in a browser; fake
isometric geometry, the real flow, light and dark, phone width). Its "What to try" panel walks the steps of section 1 and
ticks them as they are done: a room, a second room joined (one shared wall, corners re-fitted), a door, a stair (a
storey appears above, its stairwell cut with railings), Level 1, Style and Roof for the whole building, Save as
building, a linked copy turned 180°, a window on one copy (All copies / Only this copy / Make unique), a basement
(see-through ground), a floor over the valley (supports) and Fit ground. The Tiles tab shows tiles as presets of parts.

## 0. What phase 1 ships, and what it only makes room for

| | Phase | In the mock |
| --- | --- | --- |
| The Build tool: Room, Floor, Wall, Opening, Stair, Erase on the 4 m bay grid; levels; the bay inspector | **1** | yes |
| Buildings saved in the map (format v60) as set pieces made of parts | **1** | yes |
| Corner joins, ceilings, the roof from the footprint, stairwell openings, supports | 2 (phase 1 draws plain corners, a flat roof and open stairwells) | yes (as phase 2 will look) |
| Styles for a whole building, a storey, a part | 3 (phase 1 offers the map's theme and the set-piece looks already shipped) | yes |
| Save building, place a linked copy, Make unique, per-copy changes | 4 (phase 1: Save as set piece already works on a building, unlinked; step 1.5 part A places linked copies from My structures, Snap or Free, with Fit / Cut / Leave ground, and edits them in place: map format v61, docs/STRUCTURE_DESIGNER.md section 14) | yes |
| Ground: Fit ground and Dig basement in Build; brushes stay in Environment | 2 (dig) and 5 (brushes) | yes |

The data format is settled in phase 1 so that phases 2–4 add rules, never a second way of storing a building.

## 1. The flow, as a player sees it

1. **Build mode, Build tool (B).** The Build palette gains a first tab, **Parts**, beside Tiles, Set pieces and Walls:
   Room, Floor, Wall, Opening (Door, Window, Arch, Wide arch, Half wall, Railing… the edge styles), Stair (Straight,
   L, U, Spiral, Ladder, Ramp), Roof (Flat, Gable, Hip, Lean-to, Cone/Dome), Basement, Fit ground. Picking any of them
   puts the Build tool in hand; its own row on the tool bar names the part and its keys.
2. **One grid.** Over the 8 m tile grid MapMaker shows the 4 m bay grid (every second line faint); the pointer snaps to
   bays (cells), bay edges (walls, openings) or bay corners (columns). Tiles and set pieces still snap to 8 m.
3. **Room: drag a rectangle.** Floor on every bay, walls round the outline, a ceiling; the ghost shows its size in bays
   and metres (8 × 12 m, 2 × 3 bays) and goes red where it would cut into another building or a tile. Dragging a room
   against an existing building on the same storey joins it: the shared wall stays one wall.
4. **Floor: click or drag bays.** A floor joining a building becomes part of it; elsewhere it starts a new building. A
   floor over nothing on an upper storey is a balcony (railings over a drop > 1 m, phase 2).
5. **Wall: drag along bay edges.** Inside a building it divides rooms; on the outline it is the outer wall (drawn
   automatically there, so a player draws inner walls only). Click a wall to select it; Del takes it out (an outer wall
   becomes open, a railing if there is a drop).
6. **Opening: click a wall.** The opening goes where the pointer is, snapped to the bay edge's middle or to a bay corner
   (so an 8 m wall's centred door, as the old tiles have, is one click). The ghost shows the opening in the wall before
   the click; a door adds its leaf as doors do today. Openings on the outline become the building's ports.
   **The wall you point at** (the house walkthrough, 2026-12-12): the opening goes in the first wall the pointer's ray
   crosses on its way down to the level's floor (`hover.wallPointUnderPointer`: followed in plan from the walls' height,
   so furniture in front and a window's hole don't send it to the ground behind); with no wall on the way it is the
   ground point as before (a bay edge on open ground). Walls are named from the building's own bay (`ownEdge`).
   **One on a bay corner is one opening from either half** (27 Dec 2026, `openingEdge`): it is stored on one of its two bay
   sides, and Erase, Wall, No wall and another opening on the other showed nothing until then, but stayed stored under it.
   **Erase on an opening puts the wall back, in a wall inside a building too** (27 Dec 2026; until then an inner wall went with
   it, since a wall inside is a stored choice): a second Erase takes the wall.
7. **Corners adapt.** An L or T where walls meet gets the right corner piece (square, posts, columns, chamfered, rounded:
   the corners option, per building), never two wall ends overlapping. An opening never sits in a corner: it moves to
   the nearest place it fits and says so.
8. **Levels.** PgUp / PgDn (the level strip) choose the storey being edited; storeys below are drawn solid, the ones
   above hidden or ghosted (the Cutaway control, Off / Slice / Ghost). Building on the storey above a building's top
   adds a storey to it; the roof moves up.
9. **Stair: click a bay.** The stair fills its socket (1 × 1 or 1 × 2 bays, one storey per flight; R turns, the ghost
   shows the live headroom from phase 0), the floor above cuts its own stairwell with railings, and a stair placed on the
   lowest storey of a building that has a basement can go down. Removing the stair refills the floor.
   **Stair options** (owner, 2026-12-12: "Need more stair options"; map format v67; step 1 of four, HANDOFF): a stair
   stores, all optional, `turn: 'left'` (an L, U or spiral the other hand: its socket and where it arrives mirrored),
   `long` (a straight stair or ramp over three bays, shallower), `look` (`wood`, `metal`; absent: stone), `open` (boards
   on two stringers, a landing a deck on four posts, a spiral boards round its newel) and `rails` (a handrail 0.95 m
   over the treads down each side of every flight; not a spiral or ladder). Placing: **M** turns an L, U or spiral in
   hand the other hand (R still turns it round). Afterwards: the Building card has a row per stair with its look, Open
   treads, Handrails, Turns left and Long (3 bays); a look changes in place, the hand and the length move its socket
   (`stairOptionsCommand`: the new socket must be in the building, clear of other stairs and stairwells, and arrive on
   a floor; a landing nothing was drawn on moves with it; refused with the reason otherwise). A stair with no options
   is stored and drawn exactly as before v67.
   **Stepping off to a side** (step 2): a long straight stair's `exit: 'left' | 'right'`. Two bays of flight (the usual
   0.5 m treads) to a landing at the floor above's height filling its third bay, and a slab from the landing over that
   side's wall line onto the floor beside it; the bay beside the landing must be in the building. The card's stair row:
   Steps off straight on / to the left / to the right (a side sets Long too; a short stair has no side: squeezed into
   two bays with a landing its treads were under 0.4 m, which the navmesh reads as a ledge, and no bot climbed it).
   **Two bays wide** (step 3): a straight stair's or ramp's `wide: true`. One flight 7 m across, over its bay and the
   one to the right of the way it climbs (R turns it); its socket and stairwell take both columns, and on the floor
   above it steps off into both bays past its top (no rail across either). The card's stair row: Wide (2 bays). A wide
   stair goes straight on (choosing a side to step off to makes it single again).
   Not built, and why: a short steep stair in one bay. A storey is 4 m; in one bay the treads would be 0.24 m, and the
   navmesh reads treads under about 0.4 m as a ledge, so no bot could climb it (a Ladder is the one-bay way up).
   **Outside stairs** (step 4, first part): a Stair placed on open ground against a building joins it and stands on
   its own small floor, as before; two things were wrong and are fixed. The Walkable check took its first step, at the
   building's edge, for one against a wall: on the ground storey a stair is now stepped onto from the open ground behind
   it (through an open side), and where it arrives counts as reached. And its landing joining a floor already built
   above took that floor's wall beside it away (the wall became an inside edge with nothing on it) and walled the
   landing in: the wall now stays a wall (a Doorway through it is the user's to add) and the landing's outer sides are
   open (`joinLanding`, buildTool.ts). So: a metal stair with open treads and handrails up a wall to a door upstairs
   is a Stair outside, its look on its card, and a Doorway on the upper wall.
   **Stair towers** (step 4, second part): a U or spiral stair placed over the same stair on the storey below (the
   same bottom bay, way up and hand) carries it on up, where before the stairwell refused any stair ("no floor here").
   Each arrives where the next is stepped onto (a U: the bay beside its arrival, which joins the storey as open deck;
   a spiral: the fourth bay of its socket). Standing over a stairwell, nothing of it reaches down to the floor line
   (`stairLayout`'s `hang`: slab flights, a deck landing, board treads), so the flight under it keeps its headroom, and
   the stairwell's rail leaves its first step open. Outside a building, in metal with open treads and handrails, that
   is a fire escape. Other kinds are still refused there, saying which kinds carry on.
   **Roof access** (31 Dec 2026; `roofAccessCommand`): click a bay on the top floor of a building with a flat roof. A stair
   goes up through the roof, its opening housed: walls and a roof of its own round it, and a door straight onto the roof
   where the stair arrives. A straight stair, else a U, else an L, the first that fits; R turns it. All of it is the
   building's own (the stair on its floor, the house a storey over the opening), so each part is then changed, painted or
   erased on its own, and no format number is needed. (A plain Stair on the top floor went up to a flat roof before this
   and still does, its opening left bare, with a landing floor and no rail toward the roof.) Refused with the reason:
   outside a building, under another floor, where the roof slopes or is None. Bots go up, over the whole roof and down
   again. A way out of a storey onto the building's own roof is no port of it (`onOwnRoof`).

   **Porch steps** (31 Dec 2026; `porchStepsCommand`): click a door, an arch or an open side whose floor stands above the
   ground: on a slope, or a copy placed higher. A flight as Steps draws it (risers of 0.25 m, a bay wide) from the ground up to
   that floor, 0.5 to 2 m high in steps of 0.5 m, the lowest that reaches the ground all along its foot; what lies deeper is in the
   ground. It is a small structure of its own beside the building, in its style, since its floor's height is the
   ground's and not one of the building's: it stays where it is when the building is moved, and Shift+click with Porch
   steps takes it out. Refused with the reason: ground level with the door, more than 2 m down, no way through that wall, a
   building on a plinth (it has its steps), another building before the door. A whole house raised is the Plinth's work,
   below. Tests of both: packages/shared/test/stairAccess.test.ts.

   **Plinth and porch steps (map format v68).** The building card's **Plinth** (None, or 0.25 to 1.5 m in 0.25 m
   steps) raises the whole building: a solid base under the ground floor, and steps (0.25 m risers, 0.5 m treads)
   from every ground-floor door (3 m wide), arch and open side (the whole 4 m edge) down to the ground. Every copy
   rises by the plinth, so the ground outside stays where it is; a structure's own props and lights go up with its
   floor, and one that stands on the ground outside stays on it. Snap seats a copy with its floor a plinth over the
   ground, and Fit levels the ground under the base, not the floor. The steps come down in the bay outside the wall.
   (That bay isn't claimed: a building claims its storeys' own bays only, `setPieceFootprint`, so a tile or a wall
   there isn't refused and the steps run into it.) A drawn building on a plinth is still the map's own: rooms drawn
   against it join it. Buildings joined, one of them on a plinth, all stand on it, whichever was drawn first: the
   first one's own, else the highest of the others' (`mergeCommand`). So does a room, a floor or a preset drawn
   against one (the preset's loose blocks stand on the raised floor), a structure pasted beside another in the
   Structure Designer, and every linked copy when one is edited in place. Paint on the base and the steps stays, the
   base's by place, as a roof's (docs/MAPMAKER_DRESS.md). What of the map's own stands in them goes up with their
   floors, as when you set the Plinth (`mapThingsRaised`); what stands on the ground beside them stays. (Until
   2026-12-22 only the first one's plinth stayed, without a word.) A house drawn on a hill, on an upper level, counts
   its storeys from Ground, so there is no ground storey for a base and steps to go under: as it gets a plinth, or is
   joined to one that has one, it is counted from the level it stands on (`countFromHill`: where the level under its
   lowest floor lies in the earth), and the posts inside the hill go. (Until 2026-12-27 it went up with nothing under
   it.) Not with a basement: digging one under a plinth, a
   plinth over one, and whatever would join a building on a plinth with one that has a basement (whichever was drawn
   first; on the map and in the Structure Designer) are refused with the reason: set its Plinth to None first. (Until
   2026-12-22 the two joined: the building then refused every step, or its plinth went without a word. One joined so
   before takes no change until its Plinth is None, and every tool says so, Paint too.) Stored as
   `building.plinth`; `plinthCommand` (shared
   editor/buildTool.ts), `porchSteps` in `deriveBuilding`. Tests: packages/shared/test/plinth.test.ts (bots walk up
   the steps and in at the door), structureDesign.test.ts (the same plinth from the designer).
10. **Basement.** On level −1 under a building, Room or Floor digs the ground out (groundCut; see-through ground turns
    on by itself). A basement's outer walls are retaining walls, no windows offered.
11. **Style for the whole building.** With a building selected, the inspector's first row is **Style** (Collegiate
    Gothic, Red Brick, Timber Frame, Concrete, Prefab…). Changing it changes every part's look at once and never its
    collision or its openings. Below it, per storey (a stone plinth under brick), per part type (all windows arched)
    and on a single part (one door painted): each is an override, shown with a dot and a Reset.
12. **Save building.** **Save as building…** (inspector, right-click, Ctrl+K) names it and puts it in **My buildings**
    (the Set pieces tab's own section). The building on the map becomes the first copy.
13. **Place a copy.** Pick it in My buildings and click: a linked copy, turned with R (quarter turns, no mirror tools:
    a symmetric building turned 180° is its own other side). A change inside any copy changes every copy (the badge
    says "3 linked copies"; the change-all-or-make-unique prompt asks once per edit). **Make unique** cuts a copy loose.
    A change that only one copy should have (a door on the cloister side) is a per-copy change, kept with that copy.

## 2. How the chapel's two sides match (St. Jasper's)

Today the chapel is a row of set pieces (Chapel West Front, Nave Bay ×n, Lean-to Aisle, Chancel, Narthex) generated
by tools/content/kit/campus.mjs. In phase 6 it is rebuilt from parts:

- One **Nave Bay** building (2 bays deep × 1 bay along, three storeys, Collegiate Gothic, arched window on both long
  walls, the low segmental arch for the aisle) saved once; placed n times along the nave as linked copies.
- One **Lean-to Aisle** building saved once; placed along the north side, then the same building **turned 180°** along
  the south side. Same parts, same style, same look; nothing mirrored, nothing drawn twice.
- The south side's one difference (the sacristy door) is a per-copy change on that copy only.
- **Looks the same when rebuilt:** the Collegiate Gothic style's recipes name the same kit models (the arched window,
  the vault bay, the timber roof) that campus.mjs places today, at the same sizes. Phase 6 gates on before/after
  pictures from the same saved viewpoints (outside each side, inside the nave, top-down), looked at by the lead and the
  owner, plus the all-maps unit test; a building is swapped only when its pictures match.

## 3. What each piece grows from (no parallel systems)

| Build tool piece | Grows from (today) | What happens to the old one |
| --- | --- | --- |
| The bay grid | the 8 m cell grid (`classicStructure.cellSize`), the level strip (`levelHeight` 4 m) | stays; a bay is half a cell, a storey is a level |
| Floor parts | tile floors and `upperFloors` (format v26, `canAddFloor`) | `upperFloors` stays for old tiles; Convert to parts turns them into floor parts |
| Walls and openings | edge styles (`content/tiles/edges.json`, `resolveEdge`, `edgeSegments(style, half, …)` already takes any length) and the Walls tool | the Walls tool becomes the Build tool's Wall and Opening; the same style ids (`door`, `window_arched`, `arch_grand`…) |
| Room | the configurable Room tile and its options (layout, floor insert, ceiling, corners, facade: `tileOptions.ts`) | Room options become the building's and the room's options; the Room tiles become presets |
| Ceilings | phase 0's Add ceiling (`options.ceiling` on every tile) | derived per room (phase 2), the same `roomOptionBoxes` code |
| Corners | the `corners` option (`CORNERS`) | the corner rule (phase 2) |
| Stair | `core.stairwell` and its option twins (Open under, Below ground: `optionOf`), `headroom.ts`, set-piece ports | the stair tiles become stair-socket presets |
| Roof | kit roofs (`content/kitprops/roof.json`) and the solid wedge (decision 3) | roof props on maps stay; buildings derive theirs |
| Supports | phase 0's Add supports (grouped blocks) | derived (phase 2), refit when the ground changes; Add supports stays for blocks and old tiles |
| Basement, Fit ground | `groundCut` / `groundBore`, settle.ts `terrainUnderFloors`, Cut ground to floors, phase 0's see-through ground | the same code, called from the Build tool |
| Styles | themes, facades, set-piece looks (`lookDefs`), paint | one style system (phase 3); looks become styles |
| Saved building, copies | set pieces: Save as set piece, `setPieceDefs`, My set pieces, Explode, ports, overrides | **a building is a set piece made of parts** (section 4) |
| Bay inspector | Tile View and the inspector | Tile View becomes the bay inspector |
| Tile presets | the Tiles tab | a tile picked from the palette places its parts; each tile leaves the palette once parts cover it (decision 4: old maps keep loading) |
| Expansion for play | `expandSetPieces` → tiles, WorldBoxes, props, doors, lights | unchanged: physics, nav, faces, merging and the server see what they see today |

## 4. Map data (format v60)

**A building is a set piece whose definition is made of parts.** The map already carries its own set-piece definitions
(`setPieceDefs`, ids `local.*`) and their placements (`setPieces`). Phase 1 adds part kinds to `SetPieceDefinition` and
an offset to `SetPiecePlacement`; nothing new at the top level:

```jsonc
// setPieceDefs[]: one per building (or saved building)
{ "id": "local.nave_bay", "displayName": "Nave Bay", "family": "building", "category": "My buildings",
  "building": {                       // new (v60): the stored choices (decision 2: store choices, derive the rest)
    "style": "collegiate_gothic",     // phase 3; phase 1: a theme / look id
    "roof": "gable",                  // phase 2 derives it from the footprint; "flat" until then
    "storeys": [
      { "z": 0, "bays": ["0,0", "1,0"],                              // floor bays (4 m), in the building's frame
        "edges": { "0,0:W": "window_arched", "1,0:E": "window_arched", "0,0:N": "wall" },  // only choices; outline walls are derived
        "stairs": [{ "kind": "straight", "bay": "1,0", "dir": "N", "storeys": 1 }] }
    ],
    "pins": {}                        // a derived part frozen by hand (phase 2)
  },
  "footprint": { ... }, "ports": [ ... ], "parts": [ ... ] }   // derived from `building` when saved, so old readers still work
// setPieces[]: one per copy
{ "id": "nave1", "piece": "local.nave_bay", "x": 3, "y": 7, "z": 0, "rotation": 2,
  "bay": [1, 0],                      // new (v60): half-cell offset, so a building can sit on any bay
  "overrides": { "edges": { "0,0:W": "door" } } }   // per-copy change (phase 4), beside today's role and part overrides
```

- Edge keys: `"bx,by:N|E|S|W"` on a storey; openings carry an anchor (`mid` or `corner`) where they are not centred.
- **Linked by default** (decision 6): copies share one definition. Make unique copies it to a new `local.*` id.
- Saved buildings go in **My buildings** with the other set pieces (`cs.setpieces` in this browser) and export as
  `.setpiece.json`, as today. The owner's Export for content/setpieces/ ships one.
- `migrate.ts` gets an identity step to v60 (old maps have no `building`); a reader that only knows `parts` still plays
  a v60 map, because `footprint`, `ports` and `parts` are always written.
- (v61, step 1.5 part A) a copy also stores `lift`, `seat` and `ground`, a building `things`, `rev` and `thumb`
  (docs/STRUCTURE_DESIGNER.md sections 7 and 14); an edit to a copy now changes every copy (no `local.building_N` split-off).
- (v62, step 1.5 part B2, free building) a storey also stores `noFloor`, `ceiling` and `noCeiling` bay lists: a wall,
  opening, stair or ceiling stands on open ground, and a room's floor and ceiling come out on their own
  (docs/STRUCTURE_DESIGNER.md section 16).
- Derived per building, never per map: an edit re-derives one building (the **100 ms per edit on St. Jasper's** gate)
  and its expansion; Test still starts within 5 s on a big map.

## 5. Inputs

| Input | Does |
| --- | --- |
| B | Build tool (last part used) |
| Click / drag | place the part; drag draws rooms, floors, wall runs |
| R | turn the stair, the opening's facing or the copy being placed |
| PgUp / PgDn | storey up / down (as today) |
| Shift + drag | erase parts of that kind (Erase tool too) |
| Esc | drop the part, back to Select |
| Double-click a building | the bay inspector (Tile View's place), its storeys as tabs |
| Ctrl+K | every part, style and building action by name |

The building is selected as a whole by a click on it with Select; **Alt-click (Option-click on a Mac) picks one part of
it** (section 14), for Delete to take out just that part.

| Alt-click a building (Select) | pick the one part under the pointer: a floor, a ceiling or roof slab, a wall or opening, a stair or a post (section 14) |
| Ctrl+drag (⌘+drag on a Mac) with Select | a selection box from anywhere, over tiles and floors too; a building only partly in it gives the floors in it, for Delete (section 15) |

## 6. Open questions for the owner

Each has a recommendation (✓); "recs" takes them all. **Answered (owner, 2026-12-02): "recs on all 9"**: 1a, 2a, 3a, 4a, 5a, 6a, 7a, 8a, 9a.

1. **Where a building is stored.**
   a) ✓ As a set piece made of parts (section 4): saved buildings, copies, ports, Explode and the library already work.
   b) A new top-level `buildings` list beside tiles and set pieces, with its own library.
   c) As 4 m tiles.
2. **Where an opening can sit on a wall.**
   a) ✓ The middle of a bay edge or a bay corner (2 m steps): every door and window of today's 8 m tiles, St. Jasper's
   included, lands where it is now.
   b) Anywhere, in 0.5 m steps.
   c) The middle of a bay edge only (today's centred 8 m doors would move by 2 m).
3. **A new room's doors.**
   a) ✓ None: a closed room; the issues list's one-click fix "Add a door" (phase 0) and the Opening part add one.
   b) One door, on the side the drag started from.
   c) One door on every side that faces open ground.
4. **A new building's roof until the player picks one.**
   a) ✓ Flat, with a parapet (walkable, cheapest, no surprises for play); Gable / Hip / Lean-to / Cone are one click.
   b) Gable on anything 2 bays wide or more, flat on the rest.
   c) No roof until picked.
5. **What a per-copy change can be on a linked copy.**
   a) ✓ Openings, styles and materials, parts ticked off: the footprint and storeys stay shared.
   b) Anything, footprint included (copies drift apart quickly).
   c) Materials only.
6. **Changing a building's style with overrides on it.**
   a) ✓ Overrides stay (shown with a dot and a Reset); the prompt offers "Clear overrides too".
   b) Overrides are cleared.
   c) Ask every time.
7. **Ground in the Build tool before phase 5.**
   a) ✓ Fit ground (flatten under the footprint or fill up to the floor) and Dig basement only; brushes stay in
   Environment until the Ground workspace.
   b) The whole brush ring in Build now.
8. **Placing a stair.**
   a) ✓ Click a bay; it points away from the nearest wall, R turns it, the floor above opens by itself.
   b) Drag from the bottom bay to the top bay.
9. **Converting the old pieces.**
   a) ✓ On request only (decision 4): a tile or set piece's inspector offers Convert to parts; St. Jasper's in phase 6.
   b) Every old tile converts when a map is opened.

## 7. Checks for phase 1

- Unit: bay grid snapping, derive (outline walls, shared walls, corners, ports from openings) per building, v60 migrate
  and the old-reader expansion, a building expanding to the same boxes as the tiles it was converted from.
- E2E: a new `editorbuild` flow (drag a room, door, stair to level 1, save, place a turned copy, Test from here).
- Perf gates (CI from phase 1): an edit on St. Jasper's within 100 ms, Test within 5 s on a big map.
- Pictures (CLAUDE.md, "Pictures"): every part kind top-down, from inside and at each level of detail.

## 8. Phase 1 as built (`wip/mapmaker-1`, 2026-12-03)

**Format v60.** `setPieceDefs[].building` (`style?`, `roof` (default `flat`), `storeys[]` of `{ z, bays, edges?, stairs? }`,
`pins?`) and `setPieces[].bay` (`[0|1, 0|1]`, 4 m east/north) as in section 4; `migrate.ts` has the identity step 59 → 60.
Every roof kind (`flat none gable hip lean_to cone`) and stair kind (`straight l u spiral ladder ramp`) is in the
schema now, so phases 2–4 only add rules. A building is written with its derived `footprint`, `ports` and `parts`
(blocks, doors, ladders), so a reader that only knows parts plays it as it is (tested). Block doorways
(`blockDoorways.ts`) take any opening style (`OPENING_STYLES`) and an optional `half` width, so a wall block holds a
corner opening across two bays.

**Code.** Shared `editor/building.ts` (the bay grid, edge keys, `deriveBuilding`, `buildingDefinition`) and
`editor/buildTool.ts` (Room/Floor, Wall, Opening, Stair, Erase, roof, rename and Convert to parts as invertible
commands: each is one undo step, made through `checkLayout` like any placement). Client `editor/buildTool.ts` (the
tool: hover card, green ghost of the building as it will be, red marks where refused, drags), the Parts tab
(`paletteBuilder.ts`), the 4 m bay lines on the grid (`buildAreaVisuals.ts`), the Building and bay inspector
(`setPieceTools.ts`), Convert to parts (`groundFitPanel.ts`, the Build section of a tile's inspector).

**Decisions taken where the spec left it open** (the spec's direction each time):
- **Key:** B stays Structure paint (it is today's B); the Build tool is **Shift+O** (O is Walls), the last part used.
  Section 5's B can move to it when the paint tools fold into Styles (phase 3).
- **The Parts tab** is first on Build's palette bar; Build mode still opens on Tiles until tiles leave the palette.
- **Walls:** an outline wall stands inside the outline (0.5 m), an inner wall centred on the bay line; 3.5 m under a
  slab, 4 m with nothing over it. Corners are plain (walls along z stop at walls along x): phase 2 fits them.
- **Floor is a terrace:** a Floor alone has its outline left open (no walls, no roof). A Room or Floor joining a
  building keeps the wall between them (an opening there stays). **The roof** covers the rooms (bays joined with no
  wall between) that have a wall or opening round them; its parapet runs round the roofed bays' outline, not where
  the storey above goes on. The footprint's levels reach the parapet's level (the set-piece check passes); the cells
  a building claims on the map are its bays' own (`setPieceFootprint`: moved half a cell, a bay is in one cell).
  **Two buildings may share a cell, never a bay** (28 Dec 2026, HALF-CELL-FLUSH; `setPieceBays`, `clearByBays` in
  `map/setPieces.ts`): a building half a cell off stands flush with its neighbour on every side, one wall between the two.
  Against tiles and kit pieces a building still holds its whole cells. A map with two buildings in one cell is refused by
  every build before map format 81 ("set pieces overlap"). Tests: `packages/shared/test/halfCellFlush.test.ts`.
- **Roofs and stairs drawn in phase 1:** flat with a parapet, or None (the Building inspector's choice); the other
  roof kinds are stored and drawn flat until phase 2. Straight stairs (16 treads of 0.25 m, from the inside face of
  the back wall over two bays) and ladders (against the bay's first walled side, N E S W; R turns either); L, U,
  spiral and ramp are stored and drawn straight until phase 2. A stair's storey above appears with it (the bays
  copied; since `wip/mapmaker-landing`, a small landing: section 13), and its stairwell is left open.
- **Windows are unglazed** in phase 1 (glass per edge comes with styles, phase 3).
- **Materials:** a building's parts use the roles stone, floor and roof, from the map's theme (the roof takes the
  floor slot: themes have no roof slot), so set-piece looks re-theme them as any piece.
- **No linked copies yet** (phase 4): editing a building whose definition another copy (or the library) shares gives
  this copy its own `local.building_N`. **Save as set piece** on a building alone keeps it a building (family
  `building`, category My buildings), so the Build tool edits every copy placed from it, and saves it in the look that
  copy has (`withCopyLook`), with the style of your own it wears.
- A Room touching two buildings joins the first (since `wip/mapmaker-join`: it merges them all, section 11).
- **A mirrored building** (M on one, or a mirrored copy) takes none of the Build tools: they work in a building's own
  bays, and its run the other way round. Pointed at its bays or its walls, from inside or outside, each says so on its
  card and on a click: "the Gatehouse is mirrored, and no Build tool works on a mirrored building: select it and press M
  to turn it back, or Open in designer" (`mirroredWords`). **Edit in place** says the same and doesn't open, and ends
  when its copy is turned over; the bay inspector says it in place of the sides. A Room or Floor beside or on top of one
  is a building of its own, "next to Gatehouse (mirrored), not joined: …", where its bays are free, and refused with
  the same words where they aren't; in the Structure Designer, where all is one structure, nothing goes up beside it.
  Roof, Plinth, style and paint work as on any building. (Until 2026-12-22 most tools blamed its footprint, "pick a free
  spot, or move the Building", and Erase found no building; a wall, window or post pointed at from outside was built
  loose in front of its wall where its cells were free; a side chosen in the bay inspector went into the building next to
  it, or was built loose beside it.) `packages/shared/test/mirroredTools.test.ts`, `packages/client/test/editInPlace.test.ts`.
- **The bay inspector** is in the building's inspector: a tab per storey, the storey's bays as a plan (north up),
  and the picked bay's four sides, each a choice (wall, no wall / left open, an opening at the bay's middle). The
  Tile View stays for tiles until they leave the palette.
- **Convert to parts** (question 9a, on request): one plain room tile (no model, solids, extra floors or bores, one
  storey) becomes a building of 2 × 2 bays with its sides as corner-anchored openings and roof None; the played
  collision is the same (tested by sampling).
- **Plants** in the editor regrow when a piece's ground outline changes, not on every change of its boxes.

**Checks.** `packages/shared/test/building.test.ts` (bay grid, derive, every command and its undo, joining, terraces,
ladders, the set-piece check on a building, v60 migrate and the parts-only reader, Convert to parts, a 60-building
map's edit under 100 ms for derive and command). E2E `editorbuild` (Shift+O, a 3 × 2 room by drag with its ghost,
undo/redo, eight opening styles and two on a bay corner, an inside wall and arch, a stair to Level 1, a sash window,
slit and half wall up there, a bay erased, a Floor and a ladder room, the Building and bay inspectors, Save as set
piece, a turned copy, Test from here inside it, and three more Tests for pictures).

**Perf (St. Jasper's, this machine's software GL; `node tools/perf/mapmaker-times.mjs` now also times two Build tool
edits: a one-bay room and an opening on it).** The Build tool's own work for an edit (derive one building, its
command, the layout check) is 8–16 ms; the unit test holds it under 100 ms on a 60-building map. The editor's refresh
after it was 525 ms (`view.setMap` 489 ms), as for any edit on this map (a set piece's breakable walls 468 ms, a 1 m
move 601 ms). Two fixes in this step, for every edit: the ground as played is no longer worked out again when the
tunnels' cuts are unchanged (set pieces gave the tiles a new list each edit), and the plants regrow only when a piece's
outline changes: about 200 ms of the 525 were the whole map's plants regrown. **Now about 330 ms (setMap 300 ms)**: the
level meshes rebuilt (95 ms) and every entity placed and re-bedded again (94 ms) are most of it. **The 100 ms browser
gate needs the editor to redraw only the changed piece** (the 11-29 doc's fix 3): that is step 2 of phase 1, with the
CI gate. **Test:** the match ready in 3.9 s after Build tool edits (phase 0a: 4.6 s), within the 5 s gate.

## 9. Phase 1 step 2: the editor redraws only the changed piece (`wip/mapmaker-1b`, 2026-12-03)

**The target and the gate.** On a dev box, on St. Jasper's: the median of five Build tool edits (an opening on a
one-bay building, re-derived) drawn again within **100 ms** (`EditorApp.refresh`), and Test's match ready within
**5 s**, once the checks of the map as edited are back (the navigation check's navmesh is what Test takes; before it,
the match builds its own, 4–5 s more here). CI's runner is about 2x slower for this work (1.7–2.5x, ±20% run to run),
so the gate there is looser (owner, 2026-12-03): `pnpm perf:mapmaker` (`tools/perf/mapmaker-times.mjs` with
`TIMES_ROUNDS=5 TIMES_MAX_EDIT_MS=200 TIMES_MAX_TEST_MS=10000`, after `pnpm build`) fails above **200 ms** an edit
and **10 s** for Test. It prints `MAPMAKER_TIMES_OK` or `MAPMAKER_TIMES_FAILED <why>` (exit 1); to check the dev-box
target, run the script with `TIMES_MAX_EDIT_MS=100 TIMES_MAX_TEST_MS=5000`.
The first check run measured 214 ms an edit and Test 14.9 s there (81 ms and 5.6 s here): a navigation check
(Recast) ran on the runner's few cores beside every timed edit and while Test started. The edits are now timed with
the navigation check held (`MapChecks.pause`, as during a Test; it runs again before Test, which waits for it); with
the cuts below, CI measured 135 ms and 6.95 s against 55 ms and 3.5–3.9 s here.
CI runs it as the perf job's `mapmaker` leg (the plan's `perf_checks`, `tools/ci/select.mjs`) for a change to the
editor, the map's boxes or their drawing (`MAPMAKER_PERF_PATHS` in e2e/flowMap.mjs) or a full run.

**A slow runner (2026-12-04, `wip/fixes-20261204c`).** Twice on 2026-12-04 the gate failed on Test alone, 10.09 s
and 10.32 s (check/shields-hp, check/small-20261204; both green on a re-run): the whole runner was slow, not
MapMaker. Those runs opened St. Jasper's in 10.1 and 12.7 s and took 35 and 31 s for its navigation check, against
4.6–6.5 s and 18–25 s on the ten other runs since the 3rd (Test 4.7–7.2 s there), while the edits stayed in budget
(132 and 156 ms). A re-run took a new VM, which is why it went green. So the gate now measures **a runner-speed
baseline in the same job** and scales by it (`tools/perf/runnerSpeed.mjs`): a fixed piece of work in a blank page of
the same browser, before MapMaker opens and again after Test (three rounds each, the median of the six): four
workers sorting a fixed array while the page draws 20 frames of a fragment-heavy shader in software GL, the two
things Test start leans on. It runs none of the game's code, so a regression can't loosen its own gate. The gates
grow by how much slower than usual the baseline measured, `max(1, median / TIMES_USUAL_BENCH_MS)`, **at most 1.5x**
(`TIMES_SPEED_CAP`): a runner at its usual speed or faster keeps 200 ms and 10 s exactly; a runner 1.3x slow gets
260 ms and 13 s; the most any runner gets is 300 ms and 15 s. Without `TIMES_USUAL_BENCH_MS` (a dev box run, with
`TIMES_MAX_EDIT_MS=100 TIMES_MAX_TEST_MS=5000`) nothing scales: the dev-box target stays 100 ms and 5 s. The output
prints `runner speed: the baseline in … ms (usually …): gates ×…` and `bench_ms=… gate_scale=…` on the last line.
Why this work and not a JS loop: the first try (`wip/mapmaker-1b`, 2026-12-03) timed a single-threaded box sort in
the page, which ran as fast on the runner as on the dev box while the editor's work was 2x slower there. Measured on
the dev box with four busy loops on its four cores (a stand-in for a busy host): Test start 3.5 → 6.6 s, the
navigation check 17.9 → 25.0 s, a single-threaded sort 1.2x, software GL alone 1.14x, four workers 1.6x; the
baseline as built 1.6 → 2.4 s (1.5x). It is mostly the workers for that reason. `TIMES_USUAL_BENCH_MS` is the
runner's own usual time (`package.json` `perf:mapmaker`, **1800 ms**), read from the check runs' printed baselines
on runners whose navigation check and Test times were usual: the first, run 47342613891 (check/fixes-20261204c,
navigation check 17.9 s, Test 4.9 s), measured 1626–1978 ms, median 1750 (the dev box 1550–1650: for this work the
runner is about as fast as the dev box when it is not slowed); when GitHub changes its runners, read it again from a
few runs (`bench_ms=` on the `MAPMAKER_TIMES` line).

**Times (St. Jasper's, this machine's software GL, minified build).** The Build tool edit's refresh: **525 ms → 55 ms**
(median of 5; setMap 490 → 37). A set piece's breakable walls 367 → ~105 ms; a one-bay room 675 → ~230 ms; a 1 m
move 883 → ~510 ms (the plants regrow when a piece's outline moves: phase 1 left that as it was). Test ready **5.5 s →
~3.5–3.9 s** (match ready on a busy machine; the check's navmesh taken: 0.7 s of it):
- The game view's level (a whole `visibleFaces` pass, 2.3 s of the start on the page) comes from the navigation check's
  worker, which draws it for the map as played after its navmesh. Until 24 December it sent the faces; now it sends the
  finished vertices of every level mesh and the strips that keep the sun out (`levelDrawing.ts`, no engine in it:
  docs/perf/2026-12-24-test-start.md). Test hands them over (`handLevel`) and the game view takes them when they are of
  the same drawn boxes, paint and ground (`levelPrint`). Otherwise the editor's own faces (when it shows every level),
  else a full pass.
- Test makes the map as played with `mapAsPlayed`, not `loadMap` (the checks validated it, and the match validates it
  as it loads), without its release block, whose check hashed the whole map twice once edited: 0.6 s → 0.2 s.

**How.** The document is never changed in place, so what an edit left alone is the same objects:
- Set pieces keep their parts per placement (`map/setPieces.ts`): a piece the edit didn't touch expands to the very
  same entities, so `editor/editRegion.ts` finds what changed (tiles and entities that are not the objects they were)
  and where (their boxes before and after, a cell round them).
- `buildMapGeometry`/`buildMapDecor` keep what the tiles make for the last six tile lists (the whole map and the
  levels shown, with and without trim), and each static block's and solid prop's boxes with the entity; the result is
  the same box for box (checked on all 90 maps).
- The face cache (`map/facesUpdate.ts`) clips again only the boxes near a change, pairing boxes by their source, and
  says which faces went and came; the styler (`MapStyler.patchBoxes`) rebuilds only the meshes (style and 48 m
  square) holding them. A restyle, a full pass or a level change builds them all as before.
- The face cache's index is two flat arrays, and the editor's cache hands its kept faces on to the next one with
  their box index moved in place (`updateVisibleFaces(…, take)`), not copied: an edit early in the list moved
  160,000 faces. Turned boxes' bounds are kept with the box (`worldBoxBounds`), the plants' outline key keeps its
  part-to-piece names, and the window glass is built again only when a tile changed.
- Props are re-bedded only inside the edit's region; the markers of light fixtures and hung props likewise.
- The ports' check after each edit indexes the walls by 8 m square (each in every square it can reach), so a port
  looks at one square's list (`editor/setPieceEdit.ts`; about 260 ms a check on St. Jasper's before).
- Since 2026-12-22 the ground (its heights, tunnels and basements), the roads' ribbons, the plants, the outlines and the
  parts an undo brings back are redrawn the same way, only where the edit reached
  (docs/perf/2026-12-22-mapmaker-save.md). What an edit, another level or the outliner's eye takes away is kept hidden
  for the way back (`retire` in `editor/editorView.ts`, 1,024 at most), and a lamp among it leaves the lights meanwhile:
  the clustered lights never ask whether one is switched off.

**The arched opening by a corner.** A wall along a building's z stops at the wall along x (plain corners), so an
opening centred on its bay edge could run into the crossing wall: a round arch in an inside wall lost its jamb, half
its ring sat in the outline wall and the outline door's trim showed in the arch. The opening now moves off the
crossing wall just far enough for its trim (frames, the ring as turned), or to the middle of the wall that is left
(`fitAlong` in `editor/building.ts`). Where the stretch between the walls across is shorter than the trim (a round
arch's ring is 4 m across, an inside wall cut back at the outline wall 3.5 m), the run's block is split where the
trim would meet such a wall: plain blocks either side, and the opening's block draws only the trim whose middle is on
it, so the ring ends at the crossing wall's face instead of standing out over it (the same for an arched door between
an inside wall and the outline corner). Each of those blocks is 5 cm along at least, the least a map holds
(2026-12-22: a door whose frame only just ran into the walls across left plain blocks of 6 mm, and the map could be
neither drawn nor opened again; they are widened, not left out, or the frame would be drawn over the crossing wall).
Tests in `building.test.ts`. No map format change.
**The same from every side** (28 Dec 2026, CORNER-DOOR): only a wall cut back by another wall counted, so a door in a
corner bay moved off the corner on the west and east sides and stood in the bay's middle on the north and south, its
frame in the corner's post. A wall cut back by a post counts now too (`cut` in `editor/building.ts`): a door by a corner
stands equally far from it on all four sides. Windows and Room doorways have room and stay in the middle. A building saved
before keeps its doors where they are until its next edit (`RulesAge` 1; the older ages moved up by one). None of the
structures on our maps or in the library has such a door. Tests: `packages/shared/test/cornerDoor.test.ts`.

**Windows where an inner wall meets them** (WINDOW-ON-A-WALL, 2026-12-25). Twin windows and Twin sash windows span a bay
corner, one window for the bay on each side; an inner wall that meets them there stands between the two, where there are
1.6 m and 2.8 m of wall. The rule above moved them off that wall all the same: they had no room there, and each was cut
to half a window without its frame. They stay where they are now, whichever of wall and windows is drawn first, and the
inner wall ends at the face of theirs (`between` in `editor/building.ts`). Classroom windows (0.4 m between the two in the
middle) and a Shopfront leave no room for a wall: the Opening, the Wall, the wall's card and a join of two buildings
refuse to put one in their middle, "An inner wall would cut the Shopfront in two here: Twin windows leave room for it
between them" (`windowsRefusal`). Arches over two bays are as they were: moved off the wall, their ring cut at its face.

A building saved before is drawn as it was until its next edit, a cut pair too (`deriveStored` finds by which day's rules
its parts were made: `RulesAge`). That edit makes the pair whole. The cut wall was two parts or three, each with a paint of
its own: the whole one takes what the half with the windows wore, else another part's, and stays left out only where all
of it was (`pairsKept` in `editor/buildTool.ts`). Classroom windows and a Shopfront cut before stay cut, and the building
can still be edited. Tests in `pairOfWindows.test.ts`. No map format change.

## 10. Phase 1 step 3: MapMaker's actions without the browser, tile presets, the bay inspector, the tour (`wip/mapmaker-1c`, 2026-12-04)

**Headless actions.** `packages/shared/src/editor/mapActions.ts` (`MapActions`) runs the actions MapMaker's buttons
call (import, place, delete, move, turn, set options and parts, scale and variants, paint, flatten, the Build tool's
parts, export) on a map document in Node, through the same shared commands the client runs (`applyCommand` and
`withGroupsTidied`, the inspector's X / Y / Z and facings by `transformCommand`, a prop's drop by `propDrop` on the
ground as the editor shows it). What the client did by itself moved to shared code: a set piece's option and part
switches (`placementWithOption`, `placementWithPart` in `editor/setPieceEdit.ts`, now what the inspector calls).
`tools/maps/apply-steps.ts` runs a step list with it:

    node --experimental-transform-types --no-warnings tools/maps/apply-steps.ts <map in> <map out | -> <steps.json> [more…]

(`SEED=<n>` for repeatable ids; a step MapMaker would refuse stops the run with its reason and writes nothing.) Aldergrove's
south front runs in 60 ms; the browser replay (`tools/maps/replay-steps.mjs`, kept to check a list against the real
MapMaker) took minutes.

Step ops (the lists in `docs/map-briefs/<map>/steps-*.json`): `piece` / `place` (a set piece: `turns` R presses, the
cell, then X / Y / Level, facing, options; `pick: "prop:…"` a prop dropped at a point, never one of the two old asset
packs: docs/CONTENT_PIPELINE.md, "Who made it"), `option` / `options`,
`replace` (the prop inspector's Replace all: `from`, `to` a prop's id, `<id>#<variant>` for a look; `size` as its Size row, `turn` in quarter turns, `count` how many it must find; every piece
keeps its id, place and name; `apply-steps.ts` only), `hide` / `show` (parts), `breakwalls` (every wall of a tile or set piece breakable, or only its `sides`, in its own frame: `["0,0,0:S"]`; `health`, `shots` optional; `off: true`
solid again; not in the browser replay), `role`, `delpiece` / `spdelete`, `spmove`, `delete`, `move`, `prop`, `flatten`, the Terrain
tab's other brushes (`raise`, `lower`, `smooth`, `roughen`, `groundpaint` with `ground`: a ground material's id or
`"base"`, `plants` with `level`: 0 to 4 or its name; each pressed, held and let go at every one of `points`, with
`radius`, `hold` in ms, `strength` and `falloff` as the tab's sliders: docs/MAPMAKER_TERRAIN.md, T1), `ramp`
(`from`, `to`: points; `width`, default 8; `fromY`, `toY`, `blend` optional) and `plateau` (`from`, `to`: corners;
`y`, `blend` optional, `snap: false` for the corners as given: docs/MAPMAKER_TERRAIN.md, T2), `paintrules` (`rules`:
the terrain's auto-paint rules, each `ground` with optional `slope`, `height` ranges and `plants`, or `"starter"`;
`repaint: false` to set them without repainting) and `repaint` (docs/MAPMAKER_TERRAIN.md, T3), `lake` (`at`: its
point, `level`: the water's height, `liquid` optional: docs/MAPMAKER_TERRAIN.md, T4), `river` (`points`: [x, z] from
upstream down, `width`, `depth`, `liquid` optional: docs/MAPMAKER_TERRAIN.md, T5), `tile`,
`preset`, `pathstyle`, `select` (`ed-ambience`, `ed-ambience-indoor`), `theme`, `groundtheme` (`value`: a Ground theme's
id; `keep: true` for "Keep current look"), `level`, and the Build tool's `room` /
`floor` (`rect`), `wall` (`edges`), `opening` (`edge`, `style`, `corner`), `door` (`edge`, `kind`, in a `door_room` one of room size, `opens`: near / press / locked / a button's id,
`startOpen`, `parts` of a door made of parts; MapMaker 2c, docs/MAPMAKER_SHELL.md; a door of its own, in a cell's side, a
free block or a set piece's doorway: `place` with `pick` `scenario:door`, `pos`, `facing` and `door` {`kind`, `size`: room, `parts`, `opens`: near / press / locked, `startOpen`}, later `set` with `door`), `stair` (`bay`, `kind`, `dir`), `erase` (`target`). With `"only": true` a
`wall`, an `opening` or an `erase` of one (`{"kind": "edge", …}`) is for the linked copy whose bay it names and no other
(docs/MAPMAKER_BLOCKS.md 1.5). Then
`roof`; `note` does nothing. A step finds its target by what and where: `find` {piece, at: [x, y, z]} for a
set piece by its anchor cell, {model | kind, near: [x, z], r} for the thing nearest a point, {path: a style or
`"any"`, near: [x, z], r} for the path passing nearest a point; `findAll` for a list.

A surface, a light, a block, a path and the hour (the campus's request 18, `wip/headless-steps`, 2026-12-22):

- `paint` is Structure paint (B). On a set piece it takes `id` or `find`, `part` (its number, counted from 0 as `hide`
  counts), `surface` (`floor`, `walls`, `solids`, `underside`, `trim`, `roof`, `metal`; a block part needs none),
  `material` (null takes the paint off), `tint` (`#rrggbb`, optional) and `scope`: `"part"` (This surface only) or
  `"piece"` (its role across the piece), which must be said. On a tile or a free block `scope` is MapMaker's Apply to
  (`surface`, the default, `sameType`, `level`, `all`). On any of them `"finish"` changes the finish that surface shows
  for the new one wherever the map shows it (Every surface with this finish). Instead of a target it takes a click: `from` (the eye) and `at`
  (the point on the surface); the step stops when something else stands on that line. `probe` with the same `from` and
  `at` paints nothing and answers what the click meets, written as a target a list can use
  (`{"id":"setpiece_…","part":11,"surface":"walls"}`). It refuses what the tool refuses: a ground on a wall, glass, a prop.
- `place` with `pick: "scenario:light:<kind>"`, `"scenario:block:<kind>"` or `"scenario:mover:<kind>"` puts down that palette card (its
  `data-tool`), at `x`, `z` (to the half metre) on the level being edited; `pos` [x, height, z], `facing`, `fields` and
  `selects` follow as in its inspector. A mover (Steam Train, Mine Cart…) is laid out along its `facing`. `pick: "scenario:pad"` puts down a Jump Pad, with `Launch up (m/s)` and `Push forward (m/s)` as its `fields`. The other cards (doors, traps…) have rules of their own and are refused.
- `set` types into a thing's inspector rows without moving it: `fields` for a block's `Width (X)`, `Thickness`,
  `Depth (Z)`, `Pitch`, `Roll`, a light's `Brightness`, `Reach (m)`, `Area radius (m)`, `Blinks per s`, `Colour`, a
  prop's `Scale` (a label may be shortened to its start); `selects` for a block's `Material` (an id or name, `""` the
  theme's floor paint, `"@solids"` its cover paint), a light's `Fixture` and `Area`, a prop's `Variant`. Values are held
  to the rows' ranges as typing them is (the rows are data both read: `editor/entityRows.ts`).
- `path` draws a new road, street or walk: `style` (`asphalt`, `concrete`, `cobble`, `flagstone`, `gravel`, `dirt`, `sand`,
  `planks` or `brick`), `width` in metres (3 if not said) and `points` ([x, z], two or more, in order), as the Paths tool's
  clicks draw it: the first two make the path, each one after adds a point at its end, on the ground as shown by then. The
  answer gives its id, its length and which paths its ends are joined to (`open`: none). `kind` is the pane's "New path is a":
  `road` (if not said), `race` (the track, one a map), `route` (a guide line for bots at the wheel and NPCs, never drawn) or
  `river`; with a kind `style` may be left out (its own). `lay: false` unticks the pane's "Lay into the ground": it is drawn
  on the ground as that is, nothing levelled under it or beside it (a trodden way that ends at a thing standing there).
  Refused: a point within a metre of
  an earlier one of its own (a click there takes hold of that one). Later steps find it by its style and place (`find`).
- `pathmove` (`point`: a number from 0, `"first"`, `"last"`, or `near`: [x, z]; `to`: [x, z]), `pathadd` (`at`: [x, z], in
  the stretch it lies by, or `end`: `"start"` / `"end"` to lengthen the path to there), `pathdelete` (`point` or
  `near`; the path goes with its last two) and `pathlength` (`length` in metres), `pathoneway` (`on` true or false: the pane's One-way, driving bots follow it in the direction of its points only): the Paths tool's drag, Shift-click,
  Delete and Length, the points landing on the ground as shown (`editor/pathEdit.ts`, which the tool calls too). A point goes
  exactly where it is told, as with Alt held: an end by another path isn't put on that one's edge, but is drawn joined to
  it all the same within its reach (docs/MAPMAKER_TERRAIN.md, "Roads and paths that meet are joined").
- `time`: `hour` (0 to 24, kept to quarter hours; null: the sky's own) and `cycle` (minutes a day, `"off"`, null).

These share the editor's code (the paint, path and row functions moved out of the client's tools), and both ways were
compared: the campus session played four held St. Jasper's lists, 68 steps, by mouse and keyboard in MapMaker and got
the same maps, but for one Flatten's soft rim (up to 2 cm: `docs/map-briefs/st_johns/EVIDENCE_2026-12-22.md`, "The same
lists in the browser"). `tools/maps/replay-steps.mjs` knows these steps too; it paints by a click (`from`, `at`), as a
hand does, so a `paint` or `probe` whose target is named by its part stays headless, and so does a `path` whose first two
points lie by a point of another path (a click there takes hold of that one). In `?test=1` new things get their
ids from a fixed row: on a map already edited that way, open it with another `&seed=` (`SEED=<n>` for either tool).

`pathadd` refuses a spot within a metre of one of the path's own points, as a click there takes hold of that point. Beside
another path's point it adds one, and so does Shift-click in MapMaker (until 2026-12-22 that click picked the other path).

A building's card (the St. Jasper's session's four step kinds, `wip/tools-batch`, 2026-12-24), on a building named by `id` or
`find`:

- `rename`: its `name`, 60 letters at most.
- `dress`: what it wears, in `dress`; what is left out stays as it is. `style` (a style's id, null for the map theme's),
  `storeys` (a storey's number: a style, null for the building's), `roles` (a role: `{"material", "tint"}`, a facade, door or
  glass kind, or null), and by the name of its parts (`0:wall:v0,0`: storey, kind, place) `paint`
  (`[{"at": […], "style": {…}}]`) and `hide` (`[{"at": […], "hidden": true}]`). A word, style, role, material or part there
  isn't is refused: a list is typed by hand, and a map in a material the game hasn't got doesn't open again.
- `seat` and `ground`: the card's Placing and Ground. `at` is `"average"` or `"lowest"` (snapped to the ground under it, which
  it follows from then on) or `"free"` (at `y` metres, or where it stands); `ground` is `"fit"`, `"cut"` or `"none"`. A
  shipped piece without a tile (a porch, a bandstand, a corner tower) takes `"free"`, the Height (m) on its card; one with
  rooms or stairs has neither: its tiles would stay behind.

- `unique`: Make unique on a linked copy, named by `id` or `find` (where several copies of one piece stand, `at` says which):
  it gets a structure of its own, and the steps after it for that copy change it alone (docs/STRUCTURE_DESIGNER.md 6). The only
  copy of a structure, and a map with 64 set pieces of its own, are refused.
- `repeat` (docs/MAPMAKER_BLOCKS.md 1.2): a wall's opening again, or things so many times one way. With `edge` ([x, y, side],
  and `level`) and `how`: `every` or `second` (each free bay of its wall, or every second one counted from it), `opposite`
  (straight across, those like it along the wall too) or `above` (the storeys above). With `id`, `find`, `ids` or `findAll`,
  `side` (N, E, S, W) and `times` (1 to 24): that many copies, each touching the one before it. It says how many went in, and
  what stopped it when the room ran out.
- `propgroup` (docs/MAPMAKER_BLOCKS.md 2): a prop group's card clicked at `at` ([x, z]), looking straight down. `piece` names
  the group. By a wall its back goes to it, in a corner its side to the other wall; `turns` is R, a quarter each; `"free":
  true` is Ctrl: no wall, no grid. It says how many things went in, where, and at which wall.
- `dressroom` (docs/MAPMAKER_BLOCKS.md 3.3): Dress a room…. The room at `at` ([x, z]), or a rectangle drawn on the floor in `rect`
  ([west, south, east, north]), on `level`; furnished `as` one of the room types (`office`, `bedroom`, …), with `density` (`sparse`,
  `normal`, `full`) and `roll` (Re-roll counts up from 0). `"clear": true` takes away what it put there. A rectangle that is no room
  is refused with the card's reason.
- `group` and `ungroup`: Ctrl+G on what `id`, `find`, `ids` or `findAll` name, with a `name` if you like, and Ctrl+Shift+G
  on anything in a group. What is in a group already goes into the new one with its group, whole; `ungroup` opens one level
  (docs/MAPMAKER_BLOCKS.md 3.4).

They run what the card runs. Both ways were compared on 24 December: seventeen changes by the card's own controls in
MapMaker and by steps headless, the same building to the last field after each; saved, a fresh page, opened: the same map;
and a map with painted and left-out parts written headless came back the same from Save and Open.

Bot hints (the St. Jasper's session, 2026-12-25): `hint` is the Bot hints tool (Y). `kind` (`choke`, `sniper`, `camp`,
`staging`, `jump`), `at` ([x, height, z]: a floor, a thing's top or the ground within 30 cm of that height), and as its
inspector takes them `facing` (degrees, 0 is +z), `radius` (left out: the kind's own) and `team` (a side's id; left out:
every side's); a jump link's landing in `to`. With `"gone": true` the hint of that kind within a metre of `at` goes.
Advice for bots only (docs/BOTS.md, "Bot hints (map data)"): nothing solid, nothing drawn, no prop.

**Same map as the browser.** `packages/shared/test/mapActions.test.ts` runs nine St. Jasper's and coverage-map lists,
each on the map as it was before the commit that applied it through the browser, and compares what changed with what
that commit changed (fixtures written by `tools/maps/step-fixtures.ts`: the base map brotli'd, the changes without
ids). Set pieces, tiles and map fields match exactly; things too, except under a Flatten: the browser's held brush
levels the ground per frame (about 30 a second), so headless it is run at 30 frames a second and the test allows 15 cm
on heights and checks the ground is level at every brush point and changed only under it. Not compared: 7c-rest and
7d-kit-coverage (they name ids an earlier run printed), fde84f38d (7d, 7e and 8b in one commit with hand edits), 13 at
a43288961 (incremental), 10-gym (Flatten only; 14-gym-pool covers it). Thirteen lists in all match the committed maps.

**Tile presets.** A tile the Build tool covers leaves the Tiles tab and is a preset in the Parts tab (Presets, before
Openings): Corner, T-Junction, Corridor (Clear), Corridor (Windowed), Platform (Railing) (`editor/presets.ts`:
`isCoveredTile`, `presetTiles`). A click places the tile and converts it to parts in one undo step
(`placePresetCommand`: Convert to parts on the tile as placed), so its sides are what the tile would show there: an
end with nothing next to it comes out walled, as the tile's does, and a room built against it with an opening opens
it. Room and Yard (room options) and the Platform (another piece's floor on an upper level) stay in Tiles until phases
2–3. Old maps keep their tiles; no format change.

**Stair tiles as presets (phase 4, vertical pieces, step 1; `STAIR_TILES` in `editor/buildTool.ts`).** The stair tiles
whose shape the Stair part already draws are covered too: **Stairs** (a straight flight two bays wide), **Spiral
Stair**, **Long Ramp** (a long ramp two bays wide) and **Open Stairs** (a straight flight) are presets and leave the
Tiles tab; the Ways up group shows their presets. Placed, the tile becomes that stair standing free on the tile's own
cells, climbing the tile's own way, exactly as the Stair part puts a stair on open ground: a floor of its own under it
and where it steps off, every side open (no walls or ceiling unless the map maker adds them), its landing on the level
above, joined to any building it touches. So the landing takes the bay or two past the tile's cells: with a tile or
building in the way there the preset is refused, with the reason. A two-bay-wide stair on open ground now gets both
bays it steps off into (it had one). Convert to parts takes a placed Stairs, Spiral Stair, Long Ramp, Open Stairs or
plain **Stairwell** (a U stair, in and out on the same side). Old maps keep their tiles.

**The Stairwell and its options (phase 4, step 2, first part).** The **Stairwell** is a preset too (a U stair turning
left), out of the Tiles tab. Its two options were tiles of their own, reached from the tile's inspector; as parts they
are the Stair part's own: **Open under** is the stair's Open treads box on the Building card, and **Below ground** is
the same preset placed a level down (pick the Basement level, then place it): a stair standing below ground has the
ground over it cut out, as every room below ground has (it needs the room cuts of "a tunnel joins a building on any
level"). Convert to parts takes a placed Stairwell with either option on: the open-under one becomes the U stair with
open treads, the below-ground one the U stair a level down with its pit's sides walled, open only where the stair is
stepped onto (`walled` in `STAIR_TILES`). Old maps keep their tiles.

**Fire Escape and Grand Flight (phase 4, step 2, second part).** Two more tiles the Stair part draws with its options:
the **Fire Escape** is the open metal U stair with handrails (stack one a storey from the same bay: a U carries the one
below on up), and the **Grand Flight** is two two-bay-wide flights side by side in one building, handrails where its
stepped parapets were (`flights: 2` in `STAIR_TILES`). Both are presets and leave the Tiles tab; Convert to parts takes
placed ones. Their floors and landings are the building's own (concrete until painted), not the tile's steel grating.
Still tiles, for shapes parts don't have: Watchtower (a 1.5 m lookout), Scaffold Bay (decks at 2 m and 4 m), Seating
Tier and its Vomitorium (rows of seats), Pit (a hole smaller than a bay), Drop Shaft.

**Layouts with boxes of their own (phase 4, step 3).** A layout tile's cover and pillars are plain boxes in its definition (`solids`). Convert to parts, and so the presets, takes a tile with at most 8 of them when each is square to the tile, on or over its floor, and a plain solid (`plainBoxes`: none turned, tilted, see-through, a step, or of kind wall, floor or trim). A box a storey high, at most 1.5 m square and within 1.5 m of a bay corner becomes that corner's post (look Pillar): the Crossroads' four pillars move from 3 m out to its corners, onto the bay grid. Every other box becomes a Block object of the same size where it stood, in the tile's own material, added in the same undo step: the room collides exactly as the tile did (`layoutPresets.test.ts`). The cover keeps its colour (step 4, map format v74): a Block with no material takes the theme's floor paint, or with `paint: 'solids'` the theme's cover paint, built as a `solid` box as a tile's cover is (`blockBox`); converted cover has it, and the Block card's Material offers both (Theme's floor paint, Theme's cover paint). A material chosen for the block wins over either. The Blocks are the map's objects, not the building's: they are selected, moved and deleted by themselves, and moving the building leaves them. The Courtyard's low walls are Blocks and not Half walls, because a Half wall runs a whole bay edge and would close the gap in their middle. Presets from this step: Dead End, Long Corridor, Crossroads, Courtyard (Crates), Courtyard (Low Wall), Courtyard (Ruins), and since step 4 the Corridor (the browser flows that placed it as their test tile place the Room tile now). Rooms with options keep their tile, but a placed one with no layout chosen converts the same way. Not taken: tiles with floors of their own, tiles of two storeys, steps, and ground slabs.

**Decks and steps (phase 4, step 5; map format v75).** Two parts for heights between floors, in the Parts tab's "Decks and steps" group. A **Deck** (a card per height, 0.5 to 3 m; drag bays) is a bay's own floor raised that far over the level's floor: a 0.25 m slab (bays of one height merge), a thin leg under each corner of a slab (the Supports rule), and a rail on every side nobody passes (the Rails rule, decks 1 m up or more): none toward a deck as high, toward steps arriving or leaving there, or where a wall stands. In a building the floor under it stays; on open ground it stands by itself on bays with no floor, and joins what it touches. **Steps** (click a bay, R turns them) are a flight across one bay: risers of 0.25 m on treads of 0.5 m, ending on the bay's far side, where they arrive on the bay beyond. They take their heights from what is round them: up to the deck ahead (1.5 m when there is none yet), from the deck behind when there is one (open treads then), else from the floor (solid). A flight climbs 2 m at most; from a 2 m deck a second flight reaches 4 m, the level above's floor. Shift+click, or Erase, takes a deck or steps out and leaves the bay. Stored as the storey's `decks` list (`BuildingDeck`: `bay`, `height`, and for a flight `steps: { from, dir }`), one a bay, never under a stair; derived in `deckParts` (building.ts); commands `deckCommand`, `stepsCommand`, `deckAt` (buildTool.ts); tests `decks.test.ts`. The **Watchtower** converts with them (`DECK_TILES`) and is a preset: its lookout is the east two bays at 1.5 m (4 m deep on the bay grid, where the tile's was 2.2 m), its steps the south-west bay. The **Scaffold Bay stays a tile**: its 2 m and 4 m decks lie over each other in the same bays and its switchback's flights and landings are 3.2 m and 2.4 m long, finer than the 4 m bays, and a level's 0.5 m floor slab over a 2 m deck leaves 1.5 m of headroom where the tile's planks leave 1.9 m. It needs decks stacked in one bay and thin upper decks; not built.

**Seats and floor holes (phase 4, step 6; map format v76).** Two more parts in the "Decks and steps" group. **Seats** are a flight of steps made of rows (`steps.seats`): risers of 0.5 m, a metre deep, four rows climbing 2 m across a bay, solid to the floor; `full` across the bay, or `left`/`right` with an aisle stair 1.2 m wide on that side of the climb (two bays side by side, aisles together, are a stand with a stair up its middle). Behind a deck or more rows they climb on from that height, to the level above at 4 m. **Floor hole** cuts a 2 x 2 m quarter of a bay out of a building's floor (`holes`, one entry per bay, its quarters by corner: SW, SE, NW, NE); the bay's last quarter takes its whole floor out (`noFloor`); Shift+click makes the floor whole again; never under a stair or in a stairwell. Presets: the **Seating Tier** (two bays of rows to 2 m, two more to 4 m, aisles in the middle; the tile's seat-edge trim is left out), the **Pit** (each bay's inner quarter cut: the tile's 4 x 4 m hole) and the **Drop Shaft** (the south bays with no floor, the north bays' south halves cut: a ledge 2 m deep where the tile's was 2.5 m, its two rails left out). The **Vomitorium** stays a tile: its 3.2 m passage under the top rows is not on the bay grid.

**A passage under seats (phase 4, step 7; map format v77).** Two more values of a flight's `seats`: `passage_left` and `passage_right` (cards "Passage under seats (left)" and "(right)"). The bay is split along the climb: a passage `SEATS.passage` (1.6 m) wide on that side, open at the floor, and an aisle stair across the other 2.4 m (the flight's 0.25 m risers, solid to the floor). A row bridges the passage only where its underside clears `SEATS.clear` (3 m over the storey's floor): a lintel from 3 m up to the row's top. So a first bay (floor to 2 m) is a stair beside open floor, and the bay behind it (2 m to 4 m) roofs the passage with its top two rows. Two bays side by side, passages together, make a way 3.2 m wide, a Round arch's width. The Seating Tier (Vomitorium) is a preset of four such bays (`DECK_TILES`); the tile's trim over the passage's mouth is left out.

**The bay inspector is Tile View on a building.** The Building inspector's "Bay inspector…" (or Enter on the
building) opens Tile View on it (`editor/bayInspector.ts`): a tab per storey, the storey's bays as a plan (north up),
and the picked bay's four sides, each a choice (wall, no wall, an opening) made with the Build tool's commands, one
undo step each. It replaced the bay rows in the Building inspector.

**The tour** (`editor/tour.ts`) now goes: Draw a room (the Build tool's Room in Parts), Add a door (a Doorway on its
wall), a spawn, a pickup, Try it out. A room tile placed from Tiles still counts for the room step.

## 11. Touching structures are one building (`wip/mapmaker-join`, 2026-12-04)

**The owner's report (2026-12-04):** "i cant seem to join simple structures, there seems to be 2 walls i have to work
with, the doors and windows are placed on both sides, makes no sense"; then "when i click and drag to create a large
or small room, i should be able to click and drag elsewhere and if overlapped it joins them".

**What made two walls (reproduced in the browser, `before-*.png`).** Each building draws its outline walls just inside
its own outline (0.5 m), so two buildings side by side had two walls back to back on their shared edge (and two
parapets on the roof, coplanar faces the validation flagged). Three ways got there: (1) **presets** (the old tiles)
placed as their own buildings, next to a room or next to each other; (2) a **room touching two buildings** joined only
the first (when the second's 8 m cell was the same as the room's it was refused instead, "overlaps the Building set
piece", which read as nonsense); (3) a room drawn **over** a building's bays was refused. A door put on such a line
went into one building's wall and the other wall still stood behind it, so it was put "on both sides". Separately, an
**opening on an edge inside a room** (between two bays, no wall there) was refused ("No wall here: draw a Wall first").

**Now:**
- **A Room, Floor or preset joins every building it touches** on its storey (or straight above or below) and every
  building it is drawn over: all become one building, one undo step (`mergeCommand` in `editor/buildTool.ts`; the
  first building in the map's order keeps its placement, name and id, the others' placements and definitions go).
  On an edge two of them shared: an opening either had stays (one opening through one wall), two edges left open stay
  open, else one wall (an inner wall, centred on the line). A room **drawn over** a building's bays takes them in as one
  room: no wall across where it meets them, the outline walls round the union; an opening that stood there keeps its
  wall. A room drawn wholly inside a building says so ("Already part of …"). The hover card says what it joins
  ("joins 2 buildings into one", "takes in the building's bays (one room)").
- **The looks of buildings joined into one** (2026-12-22; `dressAlong` in `editor/buildTool.ts`): the building has the
  first one's style and Materials. Paint and parts left out go along with the others' parts, and so does what their
  copies hold of their own ("Keep current look", older maps: a style, Materials, paint by number), put on part by part, as paint.
  Where both have a part (the wall between two that touch, the post they share) the first one's look stays. A base or a
  deck that becomes one piece over both has the look of the building its south-west bay came from. Roofs go along by
  place (`roofsKept`; docs/MAPMAKER_DRESS.md, "A roof's paint"): where a side of the parapet or a sloped roof goes on over
  both, it has the look of the one it covers most. Not carried: the rails round a stairwell, which are numbered along all
  of a storey's.
- **Maps whose buildings already touch** (built before this, or a building moved against another) draw one wall on
  each shared edge, at derive time (`editor/buildingJoins.ts`, called as set pieces expand): the side with an opening
  draws it, else the building placed first; the other leaves its wall and its parapet there out. Nothing in the map
  changes and nothing is drawn per map; moved apart they draw their own walls again. No format change.
- **An opening inside a room where no wall stands brings its wall** (the wall and the opening, one undo step; on a bay
  corner the wall goes along both edges). The hover card says so in one line: "No wall here yet: the click builds the
  wall with the opening in it".
- **The ghosts.** The Build tool's green ghost shows only what the click changes (a wall the map already draws there is
  not drawn again over it). On the level being edited, a room's roof and parapet belong to the level above (they stand
  on it), so they are drawn see-through like that level's storey; with buildings merged there is one roof and one
  parapet, so nothing shows twice (`after-angle.png`).

**Checks.** `packages/shared/test/building.test.ts` ("touching structures are one building": a room touching two
buildings, the overlap, presets against a room and each other, an older map's touching buildings drawn with one wall and
an opening on either side drawn once, a turned building merged; "an opening … brings its wall"). E2E `editorbuild`
("Join": two rooms a row apart, a room touching both, a preset against them, a door inside built with its wall, undone).
`pnpm perf:mapmaker` green (the merge and the neighbour pass run only where a map has two buildings or more).

**Left for `wip/mapmaker-floors`** (QUEUE): the owner's "designing that floor" (walls, openings, stairs and props placed
freely on the edited level) and, moving up a level, the stair from below showing where it arrives (its stairwell
outlined, its top step, a faint ghost of the walls below), and moving down, the opening the stair needs above.

## 12. Designing a floor (`wip/mapmaker-floors`, 2026-12-04; QUEUE plan item 1d)

**The owner's words (2026-12-04):** "The user should be able to add their own wall designs and stairs, props etc. as if
they were just designing that floor, then they can simply move to the next floor, easily see where stairs meet that
floor etc."

**What refused or surprised on the edited level (found by the owner's flow in a browser: two rooms, a third over both,
doors, a stair, PgUp, build, PgDn), and what it does now:**
- **A Room drawn inside a storey was refused** ("Already part of …: drag past its walls"), and the storey a stair
  brings covers the whole building, so on Level 1 every Room was refused. From 2026-12-04 a Room drawn wholly inside a
  building's storey walled a room round the rectangle. **The owner, 2026-12-11: a Room inside a building adds no walls;
  the user places them** ("if i added a 'room' tile to a larger 'room' it would be redundant … should be left to the
  user in how they want walls placed"; a Room bay clicked inside a large room had put inner walls round that bay, with
  no corner posts). Now (`roomInside`, `roomInsideCommand` in shared `editor/buildTool.ts`): where every bay of the
  rectangle has its floor, nothing changes and the hover card says so as a note, not in red ("ℹ Already part of
  Building's room: draw walls with Wall"; `isBuildNote`); the click does nothing, no undo step. Where some bays inside
  the outline have had their floor taken out, a Room puts the floor back on them (as Floor does), one undo step, and no
  walls; the card says "inside Building: puts its floor back, no walls (draw them with Wall)". A Floor where there is
  floor already: "There is floor here already: draw walls with Wall". A Room on open ground, or joining or extending a
  building past its outline (sections 11 and 13), is unchanged: a new building's outline is walled. Presets and set
  pieces are unchanged. A Room over a terrace drawn with Floor (its outline open) is inside it too: its walls are drawn
  with Wall.
- **Props landed on the roof**: on a building's storey a prop went onto the storey above or its roof (drawn
  see-through, but still in what props land on), or off a parapet to the ground outside. What props land on now leaves
  out a set piece's parts on the levels above the one being edited, as the tiles there are left out
  (`SurfaceBoxes`, client `editor/surfaceBoxes.ts`, `boxLevels` as the view draws levels); with every level shown they
  count again.
- **A stair in the stairwell** of the stair from below was allowed (a flight standing in the hole): refused, "This is
  the stairwell of the stair from below".
- **The hover card** names a stairwell ("Stairwell: the stair from Ground arrives here (open, no floor)"), a room on
  the level above a building ("a storey on Building, over its roof", not "one wall between"), and how a room on an
  upper level is carried ("Drawn on an upper level", below).

**A selected building's outline (owner, 2026-12-11: "what are the yellow lines that outline a tile … seems visually
noisy").** A selected set piece (a building) was drawn as a wire box on every cell of every level, a grid of yellow boxes
over the whole building; the hover highlight (cyan, red with Erase) the same with a fill per cell. Now both draw **one
outline of the footprint per level**: lines along its outer edges at each level's floor and at its top (left out where the
level above has the same cells), and uprights only at the outline's corners, set just outside the walls, in the same
colours (orange: selected; cyan: what a click would pick; red with Erase); the same lines are drawn faint over
everything, so the parts behind a wall or roof still read. A building goes round its own 4 m bays (`buildingBays`), not
its 8 m grid cells; other set pieces and a tile of several cells round their cells; a one-cell tile keeps its box. Over
what is already selected there is no second (cyan) outline: the selected one brightens. The drag preview's outline (moved,
red where it can't go) is the same outline, offset. (The faint pale-blue outlines of the levels above the one being edited
are the level view's cut-away outlines, not the selection: docs/STRUCTURE_DESIGNER.md section 17.) Client `editor/footprintOutline.ts` (pure; test
`packages/client/test/footprintOutline.test.ts`), `editorView.ts` (`setOutlines`, `setPickHighlight`,
`footprintLines`, `setHotSelection`), `setPieceTools.ts` (`pieceOutline`, `pieceBays`). Picture: docs/pictures/mapmaker-select-outline.jpg.

**A wall on the level over a building (owner, 2026-12-11: "why when i want to place that wall, it shows some other tile
with a ceiling being added too? why not just the wall?").** A Wall drawn on Level 1 over a one-storey building joins it
as a bay of Level 1 with no floor (`noFloor`), no ceiling and no roof: the wall and the posts at its ends are all it adds,
and the building below (its roof and parapet) stays as it was (`packages/shared/test/freeBuilding.test.ts`, every edge of
a 3 × 2 building). The ghost shows only what stands on the wall's own bay edges (`wallGhostBoxes`, shared
`editor/buildTool.ts`): a join that redraws a part of the building elsewhere (a parapet split at a new corner) stays
out of it. What else shows on Level 1 there is the level view's guides, not part of the wall: the level below's walls
traced in blue on the roof, and the floor grid round the pointer. Picture: docs/pictures/mapmaker-wall-ghost.jpg.

**Guides between levels** (shared `editor/levelGuides.ts`: `stairLinks`, `stairsArriving`, `stairsLeaving`, `wellAt`,
`wallTraces`; client `editor/levelGuides.ts`, built again only when the map's boxes or the level change, hidden in a
map picture):
- **PgUp onto a level:** each stair from below shows where it arrives: its stairwell outlined in cyan and its top step
  (the last tread, flush with this floor; a ladder's top) in yellow, drawn over the walls so a wall in front doesn't
  hide them; and the level below's walls traced faintly in blue on this floor (walls and the jambs of openings, so a
  doorway below shows as a gap; not floors, lintels or the flight in its stairwell), so this floor's walls can go
  over them.
- **PgDn onto a level:** each stair leaving it shows the opening it needs in the floor above: an amber outline under
  the ceiling with posts at its corners (the opening itself is cut by the building, as before).

Nothing is stored: no map format change; maps stay data. **For 1.5 (the Structure Designer):** its floors "designed on
their own with the floors above and below ghosted" are these guides and these rules; nothing here is tied to the map's
level strip beyond the level number.

**Checks.** `packages/shared/test/levelGuides.test.ts` (a Room inside a storey: a note where the floor is all there,
a floor taken out put back with no walls and its undo, on the storey a stair brought, over a terrace; no stair in a stairwell; a stair's links, well and top step
against the drawn top tread, turned; the traces), `packages/client/test/surfaceBoxes.test.ts` (a prop dropped on Ground,
Level 1, every level shown). E2E `editorbuild` ("Designing a floor": the guides on Level 1 and on the ground floor, the
stairwell card, a Room inside Level 1: a note, nothing changed, a drum on Level 1's floor, undone). `pnpm perf:mapmaker` green.

**Left (QUEUE):** ~~the storey a stair brings still copies the whole storey below (walls round all of it and its roof)~~
(section 13); a room standing in the air has no supports until phase 2; ~~old tiles' stairs get no guides (buildings only); a prop
dropped over a stairwell stands at the level's height over the hole~~ both done in 1.5 part B2b (docs/STRUCTURE_DESIGNER.md
section 18: tile stairs' guides from their steps as drawn; a prop over a stairwell drops onto the stair or floor below).
The Build tool's Post part (Post, Pillar, Column) and the automatic posts and capped wall tops are also there.

## 13. A stair brings a small landing floor (`wip/mapmaker-landing`, 2026-12-05; QUEUE plan item 1d, point a)

**The owner's decision (2026-12-05): "Small landing"**, then: "The landing at the top shouldn't have walls or ceiling
unless user adds it as design." Until now a stair copied the whole storey below to the next level, walls and roof round
all of it, so a stair from a big hall gave a big upper floor to carve up. Now a stair adds only a **landing floor** on
the level above; walls, a roof and the rest of that level are the user's to add (Wall, Room, Floor).

**The landing** (`stairLanding` in shared `editor/buildTool.ts`, used by `stairCommand`; frame bays):
- **Its bays:** the stairwell (the stair's bays: a flight's two, a ladder's one; open, no floor) and the bay it arrives
  in: a flight's bay straight on past its top, a ladder's the bay over the wall it stands against. That bay must be over
  the storey below and not another stairwell; else a bay beside the top of the stairwell (either hand), else beside its
  bottom. With none (a one-bay ladder room, say), the landing is the stairwell alone.
- **Floor only:** every outline edge is stored left open (`'open'`, as a Floor's terrace, section 8), so no walls stand
  on it, and with no walls the roof rule (section 8: rooms with a wall or opening round them) puts no roof over it. Its
  floor is the arrival bay's slab, flush with the roof of the storey below round it; the storey below keeps its own roof
  and parapet elsewhere (the parapet stops where the landing is, as it stops under any storey above). No railing is
  added: none of the Build tool's rules asks for one (a Floor's terrace has none either), and the set-piece check and
  the map's load and face checks pass (tested). The edges of the stairwell and the landing's outline over the building's
  walls are open drops, as any terrace's.
- **Where the storey above is there already** (a second stair, or a level drawn first), the stairwell and the arrival bay
  join it; the hover card then says "Arrives on Level N's floor (its stairwell opened)".
- Erasing the stair refills the floor over it, as before; the landing stays (Erase takes its bays; undo the whole step).

**Drawing the rest of the level.** A Room drawn on that level beside the landing joins it (section 11: one building; the
room's side on the shared edge stays a wall, as any Room against a Floor); drawn over the arrival bay, it takes the
landing in as one room, no wall across; drawn inside the joined storey, it adds no walls (section 12; owner, 2026-12-11). Walls drawn round
the landing with Wall make it a room, and then it is roofed like any room.

**The hover card** over a bay with Stair in hand: "Climbs east to Level 1 · …", then "A landing floor on Level 1 (no
walls or roof): draw the rest with Room or Floor" (or the line above when the storey is there), then "Click to build ·
R turns it".

**Maps made before.** A building's storeys are stored data (`building.storeys`), never worked out from its stairs, so a
map whose stair brought a whole storey keeps it, drawn as before (tested: the stored building and its parts unchanged).
No map in `maps/` has a building with storeys above the ground yet. **No map format change** (still v60).

**The level guides** (section 12) work from the stairs and the boxes as drawn: PgUp onto Level 1 shows the stairwell
and the top step on the landing, PgDn the opening above; unchanged.

**Checks.** `packages/shared/test/building.test.ts` ("a stair brings a small landing floor": its bays, every outline edge
open, no walls or roof on it, the hall's roof round it, the set-piece check, the map loaded and no coplanar faces, one
undo step; Room beside it and over its arrival bay joining; a flight against the far wall, a ladder, a second stair onto
a storey already there; an older map's whole storey kept), `levelGuides.test.ts` and client `surfaceBoxes.test.ts` (the
rest of Level 1 drawn before designing it). E2E `editorbuild` (the stair's card and its landing floor; the rest of
Level 1 drawn with Room, joining it; with `E2E_SHOTS`, `editorbuild-landing-*` pictures of a 6 × 4-bay hall: its stair,
Level 1 with just the landing floor, a room drawn over its arrival bay).

## 14. Alt-click picks one part of a building (fix batch 2026-12-11b)

The owner wanted to delete one floor tile by a stair in a building three storeys high and could only select the whole
building (a building is a set piece: "selects as one"); Shift+click with the Build tool's part did it, but was hard to
find. Now, with **Select**:

- **Alt-click (Option-click on a Mac)** on a building picks the **one part under the pointer**: what the pointer's ray
  hits first of the building's parts as drawn (the levels above the one being edited are cut away, so the ray goes
  through them; with Show all levels on, everything counts). A slab is the floor of the level it is on where that level
  has a floor on the bay, else the ceiling (or roof) of the level under it (one slab stands at each level's height, so a
  ceiling under a floor is that floor); a stair's step or rail is its stair; a wall, opening or door its bay edge; a
  corner its post. With nothing drawn under the pointer (the plan view), the part at the pointer on the level being
  edited: the same rule as the Build tool's Erase (a post near a corner, a wall or opening within 0.9 m of a bay edge,
  the stair on the bay, else the floor; a bay with no floor gives its ceiling). One rule for both, in shared
  `editor/partPick.ts` (`buildingPartAt`, `slabPartAt`, `edgeStyleAt`, `partTargetName`).
- The part is **marked red** on the view (the Erase ghost, drawn over everything, and its outline on its level), the
  move handle and turning ring hide (they act on the whole building), and the inspector names it ("Floor · Level 1 · bay
  R6 of Building") with **Delete** and the hint "Alt-click (Option-click on a Mac) picks one part; click selects the
  whole building".
- **Delete** (the key, Backspace, the tool bar's Delete, the inspector's button, the right-click menu's "Delete floor")
  runs `eraseCommand` on that part: one undo step; nothing stays selected after, so a second Delete never takes the
  building. A refusal ("A stair stands here: Erase the stair first", a stairwell, "the ceiling here is … floor on the
  level above") is shown in the inspector and said in a toast; nothing changes. An opening deleted goes back to wall; an
  outer wall deleted is left open.
- **Esc**, a plain click, any other selection or any edit (undo and redo too) let the part go.
- The status line and the hover card over a building with Select say "Alt-click: pick one part (floor, ceiling, wall,
  stair)", and the inspector of a selected building says it too.

Code: client `editor/partPick.ts` (the face to part, the inspector section, the delete), `editorInput.ts` (the
Alt-click, `preventDefault` so Option-click reaches it), `buildTool.ts` (the mark), `editorApp.ts` (`partPick`,
`setPartPick`). Checks: `packages/shared/test/partPick.test.ts`, `packages/client/test/partPick.test.ts`, and the
`editorfree` flow (a two-storey room with a stair: the status line and card, a click selecting it whole, Alt-click on
Level 1's floor, Delete and one undo, the roof picked from Level 2, the right-click menu, Esc and a plain click, a
refusal). Picture: docs/pictures/mapmaker-alt-click-part.jpg.

**Alt-click again (fix batch 2026-12-11c).** From MapMaker's angled view the ray over a room's edge meets its ceiling
slab (which sits on the walls) before the wall's face, so the owner had to delete the ceiling to pick the wall under it.
Now an Alt-click lists **every part of the building the ray passes through**, nearest first, with the same cut-away
levels skipped (`Hover.pieceFaces`, client `partsFromHits`): each face hit names its part as above (a slab's side face,
as the ray meets a ceiling's edge, is that slab too, and a roof's parapet the slab it stands on), and right after the first hit comes the part the Build tool's
Erase rule gives at that point on that part's level when it is a wall, an opening or a post (so a wall within 0.9 m of
the bay edge under a ceiling's edge is listed though the ray never touches its face). Each part once. The first is
picked; each **further Alt-click on about the same spot** (within `PART_AGAIN_PX`, 6 screen pixels) with that part still
picked picks the next one, wrapping round to the first (`stepPartCycle`). Moving the pointer away from the spot, any
other click (which lets the part go), an edit, or another building starts again from the first hit. The inspector says
what comes next under the part's name: "Alt-click again: North wall", or "Alt-click again: back to Ceiling" when it
wraps (no line when only one part is there); the hover hint and the status line add "again for the part under it".
Delete works on the picked part as before. (The turning ring, hidden while a part is picked, no longer takes a press
there either: a second Alt-click on its line went to the ring before, `editorApp.ts`.) Checks: `packages/client/test/partPick.test.ts` (a ceiling over a wall's
top gives ceiling, wall, floor; the Erase rule's wall without its face; no duplicates; stepping, wrapping and starting
again) and `editorfree` (from Level 2, the roof's edge picks Level 1's ceiling and names the wall; Alt-click again picks
the wall; Delete takes out only it; one undo). Picture: docs/pictures/mapmaker-alt-click-again.jpg.

## 15. Ctrl+drag draws a selection box anywhere (`wip/mapmaker-box-select`, 2026-12-14)

**Why.** After adding a second floor over the first, the owner wanted the second floor's middle gone and its edge kept
(a gallery round an opening). Box select only started on empty ground, and on a floor every press hits the building, so
it took about ten Alt-clicks, one floor at a time. Owner's choice (2026-12-14): **hold Ctrl (⌘ on a Mac) and drag,
anywhere, to draw a selection box**, over tiles too, on the level being edited. Alt-click still picks one part and steps
through what is under the pointer.

- **Ctrl+drag or ⌘+drag** with Select starts the box wherever the press is: on a tile, a building, a thing, the move
  handle or the turning ring. It never moves, picks a part or steps through what is under the pointer. **Shift+Ctrl**
  adds to the selection (the floors a box picked before stay picked). A Ctrl/⌘ click without a drag selects nothing,
  as a click on empty ground does (it opens no path).
- What it picks, on the level being edited: tiles, set pieces and things whose middle is inside the box, as box select
  always has; a **building wholly in the box** is selected whole; a **building only partly in it** gives the **floors
  of its bays whose middle is in the box** (`floorsInBox`, shared `editor/partPick.ts`; bays with a stair, a stairwell
  or no floor are left out). They are marked red as an Alt-click part is, the building is selected (as for Alt-click),
  and the inspector names them ("4 floors of Building · Level 1") with a Delete button. A plain drag on empty ground
  works as before (a building partly in that box is still picked whole by its middle).
- **Delete** takes out the floors and everything else the box picked whole, as one undo step (`boxDeleteCommand`,
  client `editor/partPick.ts`; `erasePartsCommand` in shared). Each floor goes through `eraseCommand`, as an Alt-click
  Delete does, **and the ceiling under it goes too**: without that, the level below's room gets its own ceiling at the
  same height where the floor was (the room rule) and nothing looks gone. The edge's floors, the walls, the level's own
  ceiling and the building stay. A floor Delete can't take out is left, and the toast says how many and why.
- **Mac Ctrl-click:** Chrome on a Mac sends Ctrl-click as a left press (with a context-menu event that MapMaker already
  swallows); MapMaker's own menu opens on a right press, so nothing it did is lost. Held Ctrl or ⌘ already meant "move
  without snapping" during a Select drag of things (`FREE_PLACE_KEYS`); that still works if Ctrl goes down after the
  drag has started (the snap reads the held key each move), but a drag can no longer *start* with Ctrl held.
- Shown in the Select tool's hint line, the `?` keys list (Mouse: "Ctrl+drag") and the inspector's line under the
  floors. Checks: shared `partPick.test.ts` (floors in a box, a whole building, stairs, one-step Delete, refusals, the
  slab opening), client `partPick.test.ts` (Delete with tiles too, one undo step through the app), and `editorfree`
  (a 4 × 4-bay room with a second floor: a Ctrl+drag from on top of the floor draws the box and moves nothing, picks
  the middle four floors of Level 1; Delete takes them and the ceiling under them out; the building stays; one undo).
  Picture: docs/pictures/mapmaker-box-select-before-after.jpg (left: the box's four floors picked, marked red, from
  above on Level 1; right: after Delete, the edge left and the ground floor seen through the opening).

## 16. Long buildings, and the most a map holds of one (`wip/fix-long-building`, 2026-12-22)

**A part over 64 m.** A map's block is at most 64 m along and across. In a building more than 16 bays long the floor,
the ceiling, a parapet, the roof, the base or a deck came out as one longer block: the Build tool's ghost vanished and
release built nothing. Such a block is laid as several equal ones now, end to end (`blockLengths`,
`editor/buildingShapes.ts`). It is one part still, with one address (a floor: one per bay it covers), so a click
paints it whole, in one step, and leaving it out takes it all. Its texture lies in world metres and runs on over the
joint, and no face is drawn there. A building up to 16 bays a side is made as before, part for part.

**In sections (LONG-BUILDING, 2027-01-02; design: docs/design/2027-01-02-long-building.md).** The limits below are one
piece's. Where a building on the map goes past one, the Build tool parts it into sections by itself, each an ordinary
placement within the limits, so one building can go from level -16 to 16 and on sideways. No limit is raised and the map
format is the same. The Build tool and the inspector have it as one building: one click selects it, and moving, turning,
mirroring, copying, paint, style, Materials, Alt-click, linked copies, Make unique, seats and Dig basement (also under a
basement) take all of it. A door's rule follows the door when a cut puts it in another section. Shared code: `asOne`
gives the map with each such building in one piece, `parted` takes an edit made there back to the map
(`editor/parting.ts`); `editor/buildingSections.ts` finds the sections of one building, `editor/buildingJoins.ts` has
what stands at a cut. An edit makes again only the sections it changes. What fits in no section is refused in the words
below with the level, and nothing changes.

Still one piece, refused in the same words: a structure in the Structure Designer (a building in sections doesn't open
there) and one saved to your library. Exploding a building in sections takes all of it apart.

Checks: `packages/shared/test/buildingSections.test.ts` (the sections together are the building in one piece, part for
part; a body walks from level -16 to 16 and back, and bots find the way; undo, save and reopen after each kind of edit).

**The limits.** Every step that writes a building refuses one a map can't hold, in these words (`BUILDING_LIMITS`,
`editor/building.ts`); before, most were built and the map could then be neither saved nor opened again. The numbers
are the format's, counted by hand: a drag asks at every move, and the format's own check takes about 5 ms on a building
of 1,000 parts (counting: 0.01 ms). The Structure Designer refuses a part that can't join the structure, and a Save, the
same way; Save runs the format's check too.

| What | The most | Refused with |
| --- | --- | --- |
| Reach, each way from the cell it was started in | 32 cells (256 m) | Too long: a building reaches at most 256 m from where it was started |
| Ground it covers, all storeys together | 256 cells | Too big: a building covers at most 256 cells (1,024 bays) |
| Levels up (its roof counts as one) and down | 8 and 8 | Too tall: a building goes at most 8 levels up from where it was started, its roof counted, and 8 down |
| Storeys | 16 | Too tall: a building has at most 16 storeys |
| Ways in, one per side of a cell and storey | 256 | Too many ways in: a building has at most 256 doors and openings in its outer walls |
| Parts | 1,024 | Too many parts: a building has at most 1,024 (every wall, floor, post and rail is one) |
| Stairs and ladders on a storey | 32 | Too many stairs and ladders: a storey has at most 32 |
| Decks and steps on a storey | 256 bays | Too many decks and steps: a storey has at most 256 bays of them |
| Floor holes on a storey | 256 bays | Too many floor holes: a storey has at most 256 |

Checks: `packages/shared/test/longBuildings.test.ts`. One more refusal isn't about what a map holds: an inner wall in the
middle of Classroom windows or a Shopfront ("Windows where an inner wall meets them", above).

**Drawn on an upper level.** A room (or any other part) on an upper level is carried by what lies under its bays, from
Ground up to it (`builtUnder` in `editor/buildTool.ts`; the building it joins doesn't count):

| Under it | What carries it | The card says |
| --- | --- | --- |
| Open ground, paving too: a street, yard or other open tile with nothing in it over a step high, a Floor with nothing on it or round it | posts from the ground (the Supports rule) | no building under it: it stands on the ground level, supports carry it down |
| Something built under any one of its bays: a building's bay (turned, mirrored and linked copies too), another set piece's cell or a tile's | nothing: its supports are off (until 2026-12-22 the posts went down through the house). "Supports here" on a bay's card turns them on | it stands at its own level, with no supports under it |
| Open ground, from level 8 up | nothing: on posts it would be too tall | the same |

Below level 8 its datum is Ground all the same: what is drawn under it or beside it later is its ground floor, not a
basement. The Problems list names a floor that stands in the air; one right on the roof of another building, or on a set
piece or a tile, isn't in the air. Right over the roof of a building it joins it is a storey of that building, as before.
In the Structure Designer everything drawn is one structure, so a room there joins it on its supports ("part of the
structure: supports carry it down"): inside one building the posts stand on the roof of the room under them, never in it
(docs/MAPMAKER_SHELL.md, "Supports"). The doors of a copy placed on a level over a house are an upper floor's: the check
of door sills against the ground outside passes them over (`map/doorSills.ts`; its "Fit ground to it" would bury the
house). Checks: `packages/shared/test/roomAbove.test.ts`, `supportsBays.test.ts` (what a post stands on),
`doorSills.test.ts`, `packages/client/test/buildToolDrag.test.ts` (the card).
