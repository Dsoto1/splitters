# MapMaker's shell (MapMaker 2a: one grid and the shell)

What MapMaker 2a changed round the view (docs/QUEUE.md "2a One grid and the shell"; docs/EXPERIENCE_REVIEW.md 7.1,
8 and 9, answers 2, 3, 4 and 8). Nothing here is stored in the map: old maps load and play the same, and no map
format number changed.

## One grid, with names

- The **4 m bay grid is always on**, on the storey being edited; every second line (the 8 m tile) is stronger. View →
  Grid says "always" and can't be turned off (a browser that kept "grid off" from before shows it anyway). Full grid
  and Snap are as before.
- **Every bay has a name**: a row letter and a column number, "C4" (shared `editor/bayNames.ts`). Rows run from the
  map's north edge (A, B … Z, AA, AB …), columns from its west edge (1, 2 …). The edges are the playable boundary
  (the map's bounds, else its terrain); a map with neither (a sky map without a boundary) names the 40 × 40 bays round
  the middle. Bays outside have no name ("Outside the map").
- Where the names show: the column numbers along the north edge and the row letters along the west edge, in the view
  (every second bay, one atlas mesh, `edBayNames`) and in Plan view's margins; the status bar's **Bay C4** under the
  pointer; the pointer tag on the level ("Ground · C4"); the hover card ("bays C4 to D5" for a tile's cell, a
  building's bay); the Build tool's preview ("6 × 4 bays · 24 × 16 m · C4 to H7"); Plan view's scale bar ("· 5 bays");
  the counts start with the map's size ("40 × 40 bays · 160 × 160 m").

## New maps start with parts

- New map has **Start with**: *A room of parts* (the default: a 2 × 2-bay Room with a door in its south wall, made with
  the Build tool's own commands, round the spawn) or *An empty site* (the ground and the spawn). No tile room any more.
- MapMaker opens Build on **Parts**; Tiles is still a tab of Build.

## The File menu

One **File** button in place of the six file buttons (`fileMenu.ts`); the items keep the old ids:

| Item | What it does |
| --- | --- |
| New map… | the New map screen |
| Open… | saved maps, drafts and templates |
| Save (Ctrl+S) | the **first Save asks the name** (a dialog, the name pre-filled; a new name is one undoable rename); a saved map saves at once |
| Versions… | the map's last ten saves, Restore on each (a map never saved says so) |
| Export file / Import file… | as before |
| Play with friends… | saves the map (asking its name the first time; refused while it has errors), then the menu's Match Setup opens on it set to **Host online** (a join code and an invite link) |
| Publish… | the owner only |

## Test leaves the workspace bar

- The workspace tabs are Build, Props, Gameplay, Logic, Environment and Paths.
- **▶ Play test** (F5) and **▶ Here** (Shift+F5) stay on the top bar; Play test's **▾** holds the bots and their skill.
- **Bot test** is View → Bot test (and the tool bar's ⋯ menu); **Plan view** is View → Plan view, K, the ⋯ menu and
  the Plan button on the level strip.
- **Measure** is on Build's and Gameplay's tool bars, **Notes** and Bot hints on Gameplay's (a bar stays at ten tools for a laptop); every tool is also in the ⋯ menu.

## The Map card

Map settings became the **Map card** (the title, the rail's Map entry, the empty inspector's "Map card…"): the same
fields, moved into five folding sections (each remembered in this browser; About open at first):

1. **About**: name, description, category, size ("Built on" bays · storeys), picture, card shot, notes.
2. **Modes and players**: mode, also offered, team setup, players, players by mode.
3. **Rules**: weapon set, combat rules, bots, everything breaks, physics (gravity, falls), boundary.
4. **Look**: Structure and Ground themes, sky, time of day and weather, blood.
5. **Saves and publishing**: Versions, Export, Play with friends, Publish (owner); the map ID, tier and test map.

## Problems as pins

Each problem with a place on the map (its tile, thing or structure) is a **numbered pin** over the view, the number it
has in the Problems list (where pinned rows show their number in its colour; a thing with several problems has one pin, "2, 3", coloured by the worst); a click (with Select in hand; other tools reach through the pins to what they build or paint) selects and
frames it, as the list's row does (`problemPins.ts`). Map-wide problems have a number but no pin. Pins show for the level being edited
and below, not in Plan view or the Structure Designer, at most 40. They are steady badges (Reduce flashing: nothing
blinks or pulses), editor-only, never in play. View → Problems as pins turns them off (remembered in this browser).

## Tests

The e2e flow `editorshell` checks the new map's start, the bay names (status bar and view), the File menu's Save
naming and Versions, Play test's ▾, the Map card's sections and the pins. Flows written for the old tile starter get
it from `newMap(page, size)` (an empty site plus the one `core.room` tile, as old maps still have); `newMap(page,
size, { start: 'room' })` makes the new start.

# MapMaker 2b: Adapting

A building of parts adapts to its footprint (docs/QUEUE.md "2b Adapting"; map format **v65**). Each part a building
has comes from a rule over its bays, walls and openings (shared `editor/building.ts` `deriveBuilding`, now returning
each part's rule; `editor/buildingShapes.ts` the shapes; `editor/adapting.ts` the rules' words, "Why this shape?" and
the checks). **Old maps load unchanged**: a building's stored parts are what is played until that building is next
edited (the v63 → v65 step changes nothing), and the hover says so ("drawn before MapMaker 2b").

## The rules

- **Corners**: the posts where walls meet (B2b's; the switch is the Posts row's None).
- **Ceilings**: a room's ceiling (the storey above's floor, else a roof slab). Switch: Ceilings off leaves the rooms open
  to the sky (or to a roof over them).
- **Roofs from the footprint**, the building card's Roof: Flat (with a parapet), None, **Gable**, **Hip**, **Lean-to**
  and **Dome** (the `cone` kind). One roof over each rectangle of the top storey's roofed bays; the gable's ridge runs
  along the longer side, the lean-to rises to the north or east, a square hip is a pyramid. 35° (a lean-to 25°), its top
  always under a storey (rise at most 3.5 m), everything inside the outline (no eaves past the footprint). A **solid
  wedge**: courses of 0.5 m fill it under a tilted skin (0.25 m), with barge boards and a ridge cap, so nothing stands
  inside it and shots stop in it. No new engine primitive: tilted blocks (`pitch`, `roll`) the map already has, so
  physics, the navmesh and the faces are as for any block. A pitched roof has no parapet; the dome keeps the drum's.
- **Fitted stairs** in **sockets** (the Build tool's Stair parts: Stair, L stair, U stair, Spiral stair, Ramp, Ladder;
  R turns them). Every flight is 3 m wide (a bot's navmesh keeps 0.8 m off each edge):

  | Kind | Socket | Stepped onto from | Arrives |
  | --- | --- | --- | --- |
  | Straight, Ramp | its bay and the next (1 × 2) | the bay behind its first step | past its top (else beside it) |
  | L | 1 × 2 and the bay right of the top (3 bays) | the bay behind | right of its top bay |
  | U | 2 × 2: up its bay, back down the one to its right | the bay behind | behind where it comes back down |
  | Spiral | 2 × 2 round their shared corner, ¾ turn | the fourth bay of the socket | over that fourth bay |
  | Ladder | its bay | its bay | over the wall it stands against |

  An L, U, spiral or ramp arrives only where its shape leads (refused, saying where, when that bay isn't in the building);
  a straight flight keeps phase 1's side landings. The stairwell above is open over the socket (a spiral's fourth bay
  stays floored: it is where you arrive). **Change stair type** (the building card's Stair rows) offers only kinds with
  the same socket and way out: straight ⇄ ramp. Placed without a direction, a stair turns to have room to step on and
  floor to step off.
- **Stairwell rails**: the floor round a stairwell gets a railing on each open side but the one the stair arrives over.
  Switch: Rails.
- **Supports** (1d's open point (b), "a room standing in the air has no supports"): a floor with no storey of the
  building under it (an overhang, a balcony, a room drawn on Level 1 over open ground) is carried by posts at its
  outline's corners, down to the building's floor below or the ground level, with a footing on the ground, a beam under
  the outline and knee braces on posts over 3 m (never lower than 2.25 m over the foot). Timber for a timber building,
  else stone, half a footing in from the outline. A room drawn on an upper level over open ground is stored on the
  ground level (its storey on the level drawn), so its supports reach the ground. Switch: Supports.
- **Dig basement** (the building card): a storey under the ground floor with every bay of it, walled round, and a
  straight stair up placed where every floor stays walkable; then the Basement level is in hand. The ground is cut round
  it by the structure's ground step (docs/STRUCTURE_DESIGNER.md section 14). A basement's outer walls take doors, never
  windows (they hold back the ground).

The switches are stored per building in v65's `building.off` (`ceilings`, `supports`, `rails`; absent: all on).

## Seeing why

- **The hover** (Select, on the part's level): "Made by Roof: The building's Roof: Gable over each rectangle…", the rule
  and what it did (`partRuleOf`, one derive per building per document).
- **Why this shape?** on the building card: every rule with how many parts it made and why, with an on/off switch for
  Corners, Ceilings, Rails and Supports (each one undo step). The panel stays open as the card redraws.
- **Checks** on the card: **Walkable** (every floor can be walked to from the ground storey's doorways and open sides,
  through doorways and open edges, up and down the stairs from where you step onto them; a flight whose first step is
  against a wall says so), **Headroom** (a stair whose stairwell is closed over it, or with no floor at its top) and
  **Air** (a storey in the air with Supports off). In bay names: "Level 1: 3 bays can't be walked to … (C4, C5, D4)".
- **More's** Add supports, Add ceiling and Build up are hidden while only buildings of parts are selected (they adapt by
  themselves; asked anyway, a toast says how), and stay for tiles, blocks and set pieces of tiles.

## 2a's leftovers

- The **bay names** along the north and west edges lean back toward the camera (50° from upright) and grow with the
  camera's distance, in quarter steps up to 2.5 × (no shimmer while zooming); their near edge stays 0.4 m outside the
  build area, so they never cover a bay.
- **Plan view's pointer tag** (and the status bar's bay) says the bay under the pointer as soon as Plan opens or closes,
  without a mouse move.

## Decisions (where the review was silent)

The wedge from tilted blocks (no engine primitive); no eaves past the footprint; the gable ridge along the longer side;
one roof per rectangle (an L-shaped top meets in two roofs, no valley pieces); the dome drawn as a stepped dome;
sockets 3 m wide with room to step on (from bot navigation: a 1.5 m flight has no navmesh), so the L takes 3 bays and
the U and spiral 2 × 2; L turns right (R turns it round); supports to the floor below or the ground, never through a
floor; rails round stairwells only (a terrace's edge is the user's railing); Dig basement adds a straight stair; the
"before" pictures are the same scene with the rule off (or phase 1's straight stairs).

## Tests (2b)

`packages/shared/test/adapting.test.ts`: each roof inside its rect, under a storey, no tilt past 45°, solid through, the
footprint check clean (tilted blocks checked by their eight corners now, `map/setPieceCheck.ts`); each stair kind's socket
and arrival, its top level with the floor, **a bot's route in at the door, up it and back down** (the navmesh), the
refusals, Change stair type; rails; supports (posts, footings, the room's ground level, bots walking under it); each
part's rule, the hover's lookup, the switches; the checks; Dig basement (one undo step, no windows); cover (a wall, a half
wall, a roof); v65 (an old building's stored parts kept). The e2e flow `editoradapt` drives the card, the palette, the
hover, Dig basement, More, the bay names and Plan view's tag, and takes the pictures `docs/pictures/mapmaker-2b-*.jpg`.

# MapMaker 2c: Openings on the wall

A wall's openings and its doorway's door live on **the wall's card** (docs/QUEUE.md "2c Openings on the wall"; map format
**v66**). With Select, click a wall: of a building of parts, or a tile's side. The card says where it is ("north side
of C4", the storey) and its cover ("full: bullets stop"), and the wall gets a steady outline (no blink).

## The card

- **Built as**: wall, half wall, window, arch, slit, doorway, arched doorway, gap or none (a building wall; an opening too
  wide for one bay is made a corner opening, as the Openings tool did). Quick buttons for the common ones: Door, Double
  door, Window, Arch, Slit, Gap. A tile's side has the tile edge styles (Auto says what it resolves to) and Glass.
- **Its door** (a doorway only): **Kind** (from the building's look, or a door style), **Opened by** (Walking up, Pressing
  E, Locked: a rule opens it, or a button on the map), **Starts open**, and "Logic names it: Door in Building (north side of L19)" (the name in the rules' door lists; its id on hover).
  - A building's doorway keeps its door in the wall's edge (`BuildingEdge.door`: kind, locked, startOpen, press, team and
    a `ref`), so moving, joining and resizing a building carry it. The door part gets the id `sp_<placement>_d<ref>`,
    kept across edits, so logic (Open door, Close door, Toggle door) can name it; the logic panel's door list offers
    these doors ("Door in House 2 (north side of C4)").
  - **Arched / double**: the doorway becomes an arched doorway (`door_arched`), its door the arched kind.
  - **A button**: the door is locked and the card writes the rule "button pressed → toggle this door"; picking
    anything else takes that rule away (only a rule of exactly that shape: one the user wrote stays).
  - A tile's doorway holds a **door entity**, as before: "Hang a door" places one fitted to the doorway; the card edits
    it (kind, opened by, starts open, the same button rule).
- **Linked copies** share the wall (and its door's options); a button's rule names the copy that was clicked.

## What retired

- The **Walls tab** (Build's advanced pane) and the **Walls tool** (toolbar and the O key, now free). The edge tool is
  still there for scripts and old flows (`setTool`), out of reach of the menus.
- **Door leaves leave Gameplay's palette.** Doors are made on a wall's card now. Existing door entities still load,
  play and edit in the entity inspector. Gameplay keeps the free-standing ones in **Gates & Force Fields**: portcullis,
  garage door, roll-up door, bookcase door and force field.
- The `door` step (`editor/mapActions.ts`, docs/MAPMAKER_BUILD_TOOL.md "Headless actions"): `{ "do": "door", "edge": [x, y, "N"], "kind": "oak", "opens": "press" }`
  (`opens`: near, press, locked, or a button's id).

## Old maps

**Old maps load and play unchanged**: v65 → v66 changes nothing. A building drawn before 2c has doorways with no door
options; its doors are played as before (the look's door, opens as you walk up) with their old index ids, and get a
`ref` id the first time their card changes them. Door entities in tile doorways are untouched. Bots path through doors
as before (the door part is still an `auto` door).

## Decisions (where the review was silent)

The door's options in the edge, not a separate list (edits that rekey edges carry them); a door's id from its own `ref`,
not its index (other parts' ids shift as a building changes); "opened by a button" as a lock plus a written rule (the
user sees and can edit the rule in Logic) rather than a new door field; a window or wall over a doorway drops its door,
setting a doorway again keeps it; the picked wall is the face under the pointer (upright faces only; floors and roofs
keep the building's card); tile doors stay entities (a tile side has nowhere to keep options); the "before" picture is
`docs/pictures/review-mm-doors-three-palettes.jpg` (doors in four places).

## Tests (2c)

`packages/shared/test/wallCard.test.ts`: the wall under a click (and a corner opening's far half), the door's options
and id, the ref kept across edits and dropped by a window, an arched door, the refusal off a doorway, undo, **a bot's
route from outside to inside through the door**, the button rule added, re-picked and removed (the logic validates),
the logic panel's door list, a tile side's door and middle, v66 (an old map's played entities unchanged);
`mapActions.test.ts` the door step; `keymap`, `palette` and `editorLayout` tests for what retired. The e2e flow
`editorwalls` drives the card on a building wall and a doorway (Window, undo, Door; kind, Pressing E, a button and its
rule, the logic panel's list, back to Walking up) and on a tile side (Hang a door), and takes the pictures
`docs/pictures/mapmaker-2c-*.jpg`.
