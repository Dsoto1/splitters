# Building kit, materials and props

Everything here is data in `packages/shared` and works in MapMaker, offline
matches and the dedicated server alike.

## MapMaker's layout: top bar, rail, tool bar, right dock, status bar (UI spec Phase 1)

The layout of `docs/MAPMAKER_UI_SPEC.md` Phase 1 (owner's answers in the spec). Every tool and setting MapMaker had
is still there; this says where each one is now.

- **Top bar:** Quit; the **map's title** (a click opens **Map settings**; the name is edited there); New, Open…, Save,
  Export, Import (Publish for the owner); Undo and Redo; the seven **mode tabs**; **View ▾**; **Snap**; the
  **Structure theme** chip (it opens Map settings at the theme: painting Phase 3); TEST's **bots** and **skill** (not saved with the map: the map's own bots are in Map settings → Gameplay →
  Bots); ▶ Here and ▶ PLAY TEST. On a narrow window it tightens in steps (`fitTopBar`, `fit-1`…`fit-7`); at 1280 px and
  up nothing is cut off. Under about 1,000 px the theme chip goes first (the theme is in Map settings), then the bots.
- **View ▾** (`viewMenu.ts`): Grid, Full grid, Overlaps, **Breakable walls** (the mark below; on), **Plan view** (K) and the **map layers** (Tiles, Props,
  Pickups, Logic & traps, Spawn points). They only change what MapMaker shows; none is saved in the map. The arrow keys
  move in the menu, Esc closes it.
- **Left rail** (`leftRail.ts`): **Map** (Map settings), **Assets** (opens the asset browser, the palette; with it
  open, goes to its search) and the fold arrow (`\`: fold the asset browser to the rail and back).
- **Tool bar** (over the view; `toolBar.ts`, the table in `toolBarTools.ts`): each mode tab shows its own tools.
  Build: Select, Place, Erase, Walls, Rotate, Delete. Props: Select, Place, Erase, Rotate, Delete. Gameplay: those and
  Bot hints. Environment: Select, Erase, **Paint, Terrain, Plants** (the Environment brush), Rotate, Delete. Paths:
  Select, Erase, Paths, Rotate, Delete. Test: Select, Bot hints, Measure, Notes, **Plan**, **Bot test**. Every tab has
  Keys and Help, and **More (⋯)**: a menu of every tool and action (Mirror, Mirror…, Duplicate, Group, Ungroup, Plan
  view, Bot test, **Dress all bare rooms**, **Settle all props on ground**, Keys, Help), so nothing another tab keeps on
  its bar is more than two clicks away. Every key works in every tab as before; the tool in hand stays on the bar, lit
  (dashed when it is another tab's).
- **Right dock** (`rightDock.ts`): three states, cycled by **`Shift+\`** and by its own buttons (▭ compact, › hide; the
  edge tab brings a hidden dock back), kept in this browser (`tiletrigger.editor.dock`, carried over once from the old
  `tiletrigger.editor.sidebars`):
  - **expanded:** Outliner, **Properties** (the inspector) and Validation, each folding from its heading; drag the
    dock's inner edge to make it wider or narrower (double-click: back to the default). Everything on a card stays
    inside the dock at any width: a list or a field of words gives way, chips and several numbers in a row go on to
    a second line; a list that cuts what it is on says it in full when pointed at;
  - **compact:** a small card where the minimap will be (Phase 3 builds it), with Expand;
  - **hidden:** gone; the view has the width. Selecting something never opens a hidden dock; the status bar says what
    is selected.
  Under 900 px wide the dock starts compact, and narrowing the window past 900 px folds an expanded dock to compact
  until it is widened again (not kept); a dragged width is fitted to 45 % of a smaller window (UI Phase 5). Its edge
  also takes the arrow keys, Home and End.
- **Kept in this browser** (UI Phase 5, `viewPrefs.ts`, `tiletrigger.editor.view`): View → Grid, Full grid and Snap.
  Overlaps, Breakable walls, the map layers and the plan view start fresh each visit.
- **Tile View and the minimap from the keyboard** (UI Phase 5, `planKeys.ts`): Tab into either; Tile View's **]** / **[**
  pick the next or previous thing or wall side and **Enter** goes to its fields; both take **+ / −**, **Home** and
  **Alt+arrows** (the minimap the plain arrows too); the minimap's **Enter** opens Tile View. All in the `?` list.
- **Tile View** (`tileViewPanel.ts`, maths in `tileViewModel.ts`; UI spec Phase 4a): the selected tile, set piece or
  group from straight above, in the expanded dock in the minimap's place. **Enter** (nothing else focused), a
  **double-click** on a selection in the view or on the minimap, or the minimap's **⊞** opens it; **Esc** steps back
  (the picked thing, then the minimap), as does **← Map**. Selecting things alone is an area round them.
  - Breadcrumbs: Map › the focus › what is picked in it; the focus outlined white, the child cyan.
  - Things standing in it (props, blocks, lights, door leaves, movers whole): click to pick, drag to move on the snap
    step (**1 / 5 / 10 / 50 cm**; hold Ctrl or Shift: free), **arrow keys** nudge a step (Shift: 1 cm), **R** turns
    15° (Shift+R back). Below the plan: **X / Z / Height / Facing** in **Local** (from the tile's anchor cell, turned
    with it) or **World** coordinates. One drag is one undo step; everything goes through the same transform command
    as the view.
  - **Cell sides**: click a wall to change its style and glass (doors and windows are edge styles; never dragged). This
    reaches every side of a multi-cell tile, which the inspector's Walls rows don't.
  - **Set pieces**: their parts are shown and can be picked, but are read-only (Parts in Properties, or Explode to
    tiles, to edit them).
  - The snap and Local/World are kept in this browser with the dock, never in the map.
- **Map settings** (`mapSettingsView.ts`, fields in `mapProperties.ts`): a view in the right dock, not a dialog, so
  the 3D view stays live beside it (the time-of-day preview, framing the picture and the card shot). The title, the
  rail's Map and the inspector's "Map settings…" open it; × closes it; selecting something closes it. Its groups:
  **General** (name, theme, description, size, picture, card shot, notes), **Gameplay** (mode, also offered, teams,
  players, weapon set, bots and their characters, players by mode, everything breaks, gravity and falls, boundary),
  **Presentation** (time of day and weather, blood, Sky, scenery & border…) and **Advanced** (map ID, tier, test map).
  Every field is one undo step, as before.
- **Properties** (the inspector) shows only the selection. With nothing selected it is one line, **"Nothing selected ·
  Map settings…"**, and then the tab's own section where it has one (Paths: the map's paths; Test: ready or not;
  Gameplay: the counts).
- **Status bar** (`statusBar.ts`): the level · what's selected (and how much of it is on other levels: a level change
  keeps the selection) · the map's counts (the full list in its tooltip) · the budget pill · what's under the pointer ·
  the **problems pill** (it opens the dock on the Validation list). The every-key line it had is the `?` list.

### Quick wins of MapMaker phase 0 (docs/MAPMAKER_PARTS.md; QUEUE plan step 3b)

- **Camera to every build level**: the fly camera goes down to -72 m (it stopped at -12 m; levels go to -64 m).
- **See-through ground, automatic**: the ground turns to glass on a level below it, and now also on a level whose floor
  is under the ground where the pointer is, over a cell built on that level (a storey dug into a hillside: the
  ground there over the floor by 1 m or more; open ground alone never turns it on). **View ▾ → See-through ground**: Automatic, Always or Off (MapMaker only). **[ ] ** size the clear circle round
  the pointer (2 to 30 m) whenever the ground is glass and no brush is in hand.
- **Live stair headroom on the ghost**: a tile with a flight of steps (Stairs, Stairwell, the packs' stairs) is
  measured where it would go, against what is built round it, as the validator measures it (`map/headroom.ts`,
  2.62 m over every step): red marks on the steps that are too low and the reason beside the pointer
  (`ghostWhy.ts ghostHeadroom`).
- **The Stairwell's copies are its options**: Stairwell (open under) and Basement Stairwell left the palette; the
  Stairwell's inspector has **Open under** and **Below ground** (the existing tile options that are tiles of their own,
  `optionOf` in content/tiles/core.json). The ids stay, so every map that names them loads and plays as before.
  (Phase 4: the Stairwell is a parts preset now; Open under is the stair's Open treads, Below ground the preset placed a
  level down. A placed tile keeps its inspector options. docs/MAPMAKER_BUILD_TOOL.md, "The Stairwell and its options".)
- **Ways up**: the first group in the Build palette's Tiles: the stairs and ramps (Vertical; Stairs, Spiral Stair,
  Long Ramp and Open Stairs as their parts presets: docs/MAPMAKER_BUILD_TOOL.md, "Stair tiles as presets") with Ladder, Climbing
  Vines, Lift, Tower Elevator, Lift Cage, Jump Pad and Zipline, each also in its own group.
- **Time of day in View ▾**: the sky's own look or a preset (Dawn to Night), an edit of the map's time as Map settings
  makes it (one undo step; the slider and the day cycle stay in Map settings).
- **Ctrl+K command search**: one box over every tool and action of the tool bar (`toolBarTools.ts`), Map settings'
  fields (it opens Map settings at the field) and the palette's pieces (the `/` search's matching). Enter runs the
  first, ↑ ↓ choose, Esc closes.
- **View ▾ → Walkable**: the navmesh the map's checks build (the one Test plays) over the map: the main area green,
  ground cut off from it (no way there from the spawns, or no way back: a roof nobody gets onto, a pit) orange. It
  redraws when the checks bring a new navmesh (`walkableOverlay.ts`, shared `nav/walkable.ts`).
- **Outliner level names** as the level strip says them (Ground, Level 1, Basement), not L1 for Ground.
- **The issues list**: "1 spawn point" (not "1 spawn points"), and **one-click fixes** beside click-to-locate where a
  problem has one obvious answer (`editor/issueFixes.ts`): Add N spawns spread out (on clear floors and walkable
  ground, furthest from each other and those there, facing the middle), Add a health pickup (where the spawns' middle
  is), Settle them on the ground (floating props), Set its foot on the floor (a ladder that hangs more than 0.75 m over
  what is in front of it, too high to walk onto; in deep water a swimmer's feet count; `map/ladderFeet.ts`), Put a step
  there (a door nobody can walk in at, its cellar drawing the lawn down along the wall: "Doorway sills" below). Each one undo step.
- **Undo history**: right-click Undo (or ⋯ → Undo history…, or Ctrl+K) lists the last 20 steps by name, newest first;
  a click undoes back to before that step (Redo brings them back). It takes no room on the top bar.
- **Top bar**: the theme chips keep a short name (Theme, Ground) where the long one goes (on wide windows; the top bar tightens before anything is cut), and
  TEST's skill says "Skill: Normal"; the tool hint shows three items at most (all of them in the ? key list); the level strip folds to
  the level being edited (▾ beside "Editing", remembered in this browser).

## MapMaker's modes, panels and outliner (MapMaker overhaul Phase 2)

- **Mode tabs** (top bar; `client/src/editor/editorModes.ts`): **Build** (Tiles, Set pieces, Walls), **Props** (Props,
  Lights), **Gameplay** (Gameplay, NPCs, Vehicles, Objects: the old Entities tab), **Logic** (the rules panel),
  **Environment** (Paint, Nature, Terrain, Sky), **Paths** (roads, streets, trails and walkways, the track for NPC traffic,
  AI routes and the drop routes; they were in the Terrain pane and the Vehicles tab) and **Test** (Play test, Play from
  here, the bot test, the plan view, the problems list; picking Test no longer plays at once). Every palette pane is in
  one mode; a card picked from search, favourites or by its key moves the tabs to its mode. With nothing selected the
  inspector starts with the mode's own section (Paths: the map's paths; Test: ready or not, its first problem, spawns and
  pickups; Gameplay: counts of spawns, objectives, pickups, NPC squads and vehicles), after the line that links to
  Map settings (UI Phase 1: Map settings are no longer in the inspector).
  A mode opens on the pane it was last on, and each pane keeps its scroll, for as long as MapMaker stays open (remembered
  panes, 2026-12-15: `PaneMemory` in editorModes.ts); a new MapMaker starts on Build's Parts at the top.
- **Folding panels:** the right dock's Outliner, Properties and Validation fold from their headings; the palette's
  groups fold from theirs; Backslash folds the asset browser to the left rail and Shift+Backslash cycles the right
  dock (above). All of it stays as each person left it (this browser's storage).
- **Outliner** (side panel; `client/src/editor/outlinerPanel.ts`, the list's rules shared `editor/outliner.ts`): every
  tile, set piece and entity, grouped by kind and, inside a kind on several levels, by level. Search matches names, kinds
  and ids (every word). A click selects and frames (Shift adds), moving to its level. The eye hides a thing from
  MapMaker's view (not picked either); the padlock keeps it from being picked or selected. Hide and lock are kept per map
  in this browser and never go in the map file: a test match and the game play everything. The list draws only the rows
  in view, so a map with 4,096 things stays quick.
- **Select opens a path** (owner, 2026-11-11: "need way to easily select an already created path/road"). With the
  Select tool, a road, trail, track or route under the pointer (and nothing else there) lights up, its hover card
  names it, and a click opens it in the Paths tool: its points to drag, Shift-click the path to add one in it,
  right-click or Del to remove one. The Paths pane has its **Length** by number (longer runs straight on from the last
  point with one more point, shorter ends where the path was that far along; shared `editor/pathEdit.ts`) and **Add
  points at the end / at the start**.
- **What an edit costs on a big map** (owner, 2026-11-11: selecting and editing lagged). After an edit MapMaker
  clips again only the level boxes near what changed (`map/facesUpdate.ts`; a full pass on St. Jasper's 2,500 blocks
  took a third of a second), in the whole map's frames for turned boxes (`faceFrames`), so the faces come out exactly
  as a full pass cuts them, rebuilds only the level meshes the edit touched (cut by style and 48 m ground square),
  puts an entity's marker again only when it or what it stands on changed, and runs the map's own checks and the
  overlaps check in a worker (`mapTestWorkerCore.ts`, a `check` job), the issues list following a moment later.
  `node tools/perf/editor-edit.mjs` measures a click, a move and an undo on a map: the page's script time, frames apart.
- **Favourites and recent:** the quick row over the palette puts the current mode's favourites (or recent pieces) first
  and the rest after; **This mode only** shows just the mode's.

## MapMaker's first-time tour (MapMaker overhaul Phase 6)

- The first time someone opens MapMaker a small card over the view walks them through a tiny map with the real tools:
  **place a room** (Build, the Room card), **add a spawn** (Gameplay, Player Spawn), **add a pickup** (Health (Small)),
  then **try it out** (▶ Here or ▶ PLAY TEST). The button or card to use has a steady yellow ring; until you're in the
  right mode, the mode tab has it. Each step moves on when you do it (the edit going into the history, or the test
  starting); an undo never counts. A new map already has a room and a spawn, so the tour asks for one more of each.
- **Skip tour** or **Esc** ends it at any step; it never blocks editing. Done or skipped, this browser remembers it
  (`localStorage` `tiletrigger.editor.tour`). **Take the tour** in the `?` key list, or the tool bar's **Help** button, starts it again.
- Steps and wording: shared `editor/tour.ts` (`TOUR_STEPS`); the card: `client/src/editor/tour.ts`. Browser tests
  (`?test=1`) never see it unless they add `&tour=1` (e2e `editorux` → `editorTourChecks`).

## Pieces (`content/tiles/core.json`, built by `map/catalog.ts`)

The core kit's tiles and the edge styles below are data in `content/tiles/` (how to add one:
docs/CONTENT_PIPELINE.md, "Tiles and edge styles"); the Style Pack tiles further down are drawn in code.

50 tiles in six palette groups (and the city and Style Pack pieces). Multi-cell pieces build no walls inside
themselves; partial floors (balconies, decks, ledges) are painted like floors.

| Group | Pieces |
|---|---|
| Rooms | Room, Pillar, Columns, Low Cover, Dais, Raised Ledge (1.5 m), Split-Level (1 m), Sunken Room (1.5 m pit), Tall Room (two storeys) |
| Large | Long Room (1×2), Large Room (2×2), Great Hall (3×3), Atrium (2×2, two storeys, balcony all round), Plaza (2×2 open), Grand Gallery (two storeys of grand arches) |
| Corridors | Corridor, Clear, Windowed, Long (1×2), Corner, T, Crossroads, Dead End, Bridge, Catwalk Corner, Vaulted Tunnel (+ Bend, Junction, Crossing) |
| Vertical | Stairs, Stairwell (switchback, doors on both floors), Long Ramp (2 cells), Open Stairs, Watchtower, Grand Flight (2 cells wide), Seating Tier (+ Vomitorium) |
| Open | Courtyard (+ crates, low wall, ruins), Platform, Platform with railings, Terrace, Sunken Trench (+ Bend, Junction, End), Corner Hatch |
| Special | Pit (to the level below, or a fatal fall), Drop Shaft |

Every climbable piece is tested for bot paths in all four rotations
(`test/kit.test.ts`). Stairs use 0.25 m steps with at least 0.45 m runs
(narrower runs fall foul of the navmesh's ledge filter), and flights need
clear space at both ends.

### Parts at any angle: `turned` and `wallRun` (octagon kit, phase 1)

A kit tile is a list of parts, each naming one builder (`box`, `flight`, `rail`, `columns`, `vault`, `arc`…). Two
builders put pieces off the grid; only a plain `box` takes `yaw` (docs/map-briefs/sandfall_colosseum/OCTAGON_PLAN.md
§3.1). No shipped tile uses them yet; phase 2 builds the Arena Corner pieces with them.

- **`turned`**: a group of any parts (flights, vaults, columns, rails, boxes, wall runs, other groups) turned about
  `pivot` ([x, z] in the tile's frame, default the first cell's centre) by `turns` (quarter turns, so 0.5 is 45°) or
  `yaw` (radians), the same way round as a tile's R. Each box's centre turns and the turn adds to its own yaw, so it
  keeps its size; on whole quarter turns a plain box stays a plain box, so `turns: 1` is exactly the same parts built
  the other way. A `kind` on the group goes on what it builds (its trim stays trim).

  ```json
  { "turned": { "turns": 0.5, "pivot": [8, 8], "parts": [
      { "flight": { "axis": "x", "dir": 1, "from": 4, "across": [7, 9], "steps": 12 } },
      { "box": [10, 0, 7, 12.5, 3, 9] } ] } }
  ```

- **`wallRun`**: a wall in any edge style (Solid wall, Round arch, Grand arch, Window…) along any segment `from` →
  `to`, not only a cell's side: the style's collision and trim (`map/edgeShapes.ts`, the same pieces a cell side
  builds), `bays` times along it (each bay a side of its own: "half" is half a bay). The segment is the wall's outer
  face, its thickness on the `side` of it looking from `from` to `to`: `left` (the default; a cell's side has the cell
  on its left), `right`, or `centre`. `y` lifts it, `height` is the level height (default 4; a Grand arch is two of
  them), `outer: false` leaves the outer face undressed. Along a cell's side it builds exactly what that side does.
- **`plain: true`** (on a `wallRun`; new pieces only, owner 2026-11-14): an arch collides as its two piers and one
  lintel from the crown up, not one slice for every step over the curve (a Round or Grand arch: 19 boxes become 3).
  The steps are still drawn, in the walls' paint (`LocalBox.paint`), so the arch looks the same; shots and bodies
  pass the stone between the curve and the crown near each pier. Styles with one piece over the opening (Window,
  Doorway, Archway) are the same either way.

  ```json
  { "wallRun": { "from": [10, -3], "to": [18, 5], "style": "arch_grand", "side": "centre", "plain": true } }
  ```

`tools/content/tiles.mjs` checks both (one of `yaw` or `turns`; a built edge style; a segment longer than 0; at least
one bay), and the parts inside a group like any part. Doors placed off the grid (a 45° portcullis) block bots, mark
the navmesh and keep spawns out by their own turned slab (`Aabb.obox`); doors on the grid are as before. Tests:
`packages/shared/test/octagonKit.test.ts`.

### The Arena Corner (octagon kit, phase 2)

A 45° corner of the colosseum's stands for an octagonal arena (docs/map-briefs/sandfall_colosseum/OCTAGON_PLAN.md
§2, §3.2): **`setpiece.arena_corner`** (Arena stands family) stacks four big tiles, one a storey band, each claiming
its cells only on its own two levels: **Arena Corner (Ground)** `core.arena_corner_ground` (levels 0-1), **(Middle)**
`_mid` (2-3), **(Upper)** `_upper` (4-5) and **(Attic)** `_attic` (6-7), in the palette under Vertical and themed by
the slots like the Seating Tier (seats in solids, lips in trim, walls, vaults and cheeks in walls, walkways and slabs in
floor).

- **Where it goes:** its anchor is the sand's corner cell; the tile covers the 9 × 9 cells east and north of it (less
  the sand and the outer court), with straight Arena Bays meeting it to the west (the north stand, arena to the south)
  and to the south (the east stand, turned one). R turns it to the other corners. The diagonal front runs |x| + |z| =
  40 m from the arena's centre (22.6 m long, on cell corners), so with three straight bays a side the octagon is within
  1% of regular. The two half-sand cells either side of the diagonal's front are left free at level 0: a map's sand
  tiles stay there under the podium's edge.
- **What is in it:** the podium (2 m wall, walkway, eight rows of 0.25 m, the top walkway at 4 m, as Arena Seating),
  40 rows of the Seating Tier's (0.5 m by 1 m) from 4 m to 24 m, each one long box between aisles; an aisle up each
  mitre (2.4 m clear between cheek walls 0.5 m thick that hide both sides' row ends) and one up the diagonal's centre
  line; a vomitorium on the upper tier's centre line (as the Seating Tier (Vomitorium): a passage 3.2 m wide from the
  top gallery out under the top rows, an aisle stair either side); the vaulted galleries behind the seats at levels 0,
  2 and 4 continuing round the corner (blind round arches at the back of the lower two, open into the facade's arcade
  from the top one); solid fill under the tiers; two-storey Grand arcades round the facade at levels 0, 2 and 4; the
  attic walk with windows, its roof and parapet. Every arch collides plain (`wallRun.plain`).
- **How it is made:** `tools/content/kit/arenaCorner.mjs` writes the four tiles from these numbers with the kit's parts
  (boxes, flights, `wallRun`, `turned`), and `tools/content/tiles.mjs` checks them with the rest of the kit. The north
  wedge (from the straight bays to the mitre) is written out, the east wedge is its mirror image across the diagonal,
  and the diagonal is built in its own frame and turned 45°; where two sectors meet at a mitre each box runs to the
  mitre at its deeper edge, so the bit past it lies inside its neighbour's box of the same band.
- **Mirror:** each tile is its own mirror image across its diagonal (`tileDiagonalMirror`, map/setPieces.ts), so a
  mirrored corner (M) is placed as the same tiles turned (three quarter turns more, at the mirrored anchor). The
  selection Mirror (Shift+M, and M's flip in place) does the same with the tiles once exploded (`tileMirrorTwin`,
  editor/mirror.ts): an exploded corner mirrors exactly as the set piece does, its lights and the gate's portcullis
  with it, in one undo step.
- **Budget:** a whole corner collides as 1,296 boxes (343, 428, 456 and 69), with 6,795 trim boxes, and brings 13
  lights (candles in the galleries, chandeliers in the attic).
- **Bots:** they walk each gallery round the corner, up each mitre aisle from the podium's walkway to the attic, up the
  centre aisle to the vomitorium's mouth and through it into the top gallery (`packages/shared/test/arenaCorner.test.ts`,
  every turn). As in the straight Vomitorium bay, the stairs either side of its mouth start from a 1 m row the navmesh
  does not hold, so bots reach the centre aisle over the top gallery from the attic.

### The Arena Corner's gate and gatehouse (octagon kit, phase 3)

**`setpiece.arena_corner_gate`** (Arena Corner (Gate), Arena stands family) is the Arena Corner with its gate
(docs/map-briefs/sandfall_colosseum/OCTAGON_PLAN.md §3.2-§3.5; owner 2a, 3a, 4b): the ground and attic storeys' gate
option, the middle and upper storeys as they are, the gatehouse tower, a 45° portcullis and 18 lights. Anchor and
turn it like the plain corner. Buttons and rules for the portcullis are the map's own (a winch in the passage, a chain
on the sand within 4 m of the door, each with a Toggle door rule), as on Flavius Rule today.

- **The Gate option** (the tile inspector's **Gate** checkbox on `core.arena_corner_ground` and `_attic`; their twins
  `core.arena_corner_ground_gate` and `core.arena_corner_attic_gate`, `optionOf` with the new option id `gate`, same
  cells and ports, hidden from the palette). Switching it keeps the tile's place, turn and paint.
  - **Ground, Gate:** a Gladiator Gate on the diagonal's centre line. The passage is 3.2 m wide: 3 m clear under the
    gatehouse block at the podium's face (hang the portcullis 1 m in, yaw 45° plus the corner's turn), roofed at 3.2 m
    through the podium, across the gallery (a lintel in its front wall, a Round arch on the centre line of its back
    wall: five bays instead of four), 3.4 m high through the fill and out through the facade's middle Grand arch (the
    ground arcade's inner face has nine bays instead of eight, so an arch stands on the centre line).
  - **Stair wells** (3a), one either side of the passage, 2.4 m wide: from a door off the passage 29 m in, sixteen steps
    down along the passage toward the sand to level -1, where a landing square to the grid meets the north side (and
    the east side) of tile cell (2, 2, -1), the hypogeum ring's corner under the stand, through a 3.6 m opening, the
    width of a Vaulted Tunnel. Put the hypogeum's tunnels there: a Vaulted Tunnel Crossing on that cell takes both
    wells (or a Junction turned toward one). The wells hang a level under the tile's cells: no cell at level -1 is
    claimed, so MapMaker doesn't stop a tile being put where they are. The tile has a `bore` that takes the ground's
    surface out round both wells, so they work on terrain.
  - **Podium stairs** (4b): eight steps up from the sand against the podium wall either side of the gate's mouth (from
    3 m to 7 m off the centre line, 2.4 m out onto the sand) and a landing at 2 m, level with the wall's top and the
    walkway; the parapet is left off over the top of each. They stay open with the portcullis down.
  - **Attic, Gate:** no windows or parapet over the facade's middle three bays, so the walk (24 m) and its roof (28 m)
    open into the tower.
- **The gatehouse tower** `core.arena_corner_tower` (Arena Corner Gatehouse, Vertical; its own tile, not part of the
  option, whose cells must stay the plain tile's): turned 45°, 23 m wide (the facade's middle three bays, its sides on
  the piers between bays) from the facade's outer face (56 m) out to 66.1 m, 33.2 m to its parapet. The gate passage
  runs through its foot to the outer court; a hall across the tower on the facade side, then a switchback either side
  of the passage (lane A by the passage climbs 2 m outward, a half landing, lane B climbs 2 m back), so a landing
  crosses the tower every 4 m: through the facade's arches into the arcade storeys at 8 and 16 m, onto the attic walk
  at 24 m and its roof at 28 m, and the lookout at 32 m. It claims only the cells the corner leaves free: the outer
  court's cells under it at levels 0-7 and all of level 8. It stands against the facade rather than through it, so the
  middle and upper storeys keep their facade; the arches open into its landings. Its outside faces (owner, phase 3's
  3a; added in phase 4) have arrow slits, dark strips 0.2 by 1.6 m standing 3 cm proud (two on the outer face either
  side of the passage and one in the middle of each side, at 6, 14, 22 and 29.5 m), and a string course 0.3 m high and
  0.15 m proud round all four faces under the lookout's parapet (31.7-32 m). Both are drawn only: the tower's collision
  is phase 3's (291 boxes; `arenaCornerGate.test.ts` hashes it), its trim 40 → 60 boxes.
- **Ports:** the ground storey (plain and Gate) now has ports on the sides of its cells that face the two half-sand
  cells, so the sand's Courtyard tiles build no wall there (before, their walls rose up through the podium; with the
  gate they would close its mouth).
- **Budget:** collision 448 (ground, Gate) + 428 + 456 + 58 (attic, Gate) + 291 (tower) = **1,681 boxes** for the
  whole gate corner (the plain corner 1,296); trim 2,122 + 2,230 + 2,453 + 72 + 40 = 6,917; 18 lights (the plain
  corner's 13, one moved onto the gallery's lintel, and a chandelier in the passage, a candle at each well's head and
  two on the tower's core).
- **Bots** (`packages/shared/test/arenaCornerGate.test.ts`, every turn, with the hypogeum's corner as a Crossing): from
  the sand through the passage out through the facade and the tower's foot, down each well to the hypogeum and back,
  up the tower to every landing and the lookout and off it onto the arcades, the attic walk and its roof, up both
  podium stairs to the walkway and the top walkway. The shut portcullis blocks its own slab and keeps spawns out of
  it only; open, bots go through; a bot raises it with its chain button to reach a gun behind it. Mirrored equals
  turned; the five tiles overlap nowhere; no coplanar faces; exploded equals placed; on terrain the wells stay clear.

## Walls and openings (edge styles, `content/tiles/edges.json`)

Any side of any cell can be built as: Auto, Solid wall, Doorway, Wide doorway,
Archway, Segmental arch (a shallow stone arch 5 m wide, springing at 2.7 m and
rising to 3.3 m, voussoirs and a keystone dressing it on both faces: a
carriageway's ends), Round arch (a Roman arch 3.2 m wide, a semicircle springing
at 1.4 m to 3 m, under a vaulted ceiling's springing), Grand arch (two storeys:
a 4.4 m arch springing at 4.6 m, piers 0.8 m thick, half columns and an
entablature outside: the colosseum's arcades), Window, Twin windows, Firing slit,
Embrasure (a casemate's gun port: a slot 3.5 m by 1.1 m through a 1 m concrete
wall, a visor and stepped cheeks outside), Half wall, Railing, High wall,
Towering wall, Tall fence, Broken wall (a ragged hole with rubble), Bars
(floor-to-ceiling, see and shoot through), Barred gate (bars either side of a 3 m
gateway: hang a Portcullis door in it), Shutter (a wide opening with its
shutter stuck 1.35 m up: crouch under; bots don't path through it), Shopfront (a stall
riser 0.45 m high between two 1 m piers and one opening 6 m wide up to a head at
3 m: give it Glass; bots don't path through it), Arched window (2 m wide, sill
0.9 m, a round head from 2 m to 3 m, voussoirs and a keystone; takes Glass like
the Window) or No wall. Shopfront and Arched window came with **map format v38**
(Tileset 11, Urban & Civilian; owner-approved 2026-11-13): a map that uses one
needs a build that knows v38, and every older map loads as it was (the v37 to
v38 step changes nothing).
Use the **Walls & Openings** tool (O cycles styles; right-click resets) or the
tile inspector. Choices are stored on the tile in its own frame (they turn with
it) and apply to both halves of a shared wall.

### Glass (glass panes)

Windows can hold real glass. Window, Twin windows, Firing slit, the sash windows,
Shopfront and Arched window sides take a
**Glass** setting (the select under the wall styles in **Walls & Openings**:
*Glass: none / breakable / reinforced*; stored per side in the tile's `glass`,
`MapBuilder.glass(x, y, z, side, kind)` in map scripts). Free blocks take the
same choice as their material (**Glass** in the block inspector, or the
**Glass Panel** and **Bulletproof Glass** pieces in the scenario palette; a
glass block can be as thin as 5 cm).

| | Players | Sight (players and bots) | Shots and grenades | When hit |
| --- | --- | --- | --- | --- |
| Breakable | stopped | through | through, breaking it | shatters (shards, glass sound); back next round, or after the map's **Broken glass returns** time (Map settings, `glass.respawnSeconds`) |
| Reinforced | stopped | through | stopped | cracks and frosts over (crack sound); never breaks |

- **Simulation** (`sim/glass.ts`): panes are scenario breakables. Window panes
  follow the map's entities (pane *k* is scenario index
  `entities.length + k`, see `windowPaneIndex`), glass blocks keep their
  entity index, so the broken and cracked state travels in the ordinary entity
  states and `broken` / `crack` events, and logic can destroy or rebuild a
  glass block like any block. Colliders use their own physics groups:
  movement queries hit every pane, shot queries (`raycastHit`, `raycastNormal`)
  hit only reinforced glass, and sight (`raycastWorld`, `lineOfSight`) hits
  none. Hitscan shots, pellets, piercing rounds and projectiles break the
  breakable panes they pass (`Scenario.shootGlass`); blasts break them too.
- **Bots** see through all glass, path round intact panes (they are blockers
  until broken) and through the window once a pane is gone.
- **Rendering** (`client/src/game/glassVisuals.ts`): every pane in play
  (window glass, glass blocks and the older *Window pane* destructibles, with
  its cross frame) is a thin instance of one box in one shared material per
  tint: a slight sea-green tint, clear face on and more opaque towards grazing
  angles (Fresnel opacity), a little darker and greener at each pane's rim (a
  64 px edge texture made in code, like the thickness of float glass seen at
  its edge), a Fresnel reflection of the map's sky picture (about 6 % face on,
  a mirror at grazing angles; it shares the backdrop's texture, at the sky's
  own brightness, so night glass stays dark) and a sharp specular glint. No
  render targets, on any graphics setting. Panes are grouped in 32 m squares
  (one mesh per square and tint), so the transparent pass sorts glass against
  water and effects square by square and squares out of view are culled. A
  round that stops on a pane (bulletproof glass, or a Window pane about to
  break) leaves a star crack with a punched hole where it struck (one
  thin-instanced decal mesh, up to 192, cleared when the pane is whole again
  or gone) and a few glints; bulletproof glass also frosts as it cracks (whiter,
  more opaque, per-instance colour). A pane that breaks drops out (zero scale)
  and throws 6–16 flat, see-through shards spread over its whole face, falling
  mostly straight down (effects physics, like debris). Glass blocks a mover
  carries are drawn one by one in the same material; MapMaker draws window
  glass instanced and entities on their own.
- **Validation**: glass on a side with no window (`glass.edge`) and glass on a
  block that isn't plain solid (`glass.block`) are warnings.

Converted maps: *Glasswork Office* and *Riot Junction* (window edge glass),
*Fallout Lane* (glass blocks, which its nuclear-test logic still blows in) and
the *Training Range* (its glass penetration panel and the water tank's walls are
breakable glass blocks, back 4 s after they are shot out, and a bulletproof
panel stands after the tank). The older *Window pane* destructible still works
for maps that place panes by hand, and is drawn with the same glass.

### Breakable walls (format v54; `sim/breakWalls.ts`)

A piece's walls can be made breakable in MapMaker's inspector (owner, 2026-11-16, the destructible environment's
step (b); built 2026-11-25): **Breakable walls** for the selected tiles and set pieces (every wall of them), or a tick
beside one side in a single-cell tile's Walls rows; **Health** (300 unless set; a grenade does about 100 close by) and
**Shots break it too** (off: explosives only: grenades, rockets, barrels). The map keeps it as a tile's (or a set piece
placement's) `breakWalls: { sides?, health?, shots? }`.

**Single walls** (owner, 2026-11-29; NEXT-FORMAT 1): **Choose walls…** on the same card, or **More → Choose breakable
walls…**: a click or a tap on a wall marks that wall alone, another takes the mark off; a window or doorway counts as its
wall, right-click only takes off, Esc ends it, each click is one undo step. The status line names the wall and says why
one stays solid; the card and the line count the marked walls against the 64 a map plays. A copy of a set piece keeps
them as `sides` in the piece's **own** frame ("0,0,0:S" before its turn and mirroring), so they are the same walls
however the copy stands and whichever part an option puts there; other copies are left alone. In a step list:
`breakwalls` with `sides`. Code: `editor/breakWallEdit.ts` (`toggleBreakWallCommand`), client `breakWallTool.ts`.

**The mark** (owner, 2026-11-26; `editor/breakWallMarks.ts`): in MapMaker's 3D view every breakable wall's faces carry a
faint orange tint, thin diagonal orange hatching and a steady dashed outline round the whole wall (both faces; a
doorway or window in it stays clear; an arch's thin slices are only inside the outline), drawn with the level's depth. On a wall whose
facade breaks with it the outer mark is on the facade, clear of its plinth and string course. View → **Breakable walls** switches it off and on (on each visit); it hides
with the Tiles layer and in the map's picture, and play, Test and the menu's map views never draw it. Nothing blinks.

- A wall between two pieces is one wall: it breaks (both faces) if either side is marked. A see-through side (bars,
  fences) never breaks. At most 64 sections a map play (`MAX_BREAK_WALLS`); walls past it stay solid, with a warning.
- **A facade goes with its wall** (owner, 2026-11-29; docs/design/2026-12-28-break-fronts.md) if it is built of boxes
  (`packFacadeBoxes`: stone, concrete, timber, clapboard, adobe…): its boxes on that side carry the wall's section and
  `front`. The wall's own hole is cut through all of it (`sim/breakWalls.ts` `frontRemains`), with teeth and rubble in
  the outermost cladding; what is deep enough to stop you (a plinth, a buttress) is cut alike for bodies and rounds. A
  short piece stays whole beside the hole (a buttress) and goes whole in it; a window's frame and dressing go with it.
  What stands over the roof line, fills a corner or lies on the ground (a boardwalk) stays with the level.
- A wall behind a facade **drawn from models** (`MODEL_FACADES`: brick, storefront, plaster, hull, glass, neon) stays
  solid for now; the validator's warning names the facade. Its piece's other walls break.
- Only the sides of tiles break. A set piece or structure whose walls are blocks or models can be ticked too, and then
  nothing breaks: the validator says so (`breakwall.none`).
- Walls with a facade stand after all the others in the list of sections, so the others keep the numbers a page and a
  host of an older build know them by; past the 64 the ones with a facade are left out first.
- Host-authoritative, like every breakable: a wall's section is a scenario body after the window panes
  (`wallSectionIndex`), replicated as its health. Broken, it leaves a ragged hole through the wall at its foot (about
  2.75 m high, the wall left 0.45-0.95 m at each end, the part over the hole in a 4 m wall, teeth round it: all
  colliding) and some rubble on the floor (drawn only), worked out from the section's name so it is the same everywhere;
  shots, sight and bodies pass the hole. Glass in it shatters with it and stays gone while it is. Back at the next round.
- Drawn apart from the level (`game/breakWallVisuals.ts`): the standing walls as one set of meshes by style, the broken
  ones' remains as another, both rebuilt on a break (a few draws whatever their number). Debris in the wall's own colour
  flies out along the hole (no flash, nothing bright: Reduce flashing has nothing to calm), with the wall-break sound.
- Bots keep treating a broken wall as a wall: it stays in the navmesh (routing through holes waits for the tiled
  navmesh, BOTS.md); they see and shoot through the hole.
- The play area counts the ground either side of a breakable wall (and of a breakable block, such as Breakable
  Planks) as one (NAV-PLANKS, 2026-12-20; `NavWorld.joinThrough`): a room whose only way out is one is in play, so the
  out-of-play return never moves anyone through it. Bots still route round them (docs/ancient-suns/AS-B1.md); a
  passage everyone must use is better a door or a Board barricade, which the navmesh reopens when broken.
- The coverage map has two: the north wall of the room at (9, -7), explosives only, and every wall of the shop room at
  (14, 1), 200 health, shots too, its arched window's glass with them.

### The showpiece kit (set pieces part 3)

Pieces made for MAP 21 and the Sandfall Colosseum (docs/SET_PIECES_PLAN.md, "As built: part 3"); any map can use them.

- **Sunken Trench, Bend, Junction, End:** a trench 1.5 m deep that carves the terrain (its floors pull the ground
  under them down: place it on level 0 over ground at level 0). A 4 m channel, revetted walls (the walls slot: timber
  or the Sandbags material from a set piece, the theme's walls on their own), duckboards, a fire step 0.75 m up under a
  0.6 m sandbag parapet (it stops 0.8 m short of the cell's ends), a low parados behind; the Bend has its step and
  parapet round the outside, the End timber steps up and out. Standing in the channel your head is under the parapet;
  on the fire step your eyes clear it; crouched you are hidden. Needs terrain: on a flat map use the raised Military
  Compound trenches.
- **Grand Flight:** a stair two cells (15.2 m) wide climbing one level, stepped parapets along both sides, nosings on
  the steps (the trim slot).
- **Seating Tier** and **Seating Tier (Vomitorium):** eight rows of seats 0.5 m high and 1 m deep rising one level, an
  aisle stair 2.4 m wide up the middle (rows are ledges to the bots' navmesh: they climb by the aisles); the vomitorium
  cuts a 3.2 m passage under its top rows from the gallery behind out to the walkway in front, broad stairs either
  side. Seats in the solids slot, a lip on each row in the trim slot.
- **Grand Gallery:** two storeys of vaulted gallery, a Grand arch in each long side, its ends and upper storey open,
  so a row of them is an arcade; stack them for the colosseum's facade. Set the Grand arch on a side two galleries
  share (ports meeting build a doorway otherwise).
- **Vaulted Tunnel, Bend, Junction, Crossing:** a 3.6 m passage between masonry under a barrel vault (2.2 m to 3.28 m),
  groin-vaulted where two cross, a drain down the middle. No walls of their own at their sides: what is built beside
  them builds its own.
- **Side walls** (the tile inspector's Options, on any vaulted tunnel, one or several selected): the tunnel's masonry
  rises to a kerb 0.25 m under the level above, and the ground on its closed sides stays up at that kerb instead of
  banking down to the passage (where a tunnel runs under open ground, or out into a cut, you see masonry, not a slope
  of earth). It is the tile "Vaulted Tunnel (Side Walls)" (and Bend, Junction, Crossing): the palette shows only the
  plain ones, and the checkbox swaps between them in one undo step, keeping paint and walls. The ground over the
  passage itself must still be within 3 m of its floor (Flatten it), as for the plain tunnel.
- **Under ground** (the same Options box; Tileset 04 step 1, docs/map-briefs/tunnels/PLAN_2026-11-13.md): the tunnel
  is buried and **the hill stays on top of it**. It is the tile "Vaulted Tunnel (Under Ground)" (and Bend, Junction,
  Crossing): the plain tunnel's masonry under a cap slab, with a *bore* (shared `map/groundBore.ts`): the ground's
  surface is cut out of its cell between its floor and its cap, exactly, and nowhere else; its floors pull no ground
  down. No Flatten, no Cut ground to floors, no roof block. One option at a time: Under ground or Side walls.
- **Tunnel Portal:** the mouth of a buried tunnel, turned to face out of the hill: a headwall with the arch in it,
  stepped wing walls, an apron. It opens the ground by itself: the hill is cut back to the headwall, the approach is
  dug out along the way it faces until the ground as made is down to its floor (at most 48 m), and banks no steeper
  than 1.5 in 1 lie either side. Nothing is stored: move or delete the portal and the hill is back. A buried end with
  no portal on it is closed with a plain face and is the validator's warning (below: no open ends).
  A mouth in flat ground (no hill to come out of): a portal a level down digs its own earth ramp, or use the kit's
  Surface Stairs (below).
- **Earth comes to a buried piece.** Every buried tunnel keeps at least 0.2 m of earth over its cap, and the earth
  beside a portal's wing walls goes to their sloping tops, up where the hill is low and down where it is high. So a
  buried run on flat ground is a mound with its mouths open, and no outer wall of a buried piece stands bare. It
  can raise ground a few metres round the piece: keep things that must stay on flat ground a cell away.
- **Tunnel tools in the tile inspector (the Tunnel box; Tileset 04 step 3).** *Family*: the material family a buried
  piece is drawn in (map format v37: concrete, brick; the same passage and collision), for the selected pieces or,
  with *Whole run* ticked, every buried piece joined to them. *Add a portal at the open end*: a portal on each end
  that leads to nothing built, facing out. Buried passages show as dashes on the ground over them, and on the plan
  and the minimap.
- **Building below ground (owner, 2026-11-19; `editor/groundGlass.ts`).** On Basement and below the ground turns to a
  faint glass (its paint still reads), a dark earth lies just under the level's floors, and a clear circle is cut in
  the glass where the pointer meets it. Seen from above the level, the view is cut 2.6 m over its floor (the tunnels'
  roofs come off, as in an architect's section); flown down into a tunnel it is drawn whole. The level's passages
  are outlined on their own floor, its joints marked green and its open ends amber (a frame with a cross). The plan
  view (K) of a basement cuts the ground away too. Back at Ground the ground is itself again. Below ground a spawn,
  pickup or prop goes on the level being edited, never onto the glass ground.
- **No open ends into the ground (`map/geometry.ts` `buriedOpenEnds`).** A buried passage's end (a piece with a bore
  the hill stays on, not a mouth or surface stairs) that joins nothing and isn't walled up is closed with a face of
  the piece's own lining (rock, brick or concrete) across the whole side, solid in play and drawn in MapMaker, until
  a portal, a Dead End or another piece goes there. Validation names each such end (`tunnel.mouth_buried`: "closed
  with a plain face for now"). No shipped map has one; open ground pieces with a bore (the Arena Corner's gate) are
  never capped.
- **Posts under an overhang (`map/postFeet.ts`, 2027-01-01).** A building's own supports are made with it and end at its
  ground level; where the ground as played falls away there by more than 20 cm, and nothing else stands under the foot,
  the building gets a warning (`structure.post_hangs`: how many posts, the furthest gap) with "Fit ground to this" on it.
  A copy's Fit doesn't help: it levels the ground under the ground storey only. Posts placed as props or blocks aren't read.
- **Doorway sills (`map/doorSills.ts`, 2026-12-16; feasibility review item 5; the step up, 2026-12-27).** Two things about
  a building's door on its ground floor are a warning (`structure.door_sill`, naming the building, how far and the path
  when one is the cause). Doors between two rooms, and doors onto another piece or tiles, aren't read. Its ground floor
  is the storey it stands on the ground with by the ground as made (`editor/groundFloor.ts`, which Fit ground, Settle
  and the Plinth go by too): on a hill the floor drawn there, on an upper level; over a cellar the storey above it,
  whichever was drawn first; none on posts over open ground.
  1. **Earth over the sill**: the laid ground outside (the structure pads in, then the paths laid; a drawn path's own lift
     is shown in the message but not tested) stands more than 5 cm over the way in (the sill, or the foot of a plinth's
     porch steps). The usual cause (the doorway diagnostic of 2026-12-16): a laid path's ground is its own height, an
     average along 24 m of it, laid after the pad, so a path up or down a slope meets a Fit building's sill 10-16 cm off; a
     lone path on flat ground stands 1 cm under the sill, an overlap 2 cm over, planks 7 cm over, which is why the lift
     isn't tested. One click: **Fit ground to it** (the existing Fit ground, one undo step).
  2. **A step up that lets nobody in**: from what one stands on right before the door, the ground *as played* or steps
     built there, to its floor is more than 41 cm. A body gets up 41 cm at a door without a jump and is stopped at 42
     (measured in the game's simulation; `doorSills.test.ts` holds the two together). It was the laid ground 0.8 m out, more
     than 30 cm under: that named a door on a bank that people and bots walk in at, and was silent where a **cellar's**
     walls draw the lawn along the house down by some 40 cm (settle.ts `terrainUnderFloors` takes their tops for floors;
     points every 2 m or more). There Fit ground can't help, so the button is **Put a step there**: a block 3 m wide and 1 m
     deep before each such door, its top 20 cm under the floor, which people and bots walk up (more than 60 cm down one step
     is too few: it says to add steps, and offers no button). An opening with no door in it, and a door upstairs that opens
     on to a hill (the walls of the storey below draw the hill down in the same way), are named for this too, only where the
     floors draw the ground down. Something tilted (a ramp) or a landing before the door isn't judged. Tried on 378 shapes of
     ground before a door: it says of each what the game does.

  Shipped maps, five doors: Iron Coast (a casemate's door over a bank, 1.04 m; the Cliff Casemate's and a cliff stair's three
  buried 1 m) and The Spillway (the Power Core Hall's, 59 cm over the road). Walked at in the simulation, every door of their
  set pieces and buildings that has ground before it, 28: nobody gets in at the two with a step up, and at all the others one
  does.
- **A tunnel joins a building on any level (`map/geometry.ts` `tunnelJoins`, `tunnelEndsFace`).** A passage's end
  that meets a building (a Build tool building or hand-laid solid blocks) with a way through on the passage's centre
  line (a floor at the passage's own height within 0.3 m, and nothing solid from 0.35 to 1.85 m over it, 0.8 m wide)
  is a joint: no closing face, not an open end, no warning, drawn as a green joint below ground; a basement, the
  ground floor or an upper storey all the same. A tunnel cell is 8 m and a bay 4 m, so the centre line is a bay
  corner: place the Opening on the corner the passage runs to (the Opening part snaps to bay corners as well as bay
  middles), or leave both bays' sides open. An end at a wall, or at a door a bay's middle (half behind the lining),
  keeps its face and the warning says how to join them ("ends at a wall on its west side: to join them, put an
  opening in that wall on the passage's centre line..."). *Add a portal at the open end* and *Close open ends* leave
  a building's cells alone. Bots path through a joint as through any doorway.
- **No ground crosses a room (`map/structureGround.ts` `structurePad`).** Where a hill, or the earth banked over a
  buried tunnel beside a building, would lie inside a floored storey at or over the ground floor, the surface is cut
  out of the room (each storey from its floor to its ceiling; a bay with no floor is left alone), as a basement's
  always was. Ground the building's pad laid under the ground floor stays whole. A player's own view keeps these cuts
  too (`loadMap`'s `played` option reads them from the match's map; a map file never carries them).
- **A tunnel under flat ground:** place the run a level down (Page Down). The surface stays as it is, and each
  portal digs its own ramp down from the field (2 m level at the mouth, then about 11 m of ramp for 4 m of depth).
  On level 0 of flat ground a buried run is an earth mound instead.
- **Lit Tunnel Run** (Set pieces, Tunnels): three concrete modules with a real light under each fixture (3 lights).
  Single modules only glow.
- **Up, down and out (the Tunnels group; Tileset 04 step 4).** All in every family, all the same 3.6 m passage:
  - *Stairs* and *Slope*: the passage climbs one level over one cell, from the south (low) to the north (a level up),
    on 16 steps or a 1 in 2 ramp. They take two levels of their cell. Buried: the soffit climbs with the floor and so
    does the earth kept over it, so between two buried levels the field stays as it is, and up to ground level the
    top end is under a mound (it is meant to come up into something in a hillside: a cellar).
  - *Surface Stairs*: the same steps open to the sky between low walls, from the field (north, top) down to a tunnel a
    level under it (south): the mouth for flat ground where a portal's 13 m ramp has no room. The field is brought
    level to its walls and its top step.
  - *Shaft*: a straight module with a hatch to the surface over its west wall (kerb on three sides, the lid standing
    open); the ground is brought level to the hatch, so it suits a run a level under flat ground (under a hill it
    digs a pit down to the hatch). *Riser*: a capped well joining a passage to one a level up. Both want a ladder:
    the set pieces **Tunnel Shaft** and **Tunnel Riser** have it (and the riser a light). Bots climb them like any
    ladder, up and down; it is a one-at-a-time way, so don't make it the only way into a place bots must fight over.
  - *Chamber*: a room of 2 x 2 cells (14 m inside, 3.3 m clear, four columns), an opening on each side: south and
    west in its south-west cell, north in the north-west, east in the south-east, so a passage can run straight
    through along its south or west side. Wall an opening you don't use (Sides) or put a Dead End on it.
- **Picking what is under the ground.** With Select, a click on the ground over a buried piece a level or more down
  selects it (the hover label says which level); what is on the level being edited still wins. Erase never reaches
  under the ground. A buried set piece is picked the same way, as one, and offers *Add a portal* on its open ends.
- **The tunnel kit (the Tunnels group; Tileset 04 step 2).** Concrete Tunnel, Curve, T-Junction, Four-Way, Dead End
  and Portal: the same 3.6 m passage as the vaulted tunnels (they join with no step), 3.3 m clear under a flat
  soffit, always buried. Cast concrete with panel joints, a floor drain, a pipe run on straight walls, a strip light
  at the crown (a glowing fixture, not a light: nothing against the lights budget), a service door on the dead end
  and hazard bands at the mouth. The shapes and the family are data (`content/tiles/tunnels.json`,
  `tools/content/kit/tunnel.mjs`): the next family (brick sewer, mine, cave, road) is a new entry there.
- **Corner Hatch:** open floor with a quarter of a 3.2 m hatch at its north-east corner: four round a corner open a
  hatch on it (a 4 m board square on a cell corner).
- **Sandbags** (material): our own procedural paint, bags 0.6 m by 0.3 m in stretcher bond.

## Set pieces: the Set pieces tab (format v27)

A set piece is a structure of several cells placed as one: a carriageway through a hall, a skybridge, a casemate, a
stand of the arena, a trench run (docs/SET_PIECES_PLAN.md). In play it is ordinary tiles, blocks, props, doors and
lights; in MapMaker it stays one thing you place, select, turn and theme until you explode it.

- **The tab** (Build → Set pieces): every shipped piece, grouped by family (Carriageways, Skybridges, Casemates,
  Trench runs, Cliff stairs, Stair towers, Arena stands, Hypogeum, Insulae, Landing craft, Forts, and part 5's Power
  core halls, Reactor rooms, Server vaults, Loading docks, Atrium towers, Catwalk bridges, Overlooks, Ramp junctions,
  Courtyard gates, Bunker clusters, Sunken arenas, Plazas and Sea walls), pictured from the palette
  atlas (`thumbs/setpieces.*.webp`), then **My set pieces** (your own, and the map's own that came with it). Search
  finds pieces by name; the **Style Pack** picker opens on **This map's themes** (the packs for the map's theme first, marked; nothing hidden), **All pieces** is the catalogue's order, and a pack narrows the tab to the pieces made for that pack's look.
- **Placing:** pick a piece, then click the map. A see-through **ghost of the whole piece** follows the pointer in its
  real materials, its footprint and ports outlined **green** where it fits and **red** where it doesn't; the hover
  card and the status line say **why** (it overlaps a tile or another set piece, it's past the build limit…). **R**
  turns it (quarter turns), **M** mirrors it (east and west swapped over the same cells); a piece that can't be
  mirrored greys out M and says why (a tile in it isn't its own mirror image: turn it instead). PgUp/PgDn pick the
  level (a skybridge goes on level 1 or 2). The panel over the tab shows the piece, its size and levels, and its
  **Look**: the map theme's (Castle Keep gives Collegiate Gothic), a look made for it, or any other; picking a Style
  Pack picks that pack's look. A placed piece keeps its look.
- **Selecting:** a click on any part of a placed piece selects the whole placement (its footprint outlined). It
  moves (drag, arrows, Shift+PgUp/PgDn), turns (R), mirrors (M), duplicates (Ctrl+D) and deletes (Del) as one, each one
  undo step. The **inspector** shows the piece and its family, its **Look**, **Mirror**, X / Y / Level and turn (and a
  **Height** in metres for a piece without a tile, a porch or a bandstand: it rises whole), its
  **ports**, and the **overrides**: a role's material (Stone, Trim, Floor, Paving, Roof, Wood, Metal; the facade, the
  doors' style, the glass) for this placement only, and its **parts**, each with a tick: untick one to leave it out.
- **Looks of your own (painting Phase 5, format v47).** The inspector's **Look** is grouped: the map theme's, **This
  map's themes** (the looks of the packs for the map's Structure theme), **My looks**, **All looks** (those made for the
  piece first). **Save as my look…** (under Look) names the piece's look as it shows, your paint across the piece
  included, and keeps it in this browser; the piece then wears it and looks exactly the same (a role no layer gives is
  left out, so it keeps following the theme). A building in a style that gives more than materials doesn't: its trim, its
  posts' look and its upper storeys' own materials aren't held by a style of your own, and the dialog names those that go
  before you save (2026-12-22; `lookLossNote`, shared `editor/myLooks.ts`; docs/MAPMAKER_DRESS.md, 3.3 "Left out"). On a
  piece wearing one of your looks the dialog offers **Update** it:
  every piece wearing it changes with it. **My looks** (Set pieces tab) lists your looks and the map's own: **Apply**
  puts the selected set pieces in one (with none selected, **Place in it** makes it the look new pieces are placed in),
  **Rename…**, **Delete** (maps keep their copy), and **Save to my looks** for a look that came with a map. Several
  set pieces selected get one Look row. A map carries the looks its pieces wear (`lookDefs`, ids `my_<name>`; at most
  32), so it plays anywhere; a look nobody wears leaves the map (deleting, Explode, another look). A look holds roles
  only (stone, trim, floor, paving, roof, wood, metal, facade, doors, glass), so it fits any piece; paint on single
  parts stays with its placement. Layers: the Structure theme, then the look, then your paint. Copy and paste carry
  the looks the copied pieces wear (a paste into a map with a different look of the same id is refused).
- **Edit the piece: every copy** (a map's own piece only: one saved with Save as set piece, `local.<name>` in the
  map's `setPieceDefs`; not a shipped piece, nor a building, which the Build tool edits). Under its Parts, the inspector
  lists the parts again with ticks (none ticked: the whole piece) and edits the piece itself, so every copy in the map
  follows; each is one undo step, and the map keeps it through Save and reopening (`packages/shared/src/editor/setPieceAuthor.ts`;
  no map format change):
  - **Materials of its own** lists each material the parts wear as itself (not from a role: Save as set piece makes a
    role only of a material the best-matching style gives exactly), with its tint and how many parts wear it. Pick a
    role (Stone, Trim, Floor, Paving, Roof, Wood, Metal) and **Use style role**: those parts (or only the ticked ones)
    take the role instead, so every copy wears its style's material for it, and a change of style restyles them. A
    tint is part of the material (the same material tinted is another line); a block that takes a role leaves its tint
    to the role. Paint on one part of one copy (Paint, "This surface only") still wins over the role on that copy.
  - **Props in it** lists each kind of prop the piece is made of with its number. Choose what to put in its place, how
    large and turned how, and **Replace in every copy**: each of them (or only the ticked ones) becomes the other prop
    where it stands. **Replace all** on a prop's own card does the same for the props that stand on the map by
    themselves; it doesn't reach into set pieces. Both have the size **Fit inside**: nowhere larger than the old prop,
    so ways and cover stay as they were (`replacePiecePropsCommand`; the rules of both: `operations.ts` `propSwap`).
  - **Option from ticked parts**: name it (Ornament if left empty) and **Make option**: the ticked parts go under a new
    option of the piece, **On** by default, so every copy keeps its look and each copy's **Options** row can switch the
    group **Off** (removable ornament: one switch per copy instead of a tick per part). The option's name in the file
    is the label in camelCase (`ornament`, then `ornament2`…); the parts get `when: { "ornament": "on" }`. A part
    already under an option is under both. At least one part stays out of it, and a piece has at most 8 options.
  These edit the map's version only: the one in My set pieces stays as it was.
- **Which version of your own piece counts:** the map's, once the map has the piece. Placing it again from My set pieces
  shows, checks and places the map's version, and the copies that stand keep it (until 2026-12-22 your library's went
  into the map with it, under every copy). Only a piece the map doesn't have yet brings the one in My set pieces with it.
  Where the two differ, **Use your library's version (3 copies)** gives every copy the one in My set pieces, as one undo
  step: it stands over the Set pieces tab while the piece is in hand, and in a copy's inspector. MapMaker compares what
  the two are, not which is newer (a fixed piece has no rev, as a structure has). Each copy stays where it stands and
  keeps its style, its materials, and its paint and left-out parts on the parts that stand in the same place in the
  other version; what sat on a part that is gone, and a choice of an option it hasn't got, goes. Where a copy wouldn't
  fit, nothing changes, and MapMaker names the copy and what is in its way (`setPieceAuthor.ts` `otherInLibrary`,
  `useLibraryPieceCommand`). The other way round: **Export…** writes the version you place here, this map's, and
  **Import…** puts that file in your library.
- **Ports** (where a piece meets what's round it: its doors and openings) are drawn on the ghost's and the selected
  piece's outline: a door frame and an arrow out, blue for a door, green for an opening, **red and crossed where a wall
  stands in it** (a tile's wall or window, a block: MapMaker looks just outside the port, at waist to chest height),
  grey where the piece's own wall shuts it (a side left automatic, with nothing built against it). A port in a wall is
  a warning in the inspector and the issues list: open the wall (the wall's card: Select the wall; or cut the block), or move the piece.
- **The ground and the overlaps check:** placing or moving a piece lowers the terrain under its floors at once (a
  sunk trench carves its slot), the same as the map does when it loads; moving or deleting it gives the ground back
  (MapMaker keeps the ground you sculpted and works out the ground under floors from it, after every edit). MapMaker's **Overlaps** warning leaves a
  piece's own parts out: it points only at your blocks flush with a piece in another look.
- **A basement open to the sky meets the ground (2026-12-12).** A basement room or stairwell (`bore.sky`: `core.room_basement`, `core.stairwell_basement`) cuts the ground over its cell exactly. Ground as made a little over its roof (up to 0.6 m, `SEAL_LIP`) on the grid squares its edge crosses now comes down to 1 cm under the roof's top (groundBore.ts `GroundSeal`), worked out, never stored. Only where nothing stands on the room: a building over its cellar (DeVarne Hall) covers the edge itself, and the ground meets its walls as made. Before, that ground stayed up and the cut left its edge hanging over the roof with nothing under it: a light sliver along the edge (St. Jasper's admin basement by the chapel; pictures `docs/pictures/stj-chapel-tear-before.jpg`, `-after.jpg`). Ground higher than that (a hill the room is dug into) stays as it was.
- **Ground and floors (MapMaker fixes 2, 2026-11-09).** The worked-out ground (settle.ts `terrainUnderFloors`, never
  stored) does two things:
  - **Under a floor** it lowers the ground within 3 m of the floor's top (`FLOOR_REACH`). Deeper ground is kept: a hill
    a floor is buried in stays. That is on purpose: shipped maps hold floors the hill is meant to cover deeper than
    3 m (Sandfall's hypogeum rooms; the top of every flight cut into a terrace on Sunken Kingdom, Iron Coast and
    Whiteout Station, where the ground the flight arrives on is 4 m over its floor; Eagle Spires' stepped blocks), and
    a height grid can't tell those from a tunnel's cut. Measured: lowering deeper in general would have changed those
    six maps, opening pits up to 27 m deep. For a tunnel's cut or a sunken yard, select its floors and use **Cut
    ground to floors** (the selection menu): it lowers the map's own ground under them, however deep, one undo step
    (then roof the cut with a free block if it is a tunnel).
  - **At a step's foot** (a flight's first step, a kerb: a solid no taller than a player steps up) it brings ground a
    little under the step (up to 0.6 m) up to 2 cm under the step's base. New terrain sits 0.15 m under a level and a
    flight's first step is 0.25 m up: before, that 0.4 m lip stopped bots and players at every flight rising from the
    ground, and its foot had to be flattened by hand. No need now.
- **Explode to tiles** (inspector button, or the right-click menu): the placement becomes its parts, ordinary tiles,
  blocks, props, doors and lights you can edit one by one (they keep their ids, `sp_<placement>_<n>`, and are
  selected); one undo puts the set piece back. A hall front in another stone (**Stone outside**: Buff limestone, on the
  dorm bays and the Stair End Bay with the tower) goes back to rubble, and the message says so: only the set piece can
  have it, as a map file has no word for a room's own facade stone (`packages/shared/test/facadeStone.test.ts`). Saved as
  a set piece it does the same. The inspector says it above the two buttons, before either is pressed. A choice this
  MapMaker doesn't know (a newer game's) is kept when the map is saved, with a warning in the map check; Explode and
  Save as set piece say that it is lost.
- **Save as set piece:** select what it is made of (drag a box on empty ground with Select: everything whose middle is
  in the box on the level you're editing; Shift adds), then **Save as set piece…** (inspector, the tab, or the
  right-click menu). Name it; the dialog says what it holds (tiles, blocks, props, doors, ladders and lights; set
  pieces count as their parts; spawns and the like are left out), its size, ports, whether it mirrors, and whether its
  materials matched a look (then they become roles and the piece re-themes). It goes into **My set pieces**, kept in
  this browser next to your maps (`cs.setpieces`, at most 128 with your prop groups). Placed in a map, the map carries its definition
  (`setPieceDefs`), so the map plays anywhere.
- **Your library:** pick one of your pieces to **Export…** it (a `.setpiece.json` file, with the styles of your own it
  wears) or **Delete** it; **Import…** (under My set pieces) adds pieces from a file, checked first (a piece naming a
  tile, prop or material the game hasn't got is refused), and their styles to My styles. A piece that came with a map can be saved to your library from the panel. Nothing is
  uploaded.
- **The owner** also sees **Export for content/setpieces/**: the piece as a family file (its id `setpiece.<name>`) to
  add to `content/setpieces/` and ship, the way official maps are files (docs/CONTENT_PIPELINE.md, "Set pieces").
- **Prop groups** (Dress → Props): a few props put down with one click, as ordinary props in a named group: a sink row, a
  dorm corner, an office desk. Point at a wall and the group turns its back to it and stands against it; in a corner it
  touches both walls. R turns it, Ctrl frees it, right-click takes a group away. Make your own: select two things or more
  (props, blocks, doors, ladders, lights), **Save as prop group…** in the inspector; the dialog shows it from above with
  the side that goes to the wall. **My prop groups** keeps it in this browser, with Export and Import as set pieces have;
  **Prop groups on this map** lists the groups you gave a name. docs/MAPMAKER_BLOCKS.md, section 2.3.
- **Replace all with a set piece…** (every tile's inspector; set pieces part 6): pick a piece, and every placement of
  that tile in the map becomes it at the same cell, level and turn, selected, one undo step. A piece bigger than the
  tile must fit where it lands (MapMaker says what's in the way).
- **Retired tiles and Replace all** (set pieces part 5): an old big tile a set piece replaces leaves the Tiles tab
  (`content/setpieces/aliases.json`; so far the **Catwalk Gantry**, replaced by **Catwalk Bridge (Up)**). A map that
  places one still opens with it; its inspector says what replaced it and offers **Replace all N with …**: every
  placement of it becomes the set piece at the same cell, level and turn, selected, one undo step. Export then names
  the piece. In play the old tile already plays as the piece (the map loads it so), so nothing changes when you do.
- **Part 5's pieces** (docs/SET_PIECES_PLAN.md, "As built: part 5"): the **Sunken Arena** sinks 2 m into the ground
  (its floors carve the terrain, like the trenches: flatten bumpy ground first); the **Sea Wall** pieces are free blocks
  only, so put them on level ground (a beach's flat top) and line the bays up east to west, the sea to their south;
  stairs, ramps and the atrium's stairwell climb inside each piece, so turn it (most can't be mirrored).

## Room options (format v16)

Room, the Room variants (Pillar, Columns, Low Cover, Dais), Long Room, Large
Room, Great Hall, Plaza and Courtyard take **room options** in the tile
inspector (also `MapBuilder.tile(..., options)` in map scripts). They are
sized to the whole footprint and turn with the tile:

- **Layout**: As built, Empty, Central pillar, Four pillars, Column rows, Low
  cover, High cover, Dais, Central platform (1.5 m, one flight up) or Rubble
  (heaped in the corners, seeded by the tile so everyone sees the same). A
  layout replaces the furniture the room came with.
- **Floor**: Standard, Raised centre (0.5 m, a step all round) or Sunken
  centre (a 0.5 m pit with a step down; only where nothing is built below
  and, at ground level, no terrain). Layout pieces in the centre stand on it.
- **Ceiling**: Open (as before), Roof, Roof with skylight, Beamed roof or
  Vaulted ceiling (a shallow stone barrel vault along the room's long way,
  springing just over the doorways' heads, with two rib arches a cell; a beam
  carries it where a side has no wall). A roof is a walkable slab at the top
  of the walls, left off wherever something is built on top.
- **Corners**: Square, Posts, Columns, Chamfered or Rounded, wherever two
  solid walls meet (not beside an archway, railing or half wall).

### Ceilings on any piece: Add ceiling… (MapMaker phase 0)

The Ceiling choices above are no longer the configurable rooms' alone (MapMaker phase 0, docs/MAPMAKER_PARTS.md):
every tile takes `options.ceiling` (corridors, pack pieces, a stair's top storey, set-piece parts), built by the
same code in `map/geometry.ts` (roomOptionBoxes) with the same slab, skylight, beams and vault. A cell whose piece
already has a ceiling of its own at the top of the storey keeps it (no second roof fighting it); a roof is left off
wherever something is built on top, as on a room. Layout, floor insert and corners stay the rooms' own. The tile
inspector shows a **Ceiling** row on every other piece. No map format number: the option was always in the schema
(Sunken Kingdom's two Tall Rooms carried a Ceiling: Roof no build drew; it was dropped so the map plays as before).

**Add ceiling…** (the selection menu, the inspector's Build section, the tool bar's ⋯ menu; `editor/ceilings.ts`)
gives a whole selection one choice in one undo step: tiles take it as their option; set pieces and blocks, which take
no tile options, get it built as blocks at the top of their walls (the highest top of their boxes 1.5 m or taller,
over their outline): a slab, four slabs round a 3 m light well, a slab with oak beams across the short way every
2.7 m, or a slab over a shallow stone vault of eight strips along the long way, grouped as "Ceiling". Open takes the
option off tiles (blocks from an earlier Add ceiling go as any group does).

## Supports: Add supports… (MapMaker phase 0)

A building hanging over a slope or a cliff (owner, 2026-12-02: "a building hanging half over a mountain needs
supports under the overhang"): select its floors, tiles, set pieces or blocks and **Add supports…** (the selection
menu, the inspector's Build section, the tool bar's ⋯ menu; `editor/supports.ts`). The dialog says beforehand what it
will build: **Style** (timber, stone, steel, concrete), **Posts every** one bay (4 m) or two (8 m), and **Braces**.

- **Hanging**: a floor of the selection (any untilted floor box: a tile's slab, a set piece's, a block) with nothing
  built under it within a storey (a lower storey's walls carry it) and the ground as made more than 0.3 m below.
- **Posts** on the hanging part's outer edge (not where another selected floor continues it), at the corners and
  every 4 or 8 m, each from the floor's underside down to the ground (`terrainHeightAt`, exact at the post's middle) or
  the first floor below; past 32 m a post is stacked. A **footing** at each foot: a pad down to the lowest ground under
  it, 15 cm proud (a thin plate on a floor). A **beam** under the floor's edge between neighbouring posts.
- **Braces**: knee braces from each post up to the beam where the drop is over 3 m; an X of cross bracing between two
  posts both dropping more than 6 m. Collision (the owner's decision 5: braces stop shots and grenades always,
  movement only below 2.2 m) can't be told apart for one kind of block, so braces are kept out of walking space
  instead: every brace's lowest point is at least 2.25 m over the ground under it (knee braces shrink or go, cross
  bracing stops above that). They stop shots and grenades, as every block does.
- **Bots**: the posts are thin (25 to 60 cm) and stand on the outer edge only, so the navmesh under an overhang stays
  open.
- All of it is ordinary blocks (named Support post, beam, brace and footing) in one group, "Supports", added in one
  undo step: a click picks the lot, Delete takes it away, and Add supports again on the same floors says they have
  some. No map format number. The parts phase (2, "Adapting") derives the same supports and refits them when the
  ground changes.

Tested in `test/supports.test.ts` (posts within 2 cm of the ground, spacing, braces clear of walking, footings, one
undo step, on tiles, a set piece and blocks, a post stopping on a floor below) and the `editorux` e2e flow (a deck 5 m
over the ground, from the inspector).

Every layout and floor is tested for bot paths across the room in every
rotation (`test/roomOptions.test.ts`); cover keeps 2 m off the walls, since
narrower gaps drop out of the bots' navmesh.

Trim (baseboards, cornices, door and window frames, railing posts) is drawn
with the map but never collides, and has its own paintable slot.

### Weathering bands: damp and salt (Trim kinds, ART03-G1)

A building's style may give two more look-only Trim kinds (`building.trim` in
content/styles/<id>.json, beside the 3b kinds in docs/MAPMAKER_DRESS.md; code
`editor/buildingTrim.ts`): weathering made from the building's own materials,
with no texture, no shader and nothing that moves (ART03-Q1: 0 texture bytes).

- **`damp`**: round the ground storey's outside walls, from just below the
  ground up to the **tide line, 0.6 m over the ground** (fixed in code:
  `TRIM.damp.height`, ART03-Q5; a raised floor's ground is under its base, so the
  line follows the ground, not the floor), stopping at doorways as the plinth
  does, 1.2 cm proud. Given in a role (`{ "role": "stone" }`, the wall's own
  finish, its texture and coursing running through) it is that finish darkened
  by a **shade** multiplied onto its tint (default `#c6cad4`: about a fifth
  darker, blue kept most, so wet reads a little cool, not brown; a style may
  give its own `"shade"`). From 0.42 m it fades out in three 6 cm steps, each
  a quarter nearer the wall's colour, so it has no hard top line.
- **`salt`**: a faint, broken line just above the tide line: pieces 0.5 to
  1.1 m long, each 2 to 5 cm high, about one in four left out, laid out from
  where they stand (the same building always gets the same line), same cut at
  doorways. In the look the style gives, meant as a small lift over the wall:
  the wall's material a step paler (`{ "material": "core.plaster", "tint": … }`
  over a plaster tinted darker), or a pale material tinted near the wall's
  colour where the wall has no tint to lift.
- **Cost:** for a 4 × 2-bay house 52 damp boxes (13 spans × 4 steps) and about
  45 salt pieces, merged into the level with the other trim; four more surface
  styles for the damp steps, one for the salt, where a map uses them. Never in
  collision, the navmesh or the map file; no map format number.
- **Which styles:** a style opts in kind by kind. None of the shipped styles
  gives them yet (no shipped style has a plaster wall; Desert City's sandstone
  ashlar has no Trim; Imperial Arena's Dressed Limestone has Trim): the owner
  picks from the comparison pictures (docs/design/art/2026-12-21-art03-g1.md).
  Single-corner chips and moss in shade wait (ART03-Q4).
- Tests: `packages/shared/test/buildingTrim.test.ts` (heights, the fade's
  steps, the broken salt line, doorways, outside only, a raised floor, the
  shade, and the shipped styles' trim
  fingerprinted as on main so their pictures are unchanged).

### The frieze: a band over the door head, outside and in (Trim kind, ART02-G2)

A style may give one more look-only Trim kind, `frieze` (`building.trim` in
content/styles/<id>.json; code `editor/buildingTrim.ts`): the place for a
band pattern "above the opening, repeated once inside" (PLAN; study
ART02-Q2). Made exactly as the other kinds: never in collision, the navmesh or
the map file; no map format number; nothing on the server.

- **Where:** from the **door head (3.0 m) to the ceiling (3.5 m) over each
  storey's floor** (`TRIM.frieze`), 3 cm proud: round the storey's outline
  outside (meeting at corners as the other outside bands do) and on every
  inner wall face inside (outline walls' inner faces and both faces of inner
  walls, as skirting finds them). A raised floor keeps it 3.0 m over the floor.
  It runs on over a 3 m door's head; an opening that reaches above 3.0 m (an
  arch, a wide opening, a tall school window) cuts it, inside and out, so the
  doorway's clearance is untouched. Only on walls that reach its top.
- **Its texture starts at the band:** a band box carries `texOrigin` (the
  point its texture starts from, its box before any turn; `WorldBox`,
  map/faces.ts `flatOf`), so its pattern's v starts at its own foot and u at
  its own start along the wall, not at the world's origin. A 0.5 m pattern
  (`core.jade_band`, `core.lapis_fan`, both 0.5 m units) therefore shows one
  whole repeat in its height wherever the band stands (a copy lifted 3.2 m,
  whose band foot is at 6.20 m, shows the same whole repeat; with the world's
  origin it was cut 0.4 of a repeat in, as on the span lintel in
  docs/design/art/2026-12-21-art02-prep.md), and each span between openings
  starts on a whole repeat. Turned and mirrored copies lay it the same way.
  A joining player gets the origin with the trim (map/validate.ts reads it
  back); a client without it draws the band with the world's origin.
- **Drawn 4 mm inside 3.0..3.5 m** (`TRIM.frieze.inset`), so none of its
  faces lies on a lintel's foot (the door head) or a pilaster's, cornice's or
  string course's face at 3.5 m; the texture is still laid from 3.0 m, so the
  pattern loses a 4 mm edge top and bottom (one pixel of a 128 px band), not
  a step. Inner faces along z stop 5 mm lower still, as skirting does, so two
  never meet in one plane in a corner.
- **Which styles:** none of the shipped styles gives it (the 4-style trim
  fingerprint in buildingTrim.test.ts is unchanged). Its first use is for
  the two new styles, Jade Empire and Sunken Dynasty, chosen by the owner at
  the ART02-G3 picture review (`{ "frieze": { "material": "core.jade_band" } }`
  or a role).
- **Cost:** for a 4 × 2-bay house of two storeys, 48 boxes, merged with
  the other trim; one surface style where a map uses the band's material.
- Tests: `packages/shared/test/buildingTrim.test.ts` ("the frieze (ART02-G2)":
  heights outside and inside, over the door, cut at an arch, a raised floor,
  the texture origin on a copy lifted to 6.20 m and on turned copies, the map
  as played, no shipped style changed). Pictures:
  docs/design/art/2026-12-21-art02-g2.md.

## Where you can build: grid, playable boundary, build limit

MapMaker draws the build area on the level being edited
(`client/src/editor/buildAreaVisuals.ts`, rules in `shared/src/editor/buildArea.ts`):

- **The grid** (View → **Grid**) is local: it covers the cells round where the
  camera looks at the level being edited, fades out with distance, and draws
  every 4th line stronger. It grows as the camera rises (12 to 40 cells) and is
  rebuilt only when its centre moves 4 cells, so it stays cheap.
  **Full grid** (View → Full grid) draws every cell of the whole build area instead,
  on demand. Grid off hides either; the outlines stay.
  The level being edited is drawn **green** (the level list's highlight is the same green); the other levels with
  something on them that are shown (below it, and above it with Show all levels, H) get a fainter **blue** grid at
  their own height (owner, 2026-11-16), so the working level reads at a glance. One line system for all of them.
- **The playable boundary** (orange, at the level and 6 m up with corner posts):
  the map's **Boundary** (Map settings → Gameplay), or, when it has none, its terrain's
  edge. A faint copy shows through hills and buildings.
- **The build limit** (white, dashed, with corner posts that span the levels):
  where placement stops. Tiles stand within **256 cells** (2,048 m with 8 m
  cells) of the centre and **16 levels up or down** (`MAX_TILE_CELL`,
  `MAX_TILE_LEVEL` in the map schema). A placement past it is refused with
  "past the build limit…", and the level strip says when a level is the last.
- **The scenery zone** between them (a hatched orange band just outside the
  boundary, labelled) is meant to be built in: scenery there blends the play
  space into the world round it cheaply (owner, 2026-11-05). Nothing warns about
  it; the status bar names the zone when the pointer is there.

The camera may fly out to the build limit (and 600 m up). Photo mode (Set
thumbnail) hides all of it.

**The ghost says why** (`shared/src/editor/ghostWhy.ts`): beside the pointer, a
refused tile or set piece says why in a few words ("Overlaps the Corridor on
Ground", "Past the build limit (16 levels up or down)"), and the status bar has
the whole reason. Spawns, pickups, props, vehicles and NPCs over nothing ("No
floor under it": no ground within 1.5 m, no floor, block, wall or prop top
within 1 m, no water) are refused: the ghost goes red with the reason beside it
and on the status bar, and the click places nothing. Spawns, pickups, vehicles
and NPCs outside the playable boundary (or past the build limit) are refused the
same way. Props outside the boundary are scenery: the card notes the scenery
zone, as for tiles. Only placing is refused: moving, pasting or editing what is
already on the map still works (the validator warns as before).

**The budget bar** (in the bottom status bar; `shared/src/editor/budgetCounters.ts`)
shows the budget nearest its limit: green OK, amber Near (80 %), red Over, each
with its word. Click the name to select what it counts; the arrow lists every
budget above it (docs/MAP_BUDGETS.md).

**Keys:** `?` (or the tool bar's Keys button, in every tab) lists every key MapMaker binds,
from the same table its keys are bound with (`shared/src/editor/keymap.ts`).

## Floors over tall pieces (format v26)

A grid cell holds one piece. A piece that stands more than one level tall
(Tall Room, Atrium, Triumphal Arch, Hypostyle Hall, Temple Pylon, Arena
Seating, City Wall…) holds its cells on its upper levels
too, so nothing else can be placed there, even where it builds little or
nothing. To put a floor in up there (the ceiling of the storey below, a floor
to build on), the floor becomes part of that piece:

- **Place a Platform on the cell** (go up to that level first, Page Up or the
  level strip): instead of a second piece in the cell, the tall piece gets a
  floor of its own there. The ghost shows green where that works.
- **Or select the piece** and tick **Floor on Level N** under *Upper floors* in
  the inspector: a floor over its whole footprint at that level. Untick it to
  take it out (one undo step either way).

The floor is a full 0.5 m slab at that level's floor height, like a floor the
piece came with (theme floor on top, underside below; paint it as usual), and
it collides. Columns, arches and piers that rise through it still stand. Only
storeys a piece leaves without a full floor take one: not its bottom storey,
not stairs, ramps, towers or lifts (their upper storey is the way up) and not
buildings drawn from a model. Stored per cell in the piece's own frame
(`TilePlacement.upperFloors`, `"dx,dy,dz"`), so it moves and turns with it;
`geometry.ts` `canAddFloor` / `cellSlab`, `editor/operations.ts`
`placeTileCommand` / `setUpperFloorsCommand`. Tested for every such piece with
every floor in, turned and not, by the flicker audit's rule (no two faces in
one plane: `test/upperFloors.test.ts`).

When a placement is refused, MapMaker says what is in the way (the piece and
the level) and what to do instead: pick a free cell or another level, move or
delete the piece, or, on a tall piece's empty upper storey, the floor above.

### Build up: a storey over a piece (MapMaker)

The owner's case (2026-12-02): one Room on the ground, its walls with windows and a door, no ceiling, no stair; on
Level 1 the Walls tool had nothing to build on, since walls are a tile's cell sides. **Build up** adds that storey
with the machinery there is (`editor/buildUp.ts`): on Level N, with nothing there at the pointer and a piece below
whose top storey is Level N-1, the **Walls & Openings** tool (when the pointer isn't on a side of Level N) and the
**Place** tool with a Room picked show the storey's ghost and "Build up: add a storey over <piece>"; a click adds it,
one undo step. Selected pieces get the same from **Build up** in the selection menu, the inspector's Build section
(beside Add supports… and Add ceiling…) and Ctrl+K.

- **The storey** is the same tile (a plain Room over the Room variants), turned the same way, in the same family,
  paint and corners, one level up over the piece's whole footprint. Its own floor is the room below's ceiling.
- **Its sides** are copied from below where a side was chosen (on the piece or on its neighbour): walls and windows
  as they are, with their glass; doorways, arches and other ways through become solid walls (a door 4 m up leads
  nowhere); a two-storey style below (High wall, Grand arch) leaves the side open, since its wall already stands
  there. Sides left on Auto stay Auto. Then the wall's card (Select a side) edits them as on any tile.
- **Refused**, saying why as the other refusals do: stairs, ramps, towers and lifts (their top storey is the way
  up), pieces two or more storeys tall (their upper storeys are their own: Upper floors above), open ground (yards,
  platforms), pieces without a floor of their own (tunnels, pits), buildings drawn from a model, and a piece whose
  storey above is taken (the piece there named). A selection builds over the pieces that can and names the rest.
- **No stair is built.** When no way up reaches the new storey (walking on its level through doorways to a stair's
  top, or a ladder, jump pad, lift or zipline in or beside it) the toast says "No way up yet: add a stair or ladder
  (Ways up)"; View ▾ → Walkable shows it cut off in orange. No map format number: it places ordinary tiles.

Tested in `test/buildUp.test.ts` (the owner's room in every turn, sides as built, one undo step, a Long Room, a
neighbour's choice, a High wall, the refusals, ways up) and the `editorground` e2e flow (the owner's case on Level 1,
then a window and a wall on the new storey).

## City kit (Quaternius Downtown City MegaKit, 4/3 scale)

The kit is scaled by 4/3 so its 3 m storeys are our 4 m levels and three of
its 2 m bays fit an 8 m cell side (`tools/content/prepare-city.mjs` builds
`packages/client/public/city/` from the download; the kit itself stays out
of the repo).

**MapMaker doesn't offer its buildings and streets any more** (2026-12-25; it is one of the two old packs:
docs/CONTENT_PIPELINE.md, "Who made it"). A map keeps the ones it has; for a new road take our Street and Intersection,
for a building rooms with a facade, until we have city buildings of our own.

- **Buildings**: Brownstone (2 × 2 cells), Midrise
  (2 × 2) and Office Block (3 × 3). Each is a solid block the height of the
  model (stand on the roof); its street face is local north. Nothing builds a
  wall against one.
- **Streets**: City Street (1 cell along the road, 2 across)
  and City Crossroads (4 × 4). Open ground with open edges: streets join each
  other, courtyards and plazas without walls. The kerbs are flattened to a
  few centimetres, so the whole tile is walked at floor height.
- **Facades** (room option *Facade*: city brick, shopfront and brick, or
  painted plaster; the Style Pack facades are below): the outside of a room's walls is dressed bay by bay,
  windows and plain wall in turn on upper floors (a shopfront or brick base
  on the ground floor), bands over doorways and under windows, a cornice
  where nothing is built above and columns on the outer corners, which go on
  12 cm past the cornices over the roof line. The facade
  stands 0.32 m proud of the wall (past a neighbouring courtyard's own wall;
  the corner's column stands there too, and the wall round the corner is
  dressed up to it) with frames round the openings; up to the roof line it is only visual, so doorways and windows
  are exactly our own. Stack rooms with the same facade for taller buildings.
  Downtown (`maps/downtown.json`) shows all of it.
- **Rooftop walls** (owner, 2026-12-23; `map/parapets.ts`; the orbital hull, glass and neon facades too): what a facade
  puts over the roof line, its parapet and the corner columns, is solid. It stops rounds, sight and somebody lying flat,
  by a few boxes along the model's own outline. The city kit's are sheets a few centimetres thick, and a round takes
  them for the wall they stand for (`WorldBox.thick`): pistols, SMGs, rifles and light machine guns stop, heavier rounds
  get through weakened (none through neon's concrete). The wall opens, in the picture and the collision alike, where a
  way leads onto the roof: at a ladder's top its own width and 45 cm more on either side; as wide as the floor, block or
  prop (a bridge, a plank, a stair or ramp; 0.9 m at least) that meets the roof line from outside with nothing standing in
  between; at each stop of a mover.
  In MapMaker there is nothing to set: put the ladder or the plank there, and the opening comes and goes with it.
  Players climb over it anywhere, and so do bots off a roof without any way down (docs/BOTS.md, "Parkour").

## Style Packs (`editor/stylePacks.ts`, `map/packTiles.ts`, `map/packTiles2.ts`, `map/packTilesAncient.ts`, `map/packTilesMedieval.ts`, `map/packTilesHarbor.ts`, `map/packTilesSnow.ts`, `map/packTilesDesert.ts`, `map/packTilesJungle.ts`, `map/packTilesIndustrial.ts`, `map/packTilesOrbital.ts`)

Sprint 7, Set 1 "Foundation": 01 Military Compound, 02 Frontier Dust, 03
Imperial Arena, 04 Orbital Station, 05 Gothic Estate, 06 Jungle Ruins, 07 Neon
Megacity, 08 Suburban Chaos and 09 Sands of Egypt (the Egypt theme asked for
alongside the set), then from the owner's tileset sheets 10 Medieval Village,
11 Coastal Harbor and 12 Snow Outpost, then 13 Industrial Factory (owner, 2026-11-12: a pack of our own pieces)
and 14 Urban & Civilian (owner, 2026-11-13: a list of existing pieces, no demo map yet);
09 is now **Desert City**, which
replaced Sands of Egypt (owner, 2026-10-31) and still carries all its pieces,
and 06 Jungle Ruins was refreshed from the Jungle Ruins sheet with the Ancient
Temple sheet folded in. One registry (`STYLE_PACKS`, in pack-number order). A Style
Pack is a themed selection of the kit: the **Style Pack** picker under the
MapMaker palette's search box narrows the tiles, props, gameplay pieces
(Entities → Scenario), vehicles and pickups to one pack (headings left empty
hide), shows its blurb, facades and demo map (two lines, the rest behind More), gives its gameplay pieces
tooltips saying what they are for in that pack, and **Use theme** sets the
pack's theme. Packs only group content: everything in a pack mixes with
anything else, and *All pieces* shows the lot. Box-built pack tiles are
geometry like the core buildings (walls take the theme's wall paint,
furniture its solid paint); the parts that must look the part in any theme
(sandbags, earth berms, corrugated roofs, rails, rock) carry a library
material of their own (`LocalBox.surface`). Every climbable pack piece is
tested for bot paths in all four rotations (`test/stylePacks.test.ts`).

**No pack lists a piece by Kenney or Quaternius** (owner, 2026-12-22; done 2026-12-23): 247 of the packs' 788 prop
entries were theirs. Where a piece of ours does the same job it took the place (80 entries), else the piece went, and
is on the wanted list: [2026-12-23-old-packs-out-of-building.md](coordination/2026-12-23-old-packs-out-of-building.md).
A pack may list a species of the environment (`env.*`: the harbour's rocks, the estate's dead tree) besides props and
kit families. The packs' own building tiles are as they were, Neon Megacity's six Kenney towers among them: they are a
later step.

### 01 Military Compound (modern industrial)

Theme **Military Compound** (`core.military`: dark concrete floor, bunker
concrete walls, olive corrugated pillars and steps, steel trim); also
Bunker and Canyon Outpost. Materials: Bunker Concrete, Olive Corrugated, Grey
Corrugated, Burlap (ambientCG).

| Kind | Pieces |
|---|---|
| Tiles (16 new) | Barracks (2 × 1: bunks, lockers, corrugated roof), Guard Tower (stairs to a sandbagged 3 m lookout under a roof: sees over the 4 m wall), Pillbox (slits all round), Vehicle Shed (2 × 1, open front), Compound Wall, Compound Wall Corner, Compound Gate (a 3 m gateway for a blast door), Catwalk Gantry (1 × 2: stairs to a railed deck 4 m up meeting the level above), Helipad (2 × 2); plus core Bunker, Warehouse, Catwalk |
| Trenches (modular) | Trench, Trench Corner, Trench Junction, Trench Crossing, Trench Mouth (opens out; steps down the berm ends), Trench Fire Step (plank steps up through the berm), Trench Dugout (roofed): 3 m channels between 1.25 m earth berms (a step short of a jump) with a 0.3 m sandbag lip, so a standing player just sees over; open tiles, so they join into networks |
| Facades | Bunker concrete (plinth and cap), Corrugated sheet (flashing) |
| Props (39) | Sandbag Wall, Low Sandbags, Sandbag Corner, Nest and Stack, Blast Wall (gabions), Steel and Czech Hedgehog, Concrete Tank Trap, Razor Wire, Camouflage Net, Landing Craft (three), Timber Baulk and Stack, Ammo Crate(s), Fuel Drum, Concrete, Jersey and Water-filled Barrier, Hazard Block, Shipping Containers (20 and 40 ft), a parked buggy and armoured truck; plus cargo crates, steel-framed crate, street lamp, dumpster, tent, radio, fuel can, warning sign, cone, bunk bed |
| Gameplay | **Blast Door** (a door variant: thick, chevroned, in a heavy frame, slower; E or logic opens it), **Alarm Light** (a red bulb that starts off and blinks when a rule switches it on), **Destructible Barrier** (a breakable concrete block, 400 HP, back after 30 s); concrete barriers, gabions, razor wire and ammo crates break, fuel drums explode; mounted guns are the turret mounts (MG, rockets, sentry, arc turret); jeep, rover, tank; breakable walls, gas cylinders, laser fences and mines |

### 02 Frontier Dust (Wild West)

Theme **Frontier Dust** (`core.frontier`: weathered planks and siding) and
**Frontier Adobe** (`core.adobe`); also Frontier Saloon and Desert Town.
Materials: Weathered Planks, Weathered Siding, Adobe, Dusty Road (ambientCG).

| Kind | Pieces |
|---|---|
| Tiles (15 new) | Saloon (2 × 2, two storeys: porch and false front, a double-height bar room, stairs to a gallery and rooms over the street), Bank (barred teller counter, a thick-walled vault with a 3 m doorway for a vault door), Jail (office, three barred cells off a corridor), General Store, Chapel (1 × 2: pews, dais, bell tower), Livery Stable (2 × 2: stalls, hay loft up the stairs), Rail Station (ticket office, covered platform), Water Tower (three storeys tall), Mine Entrance and Mine Tunnel (timbered, with cart rails), Main Street, Boardwalk Street, Rail Line, Rail Crossing, Corral (2 × 2) |
| Facades | Frontier false front (siding; a plank front over the street door, stepped up in the middle, with an awning and boardwalk), Adobe (vigas under a rounded parapet) |
| Props (56) | Mine Cart, Ore Cart, Dynamite Crate, Dynamite Bundle, Mine Timber Frame, Buffer Stop, Rail, Hitching Post, Water Trough, Wagon Wheel, Wanted Board, Outhouse, Tumbleweed, Covered Wagon, Wind Pump; plus barrels, crates, straw, a timber stack, a bucket, a hand cart, a headstone, tables and chairs, gold bars, and the *Mines & Caves* pieces |
| Gameplay | **Saloon Doors** and **Vault Door** (door variants: louvred half-doors swinging on both posts; a round steel door swinging on one hinge, locked), **Steam Train** (our own locomotive and two flat wagons, on the palette again since 28 December 2026: they ride hidden blocks on a mover; ride a wagon, the footplate or the cab roof, and get out of its way: movers set to 4 m/s or more run over whoever they sweep into), **Mine Cart** (a cart on a block you can stand on, rolling along its rails and back), **Breakable Planks** (a breakable block in weathered planks), **Dynamite** (a throwable: 3 s fuse, 6 m blast; pick it up as an item), dynamite crates and bundles that go up when shot; board barricades, crates |

Props can ride movers (`MoverEntity.props`, map format v20, optional): they
are drawn following the mover and never collide (the validator makes them
non-solid; the mover's blocks are what you stand on and bump into). The
Mine Cart and Steam Train palette entries place the blocks, the models and the
mover in one step; the mover inspector lists nearby props under
*Props riding along*. Doors take a *Look* (`DoorEntity.style`: sliding, blast,
saloon or vault); the look never changes how a door opens, locks or blocks.

**Doors that fit themselves** (owner, 2026-11-18, "1a"; map format v52;
`editor/doorFit.ts`, `map/blockDoorways.ts`). Placing a door with the door tool,
or picking another *Look* in its inspector, cuts the wall it stands in to the
look's doorway: on a tile's side the side's wall style becomes the *Doorway*
(every square look) or the *Arched doorway* (the *Arched door*: a round-headed
oak double door 3 m wide and 3.6 m high, springing at 2.1 m), as Walls &
Openings would set it; in a wall of free blocks (static solid blocks standing
level, 2 m thick or less) each block the opening crosses gets the doorway in
its `doorways` (`{ style, at, y }`: along its long side from its middle, the
sill from its bottom) and is built as that wall style's pieces round the
opening: the same collision (an arch's steps), frames, voussoirs and soffit,
on both faces and through the block's thickness, in the block's material (the
trim in the theme's). Over a block wall the door tool snaps into it (on the
block's middle plane, 50 cm steps along it); elsewhere doors snap to cell sides
as before. The door goes to the middle of the wall's thickness (a room's
outside wall: 25 cm in; between two rooms: the boundary). The doorway is the
wall's: erasing the door leaves it (a block's inspector has *Fill in its
doorway*); a door already placed is fitted with its inspector's *Fit the wall
to this door*. A doorway cut in blocks is framed on both faces; a tile's
outside wall keeps the Doorway framed inside only, as on every shipped map (the
Arched doorway's voussoirs dress both faces).

**Room doors** (28 Dec 2026, DOOR-NARROW; format v81; `DoorEntity.size: "room"`,
`sim/scenarioDefs.ts` `ROOM_DOOR`). A door has two sizes: 3 × 3 m, and 2 × 2.6 m for the *Room doorway*
(`door_room`). Two that fit two openings, no free width: a leaf fills its frame. Every look takes both
but the Arched door. One put into a Room doorway takes its size by itself; elsewhere the door's card has
*Size*, and the wall is cut to it. New look: *Painted door* (`painted`, a framed house door with a knob
and a letter plate: one leaf at the room size, two at the full one). In a drawn building the Room doorway is offered
among the openings (it wasn't before: only step lists could put one in), and stays an opening without a door, as it always was, until its wall's card hangs one (`{ style: "door_room", door: { kind } }`).
All of it works as every door does: what opens it, its lock, logic, its sound, the way it keeps clear.
- *Clearance, measured* (`test/roomDoor.test.ts`): small, standard and large bodies walk through both ways, straight
  and at 45 degrees; it doesn't shut on somebody in it, at the posts either; bots of all three sizes find their way through.
- *Many doors:* the bots' routes tell the first 14 openings of a map apart (`OPENING_BITS`). A locked door past
  those they take for an open way; its card says so. Doors that open by themselves are fine.
- *Not for a 1.5 m opening:* bots can't pass one.

**Doors made of parts** (28 Dec 2026, MODULAR-DOORS; format v82; the plan and the numbers:
docs/design/2026-12-28-modular-doors.md). Five kinds beside the older ones, each with a doorway of its own: *Dorm door* and
*Utility door* (Room doorway), *Oak entrance* and *Gym door* (Doorway, two leaves), *Chapel door* (Arched doorway).
On a door's card they stand first, as pictures; the wall is cut to fit. Under *Parts*: finish, handle, hinges, what
the hardware is of, threshold, how it moves (swings, slides, goes up), which way it opens, which side it hangs on, and
a number of up to 4 letters and figures. Another kind in its place keeps the number.
- *What it is:* `DoorEntity.style` and `parts`, on a building's door and a set piece's as well. `map/doorMakes.ts` says
  what each kind comes with; only what differs is saved.
- *How it moves:* `sim/scenarioDefs.ts` `doorMotion` gives each leaf's hinge or track, travel, seconds and side;
  `leafBox` its body. Picture (`game/madeDoorVisuals.ts`), shots and movement all go by it. The older kinds are in the
  same table as they were: two leaves sliding into the wall, whatever they look like.
- *What it is drawn of:* leaves and hardware of the kit (`kit.door.leaf_*`, `kit.hardware.*`), one draw a kind for the
  whole map; one mesh for all number plates; the lining and the threshold are trim of the wall (`map/doorTrim.ts`).
- *Step lists:* `door` takes `parts`.
Breakable props are rule targets for *Object destroyed* (a dynamite crate by
the vault door can blow it open).

**Demo maps.** *Iron Compound* (`maps/iron_compound.json`,
`maps/iron_compound.json`): a walled compound (barracks, command bunker,
armoury pillbox behind a garrison-only blast door, vehicle shed, helipad,
two guard towers with mounted guns, a gantry onto the barracks roof) facing
a trench line; the main gate's blast door is worked from buttons inside and
out, with alarm lights blinking while it stands open. *Dustwater*
(`maps/dustwater.json`, `maps/dustwater.json`): a town on one main
street (saloon with swinging doors, bank and vault, jail, store, barber,
hotel, adobe cantina and houses, chapel and graveyard, livery and corral,
water tower), a train through the station all match, and a mine tunnel up
the hill with a cart running in and out; blow the dynamite crate by the
vault (or work the combination) to open it.

### 04 Orbital Station and 07 Neon Megacity

| Pack | Theme | Room options | Own tiles | Own props | Demo map |
|---|---|---|---|---|---|
| 04 Orbital Station (clean sci-fi) | `core.orbital`: grated floors, white Station Panels, white panel cover, Glow Trim | Facade **Station hull (viewports)**, roof | Hangar Bay, Reactor Hall (kit tiles); the research base's eight (`map/packTilesOrbital.ts`, below) | 8 (category *Orbital Station*; 25 before 2026-12-23) | Halcyon Station |
| 07 Neon Megacity (futuristic city) | `core.neon_megacity`: Wet Asphalt, dark concrete, glass, Neon Tube trim | Facades **Glass tower** and **Neon block**, roof | None (its four towers, Corner Shop Block and Apartment Block were an old pack's: not offered since 2026-12-25, maps keep theirs) | 8 (category *Neon Megacity*; 23 before 2026-12-23) | Neon Spire |

Orbital Station also lists white wall sections (plain, with a window, a
doorway, a pillar), a control console and cabinet, a heavy machine, a
satellite dish, a sci-fi crate, a bed, a seat and a strip light already in the
game, and the core corridors, atrium, stairwell and catwalks; Neon Megacity
lists a street lamp, a sign, a barrier, a dumpster and a sci-fi crate, and the
core street and intersection, courtyards, platforms, bridges and terraces.

**Orbital Station pieces.** *Hangar Bay* (3 × 3 cells, two storeys): a
landing pad under a gantry along the back wall, stairs up the west side;
open its front (edge style *No wall* on both storeys) and seal it with a
force field. *Reactor Hall* (2 × 2, two storeys): a catwalk all round with
glowing edge trim, stairs up, coolant pylons, room in the middle for the
**Reactor Core** prop; pair it with a low-gravity zone. Props: field emitter,
space viewport (a round window onto stars for any wall), reactor core, cryo
pod, holo globe, cargo crate, coolant pipes. The **Station hull** facade dresses a
room's outside in white panels with round viewports, a glowing trim line,
cornices and lit corner columns.

**Orbital Station: the research base** (owner, 2026-11-12: "Sci-Fi Research" extends pack 04, it is not a pack
of its own). Eight more tiles for a planetside base, drawn in code in `map/packTilesOrbital.ts` (box helpers from
packTilesMedieval.ts; `disc`, `drum` and `mast` from packTilesSnow.ts) in the pack's existing materials (White
Panel, Station Panels, Dark Tech, Light Panel, Glow Trim, steel, tread plate): no new theme, material or texture.
Hangar Bay and Reactor Hall stay kit tiles in `content/tiles/core.json`; both sources share the `orbital.` prefix
in one catalog, and the palette groups a pack's tiles by that prefix or the pack's `tiles` list, so they sit
together. Lights are steady strips and trim lines (nothing blinks; no large lit surface).

| Tile | Cells | Ports | What it is |
|---|---|---|---|
| `orbital.lab_module` Lab Module | 1 × 1 | N, S | a white-panel room 3.4 m high, doors N and S, a Dark Tech workbench along the west wall, a sample table, an open window band E |
| `orbital.airlock_tube` Airlock Tube | 1 × 1 | N, S | an enclosed corridor 3 m wide N–S, its upper corners cut at 45° (an eight-sided section), four steel ribs round it, a light strip down the floor; open at both ends (put doors there for an airlock) |
| `orbital.landing_pad` Landing Pad | 2 × 2 | perimeter at level 0 | a deck 11 m square and 1 m up, a ramp 4 m wide S and N, light strips along its edges, a painted eight-sided ring |
| `orbital.comms_array` Comms Array | 1 × 1 (4 levels) | all sides at level 0 | an equipment hut (doors S and N, a console) with a 9 m lattice mast and an upturned dish on its roof (15 m in all; the roof is not reachable); the east 2.6 m stays clear |
| `orbital.greenhouse` Greenhouse | 2 × 1 | perimeter at level 0 | a hall of open window bands between steel posts over a 0.9 m sill, two doors S and N and one at each end, roof ribs and a ridge, five planter beds 0.7 m high as cover |
| `orbital.sky_tube` Sky Tube | 1 × 1 (2 levels) | all sides at level 0; N, S at level 1 | the Airlock Tube's section 4 m up on four legs, three windows each side; meets `snow.catwalk`, `snow.metal_stair` and upper floors; walk under it |
| `orbital.rover_bay` Rover Bay | 1 × 2 | S (cell 0), N (cell 1) | a garage 3.5 m high, its south end open 6.4 m wide over a ramp sill onto a floor 0.25 m up, a service pit cover (a plate, no hole), a bench, a door N (one step down) |
| `orbital.hab_dome` Hab Dome | 2 × 2 (2 levels) | S (both cells) | an eight-sided drum 14 m across (one door S, on the seam of the two south cells) under a stepped dome 7.1 m high, a column and two benches inside |

Simplified: window bands are open (glass comes from edge styles); the greenhouse roof is a solid slab in the
glass-facade paint under its ribs; the dish is a stack of eight-sided tiers pointing straight up; the tube's ribs
are eight-sided only over the top (walls, cut corners, roof); the dome is solid tiers over a flat ceiling 3.5 m up;
the pit cover and the pad's ring are drawn only. `test/stylePacksOrbital.test.ts` walks bots into or onto every
tile in all four rotations (the pad by each ramp, the sky tube from a metal stair and on to a catwalk, the rover
bay by its sill and its north door) and checks each tile draws no two faces in one plane. The coverage map
(`maps/test_coverage.json`) still needs one of these tiles placed in MapMaker (`coverageMap.test.ts` asks for a
code tile of every pack that has any).

**Neon Megacity pieces.** Towers from Kenney's City Kit (Commercial) fitted
to whole cells (solid, their street face local north, roofs walkable at the
height measured from the model: 31, 49, 39, 47, 9.5 and 13 m). Props: neon
barrier, slim cone, vending machine, holo kiosk, noodle stall, rooftop AC
unit, water tank and antenna. The **Glass tower** facade
is a dark curtain wall with every other bay lit and a neon cornice; **Neon
block** is dark concrete with lit windows and AC units, sign blades, magenta
neon bands and shopfronts with half-raised shutters.

**Gameplay pieces** (Entities → Scenario; the picker narrows the list to each pack's):

| Piece | What it is |
|---|---|
| Force Field | A solid block marked *Force field*: a glowing sheet of scrolling bands between two emitter posts, humming while it stands. Stops players and vehicles; shots, grenades and sight pass straight through (its collider is in its own physics group, so only movement queries see it). Logic switches it like any block: *Drop / crumble block* or Disable turns it off (it crackles out), *Rebuild block* or Enable back on; *Starts hidden* for a field that logic raises. Snaps to doorways. Navigation sees it in its idle state. |
| Low-Gravity Zone | A zone with *Gravity* (× the map's, 0.1–3; the palette entry uses 0.35). Inside, movement falls at that fraction (higher jumps, slow floating falls, longer jump-pad flights, softer landings for fall damage), on the server and in client prediction alike; bots are given pad landings traced through it. Always on, whatever logic does to the zone. Drawn in play as a faint column of rising motes (sinking, orange, when heavier than normal). |
| Sensor door (Kind on a doorway's card) | Sliding doors open as anyone comes close (or only one team, with *Team only*); airlocks are two of them either side of a short room. |
| Tower Elevator | A 3 m cab riding three storeys up and back (a mover); set the second point's height to reach any roof. Bots ride lifts. |
| Sky Tram | A tram car (floor, roof on posts) on a mover running 24 m along its facing and back: ride it roof to roof. |
| Neon Sign, Holo Billboard | Light fixtures `sign` and `billboard` with *Words* and a size: lit letters on a dark box with a neon tube border, or a glowing, see-through screen with scanlines. They are lights, so logic switches, recolours, flashes and blinks them (a blackout console). |
| Transit | A track (Paths → Track, NPC traffic) with *NPC cars* laid on an elevated deck: hover cabs lap it all match, run down anyone in the way and can be shot up or taken (Neon Spire's skytrain, as in Undergate Transit). |

**Demo maps.** *Halcyon Station* (`maps/halcyon_station.json`, script
`maps/halcyon_station.json`): a station ring round a
low-gravity reactor hall, a hangar sealed by a force field (the control room
vents it), labs that seal behind a field, an airlock onto a floaty exterior
gantry, windows onto space all round. *Neon Spire* (`maps/neon_spire.json`):
streets and a crossroads under neon signs and billboards, a glass elevator up
the 31 m Spire to the sniper roost, two three-storey blocks joined roof to
roof by the sky tram, a skytrain loop 12 m up with hover cabs, and a roof
console that blacks the neon out for 12 s.

Content: `tools/content/prepare-packs.mjs` models our own props and facade
pieces in code (`tools/content/pieces.mjs`) and fits the Kenney towers;
`prepare-props.mjs --downloads` builds the Kenney kit props (see
CONTENT_PIPELINE.md and ASSET_SOURCES.md).

### 05 Gothic Estate, 06 Jungle Ruins and 08 Suburban Chaos

| Pack | Themes | Facades (box-built) | Own tiles | Own props | Demo map |
|---|---|---|---|---|---|
| 05 Gothic Estate (Victorian horror) | **Gothic Estate** (`core.gothic_estate`: old floorboards, Damask Wallpaper, walnut, dark panels, brass); Gothic Manor, Castle Keep | **Gothic stone** (buttresses, string course, hood moulds, battlements and pinnacles), **Victorian brick** (stone plinth, quoins, sills and lintels, bracketed cornice); also **Collegiate stone** (Gothic stone's dressing in grey lannonstone and dressed limestone: the set pieces' Collegiate Gothic for St. Jasper's) | 8 | 19 (category *Gothic Estate*) | Ravenscroft Hall |
| 06 Jungle Ruins (lost civilisation) | **Jungle Temple** (`core.jungle_temple`: mossy cobbles, mossy castle stone, layered rock), **Ancient Temple** (`core.ancient_temple`, from the refresh); Jungle Ruins, Forest Camp | **Temple stone** (stepped base, glyph frieze, stepped merlons), **Overgrown rock** (moss at foot and top, vines hanging down, never across openings) | 12 + 20 (refresh) | 17 + 26 (refresh; category *Jungle Ruins*) | Vinefall Sanctum (was Verdant Ziggurat; see *06 Jungle Ruins refresh* below) |
| 08 Suburban Chaos (everyday modern) | **Suburban** (`core.suburban`: oak boards, white plaster, painted clapboard, white trim); Walled Garden, Downtown | **Clapboard siding** (corner boards, brick plinth, shutters, sills and lintels, fascia), **Suburban brick** (the same trim on brick) | 8 | 20 (category *Suburban Chaos*) | Cedar Lane |

New materials: Damask Wallpaper (procedural stripes), Slate Shingles,
Mossy Cobbles, Layered Rock, Pool Tiles and Painted Clapboard (ambientCG
RoofingTiles002, PavingStones138, Rock051, Tiles132A, WoodSiding009). Tile
boxes can now be tilted like pitched blocks (`LocalBox.pitch` / `roll`,
turned with the tile), which is how the house, garage and mausoleum get
real gable roofs (`gable()` in `packTiles2.ts`).

**Gothic Estate tiles.** *Manor Library* (2 × 2, two storeys: walls of
bookcases, reading tables, stairs up the east wall to a railed gallery round
three sides), *Crypt* (a vaulted stone chamber north to south: coffin niches,
a tomb; put it a level down), *Mausoleum* (columned porch, slate gable, a
tomb chamber), *Cemetery Plot* (crossing gravel paths between kerbed graves),
*Hedge Maze* and *Formal Garden* (2.4 m hedges with gaps on every side; low
beds round a fountain), *Iron Railings* and *Railings Gateway* (bars you see
and shoot through on a stone plinth; a 3 m gateway between piers). Props:
tall bookcase, candle chandelier, floor candelabra, grandfather clock,
wingback chair, grand piano, portrait, suit of armour, four-poster bed,
writing desk, sarcophagus, weeping angel, tall headstone, wrought-iron
railing and gates, box hedge, hedge arch, topiary, gas lamp; the pack also
lists iron fences, a stone coffin and its lid, an arched dungeon doorway, a
clay pot, a lantern, a fireplace, an oak door, a chest of drawers, a fountain
and a dead tree already in the game.

**Jungle Ruins tiles.** *Stepped Temple* (3 × 3: terraces 2, 4 and 6 m up
round a stair of 24 steps to the shrine on top), *Temple Gateway*, *Ruined
Temple Wall*, *Cliff*, *Cliff Corner* (8 m of rock; their tops are a walk
two levels up), *Rock Stair* (one level up against a rock wall), *Cave
Passage* and *Cave Mouth*, *Waterfall Basin* (a rock face with a hidden
recess behind the falls, a ledge, a 4 m basin sunk 1.5 m with steps),
*River Channel* (a 4 m bed sunk 1 m, steps down either bank; add Water),
*Giant Tree* (plank flights climbing twice round the trunk to a lookout 7.5 m
up), *Overgrown Court*. Props: colossal head, serpent head, carved pillar,
altar stone, stele, vine curtain, liana, rope-bridge anchor, waterfall
(see-through sheets and foam), giant root, banana plant, giant fern,
monstera, bamboo, fire brazier, fallen blocks, golden idol.

**Suburban Chaos tiles.** *Family House* (2 × 1, two storeys under a slate
gable: living room, kitchen, stairs to a landing, two bedrooms), *Garage*
(a 3.6 × 2.8 m opening for the Garage Door, a back door), *Swimming Pool*
(1 × 2: a 3.6 × 12 m pool 1.8 m deep, steps at the shallow end, a diving
board; add Pool Water), *Playground* (climbing tower, slide, sandpit),
*Corner Store* (glass front, aisles, counter, glowing fridges), *Gas Station*
(2 × 2: canopy, pump islands, kiosk), *Suburban Street*, *Back Yard*. Props:
microwave, fridge freezer, gas barbecue, large propane tank, washing machine,
flat-screen TV, mailbox, wheelie bin, lawnmower, garden gnome, picket fence,
swing set, slide, trampoline, basketball hoop, petrol pump, family car, patio
set, sun lounger, hydrant. Appliances are breakable props: the microwave,
barbecue, propane tank, lawnmower, petrol pump and car explode (they are rule
targets for *Object destroyed* like any breakable prop); fridges, washers,
TVs, bins, gnomes and fences just break.

**Gameplay pieces** (built on the v20 kit: movers, logic lights and blocks, pitched blocks, ladders, traps):

| Piece | What it is |
|---|---|
| Secret Bookcase | A walnut block filling a doorway carrying a walk-through Tall Bookcase on a `trigger` mover: *Send mover* slides it 3.2 m aside, sending it again closes it (wire a button, a candle sconce, a zone) |
| Moving Bookshelf | The same bookcase on a `pingpong` mover running 4 m back and forth along a wall: cover that moves |
| Rotten Floorboards | A crumble block in old floorboards (3 × 3 m): gives way 0.5 s after you step on it, back after 15 s (lay it over a Pit for a drop into the cellar) |
| Candelabra, Chandelier | Light fixtures `candle` and `chandelier`: candles that flicker by themselves; set blinking (or logic *Blink light*) they gutter and flare at random instead of flashing, *Light off* snuffs them |
| Rope Bridge | Eight plank blocks over 12 m along the facing, pitched to sag 0.6 m in the middle (every step walkable), the middle two crumbling; anchor props at both ends |
| Crumbling Planks | A rotten plank (crumble block) to patch bridges and ledges with |
| Climbing Vines | A ladder (`LadderEntity.style: 'vines'`, 6 m) drawn as twisting vines thick with leaves; climbs like any ladder (bots too) |
| Falling Rocks | A crusher trap drawn as boulders lodged overhead (`TrapEntity.style: 'rockfall'`, no frame) that shudder, drop and are back once it rearms; *proximity* by default, or *logic* fired from a trigger zone |
| Garage Door | An up-and-over door: a 3.6 × 2.8 m panel on a `trigger` mover hinged at the top of the opening, swinging up level into the garage (`angles` [0, -90°]) when logic sends it |
| Breakable Fence | A white picket breakable block (4 m, 40 HP, back after 25 s) |
| Pitched Roof | Two slate pitched blocks (34°) meeting at a ridge over one cell |
| Pool Water | Water (tinted pool blue) sized for the Swimming Pool tile |

Room dressing gains four room types for these packs: *Victorian parlour*,
*Crypt*, *Conservatory* and *Temple shrine* (Gothic Estate and Suburban
themes guess like homes, Jungle Temple like the ruins).

**Demo maps.** *Ravenscroft Hall* (`maps/ravenscroft_hall.json`, script
`maps/ravenscroft_hall.json`): a manor on a stormy
night: the galleried library (its chandeliers gutter when you walk in), a
parlour whose candle sconce slides a bookcase aside into the secret study,
the study's rotten floor dropping you into the wine cellar and the crypt
(its candles flare as you come down), a picture gallery with a bookshelf
that will not stay put, formal gardens and a hedge maze behind iron
railings, a cemetery and mausoleum where the crypt stairs come out.
*Verdant Ziggurat* (`maps/verdant_ziggurat.json`): the stepped temple and
its golden idol, a court and gateway, caves where the roof comes down behind
you (a zone fires the falling rocks) and more rocks hang further in, a ridge
with vines up to a sniper walk over the waterfall and its hidden recess,
rotten planks over the pool, a river with a sagging rope bridge between two
stone lookouts, and a giant tree. *Cedar Lane* (`maps/cedar_lane.json`): a
street of clapboard houses and garages (up-and-over doors on buttons and
drive keypads), a corner store and gas station, back yards with barbecues,
a pool, a playground and a carport under a pitched roof, picket fences that
splinter and appliances, pumps and cars that go off; a trampoline throws you
onto the store roof.

Content: `tools/content/build-style-props.mjs` models the 56 props in code
(licence Owned); the facades are boxes drawn with the level.

### 03 Imperial Arena (Roman) and 09 Sands of Egypt

*Sands of Egypt is no longer a pack of its own: 09 Desert City replaced it (see "09 Desert City" below).
Its 11 tiles, 15 props, theme (`core.egypt`), facade (`egyptian`) and materials are all still defined, so
maps that use them (Pharaoh's Reach, Sunken Kingdom, After Hours) load unchanged, and they are listed at the
end of the Desert City pack (and under All pieces, and the props' "Sands of Egypt" heading).*

| Pack | Theme | Facade | Own tiles (`map/packTilesAncient.ts`) | Own props | Demo map |
|---|---|---|---|---|---|
| 03 Imperial Arena | `core.imperial`: sand floor, Dressed Limestone walls, travertine, Roman Rubblework, White Marble trim (ambientCG Tiles139, Marble012, Bricks075A); also Marble Temple and Desert Town | **Roman limestone** (plinth, marble pilasters, cornice) | 15 | 17 (category *Imperial Arena*) plus an arcade, a broken column, ruined steps and a hand cart already in the game | Sandfall Colosseum |
| 09 Sands of Egypt | `core.egypt`: sand, Sandstone Blocks walls, Rough Sandstone, lapis ceilings, Gold Leaf trim (ambientCG Tiles142, Bricks083); also Desert Tomb | **Egyptian temple** (a painted hieroglyph band under a gilded cavetto cornice) | 11 | 15 (category *Sands of Egypt*) | Pharaoh's Reach |

Procedural materials of our own (`client/materials/patterns.ts`, painted at
256 px): **Carved Hieroglyphs** and **Painted Hieroglyphs** (columns of signs
between register lines, every sign a little shape of ours picked by hash: sun
disc, eye, ankh, bird, water, reed, loaf, seated figure, cartouche, viper; no
real text copied), **Roman Mosaic** (tesserae, a meander border and a
lozenge), **Gold Leaf** and **Lapis Paint**.

**Imperial Arena tiles.** *Arena Seating* (two storeys: a 2 m marble podium
wall over the sand, too high to jump up, a walkway on it with a 0.75 m
parapet, eight rows of 0.25 m seats, the top walkway 4 m up level with the
floor above), *Arena Seating Corner* (the rows mitred round an outer corner),
*Gladiator Gate* (seating cut by a 3.2 m passage onto the sand, roofed at the
top walkway; hang a Portcullis in its arena end), *Emperor's Box* (a raised
marble box under a canopy on four columns, steps up to the top walkway),
*Arena Hatch* (sand with a 3.2 m hole over the hypogeum), *Outer Arcade* and
*Arcade Stair* (two storeys of arches, a covered walk and an upper walkway
meeting the seating's top walkway; stairs up in the stair bay), *Colonnade*
(a portico of marble columns with a back wall), *Triumphal Arch*, *Aqueduct*
(two tiers of arches, a water channel 9.6 m up), *Forum* (2 × 2: paving, a
mosaic, a rostrum with steps, four statue plinths), *Temple* (1 × 2: steps up
a 2 m podium, a portico, the cella), and under the sand *Hypogeum Tunnel*,
*Hypogeum Pens* (barred beast pens round a crossing) and *Hypogeum Lift Shaft*
(a room under an Arena Hatch for a Lift Cage). Props: Ionic column, bronze
brazier, emperor statue, amphorae (breakable), gladius rack, training post,
eagle standard, legion banner, racing chariot, beast cage, stake barricade
(breakable), marble altar, bench and bust, forum fountain, velarium awning,
imperial throne.

**Sands of Egypt tiles.** *Temple Pylon* (3 × 1: two towers either side of a
3.2 m gate, painted reliefs and glyph bands on the front, stairs at the back
of each tower to a terrace 4 m up behind the battlements), *Hypostyle Hall*
(four painted papyrus columns under an 8 m stone roof with a starry lapis
ceiling: join them into a hall), *Sanctuary* (painted walls, a naos on a
stepped dais), *Step Pyramid* (4 × 4: five 2 m tiers, a stair cut into the
north face up to the 10 m platform and its gilded capstone), *Tomb Entrance*
(placed on the level below the ground: a mastaba over stairs down),
*Tomb Corridor* (a 3.2 m passage through the rock, painted walls, a starry
ceiling: lay traps along it), *Burial Chamber* (a dais at the back for the
sarcophagus, painted pilasters and walls), *Nile Quay* (an embankment with
steps down to the river bed 2.5 m below), *River Bed* (flood a row of them
with a Water body), *Sphinx Avenue* (a paved way between two plinths) and
*Mud-Brick House* (a village house, stairs up to its roof terrace). Props:
obelisk, sphinx, seated pharaoh (colossus), Anubis shrine, sarcophagus,
canopic jars (breakable), papyrus column, felucca, reed boat, date palm,
papyrus reeds, fire stand, gilded chest, stele, Bastet statue.

**Gameplay pieces** (Entities → Scenario):

| Piece | What it is |
|---|---|
| Portcullis | A door look (`style: 'portcullis'`): an iron grille between two stone piers that winds up into the lintel. Opens with E or logic (or by itself with *Auto*); blocks like any door. |
| Portcullis Gate | A grille block (Floor Grate in dark iron) on a trigger mover rising 3.4 m: a rule raises and lowers it (*Send mover*, *Move mover to point*), for gates wider than a doorway. |
| Lift Cage | A mover carrying a timber floor, iron bars on three sides and a sand hatch for a roof, riding one storey up and back: put it on the floor of a Hypogeum Lift Shaft under an Arena Hatch, and while it is down its roof closes the hole flush with the sand. Bots ride it (it is a lift). For a cage that comes up only on cue, use a trigger mover under a logic **Trapdoor** in the hatch: drop the trapdoor, send the mover, bring both back (Sandfall Colosseum's beast lift). |
| Brazier | A warm flickering light preset; put a Bronze Brazier or Fire Stand prop under it. |
| Portal Pair | See *Portals* below. |
| Spike floors, fire jets, crushers, crumbling floors, trapdoors, sliding stone doors | The existing traps, blocks and movers, suggested by the pickers with notes for each pack (spike pits in the sand and the tomb corridors, the pharaoh's curse). |

**Demo maps.** *Sandfall Colosseum* (`maps/sandfall_colosseum.json`; rebuilt 2026-11-08 from the owner's Flavius Rule
board, docs/map-briefs/sandfall_colosseum/): 52 m of sand (the 13 × 13 board at 4 m a square) with the board's twelve
pillars, five medallions and four corner hatches down to the hypogeum, a beast pit of spike traps and fire jets in the
middle; seven-storey stands of the Arena stands set pieces on all four sides, the emperor's box at the centre of the
north side, gates 1-4 at the corners, a stair tower in each corner court; the hypogeum (Hypogeum set pieces) round
under the podium with cages, the gladiators' cells and stairs out to the courts and the village; sixteen insulae and a
main square (triumphal arch, forum, temple, colonnades); the "Hills and a volcano" backdrop.
*Pharaoh's Reach* (`maps/pharaohs_reach.json`): from the Nile quay a sphinx
avenue leads between obelisks and seated colossi to the pylon (terrace up its
back stairs), a hypostyle hall and the sanctuary; a step pyramid with a
sniper's perch; a mastaba over the stairs down to a painted tomb of spike
pits, a fire jet and a crushing ceiling, its burial chamber linked to the top
of the pyramid by a portal that the pharaoh's curse (a zone at the
sarcophagus: fire jets, a red light, the portal sealed for 10 s) shuts; a
ferry carrying a felucca across the river to the village, and a reed boat
drifting up and down.

Content: `tools/content/prepare-ancient.mjs` models the 32 props in code
(`tools/content/pieces.mjs`, licence Owned, `assets-src/tiletrigger-ancient/`);
the five new texture sets come from ambientCG (CC0) through
`prepare-textures.mjs --only`.

### 10 Medieval Village (medieval town)

From the owner's concept sheet "Tileset 01 – Medieval Village / Town". Theme `core.medieval` (cobblestone
floor, half-timbered walls, oak solids, floorboard undersides, oak trim; also Castle Keep and Walled Garden);
facades **Half-timbered** (a stone ground storey under the timbering, jetty beams, shutters, an oak eaves
board) and **Village whitewash** (whitewash with oak corner posts, shutters and sills). Demo map: Market Town.

**Tiles** (`map/packTilesMedieval.ts`, 16). Houses are 2 × 1 cells, two storeys, with walkable red tile
roofs (35°; the eaves on the north and south cell edges with their top surface at 8.25 m, so a row of houses
makes one roofline and an Outside Stair's deck steps straight onto it):
*Timber House* (stone below, half-timbering above; doors on every side, a stair along the north wall,
upper doors east and west at 4 m, centred, for walkways and the next house in the row), *Shop House* (a wide
shop front and counter under a red awning), *Plaster House* (whitewash, the upper storey set back behind a
railed balcony over the street). *Outside Stair* (timber switchback round an open well: a landing at 4 m
along the south side, a deck at 8.25 m along the south edge: put it north of a house to reach the roof),
*Timber Walkway* (a railed deck 4 m up on posts; turn it east–west between two houses' upper doors),
*Market Square* (2 × 2, diagonal market tiles, a stepped plinth for a fountain or market cross, bollards),
*Market Hall* (1 × 2: an open arcade of oak posts, a stair to a timber-framed hall 4 m up),
*Town Wall* (a curtain wall on the south edge, a 3.4 m wall-walk behind merlons 4 m up), *Wall Stair*
(2 × 1: steps up the town face and a landing the length of the second cell), *Town Gate* (3 × 1: a gate
tower over a 4 m arched passage, the wall either side, a guard room opening onto both walks, a battlemented
roof through a hatch: hang a Ladder in it), *Bell Tower* (a door south, a switchback stair to a belfry
gallery 10 m up behind arched openings, a tiled spire), *Watchtower* (oak posts, a switchback stair to a
lookout 7 m up, a tiled roof), *Stream* (a bed 2 m down running east–west, a quay on the south bank, a grass
slope and ledge up the north bank; fill it with Water), *Stone Bridge* (humped, 1 m up at its crown, the
stream passing under its arch), *Cobbled Road*, *Blacksmith Forge* (an open smithy, a glowing hearth and
chimney, quench trough).

Every stair is built for the bots' navmesh as well as for players: treads 0.42 m or longer, 2 m or wider,
at least ~2 m of floor before the foot and after the head, turns on full-width landings (a 2 × 2 corner step
gets marked as a ledge), floor holes grown 0.3 m past the steps (a floor's edge bleeds a voxel). The tests
walk bots up every piece in all four rotations (`test/stylePacksMedieval.test.ts`) except the Bell Tower's
belfry: its stacked switchback inside walls drops out of the navmesh, so bots stay below (players climb it).

**Props** (20, category *Medieval Village*, `tools/content/prepare-medieval.mjs`, built in code, licence
Owned): Stone Well, Market Awning, Market Pavilion, Hanging Shop Sign, Hay Cart, Blacksmith Forge,
Workbench, Flower Planter, Tarpaulined Crates, Tarp Tent, Chimney Stack, Wattle Fence, Spiked Fence, Church
Bell, Market Cross, The Stocks, Oak Post, Grain Sacks, Bay Window, Shuttered Window. The Forge, Hay Cart,
Well and Tarp Tent are simple stand-ins under stable ids (`mv_forge`, `mv_hay_cart`, `mv_well`,
`mv_tarp_tent`): community downloads can replace them later through `content/props/<pack>.json` without touching
a map. The pack also lists market stalls, fountains, a hand cart, straw, a timber stack, a bucket, an anvil,
barrels, crates, two banners, a hanging lantern, fences, a drystone wall and a bench already in the game.

**Materials** (procedural, `client/materials/patterns.ts`; ambientCG was not reachable from the build
container, so no new scans): Cobblestones (rounded stones in mortar), Granite Setts (running bond), Market
Tiles (diagonal terracotta and cream), Red Roof Tiles (pantiles), Timber and Plaster (half-timbering, one
storey a repeat, so beams line up at 0, 4, 8 m), Wattle, Packed Dirt, Whitewash, Oak Beam.

**Gameplay pieces**: *Oak Door* (door style `oak`: an iron-bound plank door on one side's hinges, opens as
you come close) and *Wattle Hurdle* (a breakable woven fence, back after 25 s), with the portcullis,
portcullis gate, drawbridge, breakable and crumbling planks, boards, ladders, braziers, lanterns, candles,
water and trigger zones.

### 11 Coastal Harbor (working fishing harbour)

From the owner's concept sheet "Tileset 03 – Coastal Harbor". Theme `core.coastal` (harbour setts floor, quay
granite walls, decking solids and undersides, harbour-blue trim; also Harbour and Downtown); facades **Harbour
render** (granite plinth, blue window frames and sills, a slate drip course) and **Tarred timber** (tarred lap
boards with white frames). Demo map: Saltmarsh Harbor.

**Levels.** Quay and decks at 0; the water's surface at −1.5 m (`HARBOR_SEA`: too high to climb out of without
steps, the slipway, the beach or a Ladder); the harbour bed at −4 m (`HARBOR_BED`). Water tiles carry the bed
as an extra floor; fill them with **Harbour Water** (gameplay piece `water:harbour`: put it on the bed and its
surface lands at −1.5 m).

**Tiles** (`map/packTilesHarbor.ts`, 20; the box helpers are shared with `packTilesMedieval.ts`):
*Timber Pier* (5 m deck on piles, 1.25 m of air over the water: swim under it), *Pier Head* (full-cell deck,
north rail with a gap; join Breakwaters east and west), *Boardwalk* and *Boardwalk Corner* (2.4 m, a rope rail
that only looks like it holds you), *Quay Wall* (ground on the south half, a 4 m sheer face, bollards, coping,
two fenders framing a bay for a Ladder), *Quay Corner* / *Quay Inside Corner*, *Sea Wall Steps* (2 × 1: steps cut
along the face down to the bed), *Slipway* and *Shingle Beach* (27° down to the bed; you walk on 32 low steps
under the drawn slope, which keeps them on the navmesh in every rotation), *Harbour Basin* (open water),
*Breakwater* (a concrete walk level with the quay, a wave wall on its west side, rocks to climb out on),
*Harbour Warehouse*, *Net Shed* and *Harbourmaster's Office* (2 × 1, two storeys, a straight stair along the
north wall, upper doors east and west at 4 m; roofs with eaves at 8.25 m like the Medieval houses, so an Outside
Stair north of one reaches its roof; the warehouse has a loading door and a loft door with a hoist, the net shed
an open ground storey in two bays, the office a balcony over the quay), *Fish Market* (2 × 1, open hall,
counters as cover), *Lighthouse* (a skeleton tower of four banded legs, a switchback stair inside to a gallery
10.5 m up, the lantern house; a granite plinth to the bed so it also stands in water), *Harbour Crane* (portal
legs, a platform 6 m up with a hatch for a Ladder, cab and raised jib), *Harbour Arch*, *Quayside* (setts and
crane rails).

**Props** (`tools/content/prepare-harbor.mjs`, licence Owned, category and palette group Coastal Harbor):
bollard, capstan, lobster pots, mooring and channel-marker buoys, net rack, fish stall, fish boxes, fishing
boat (a stand-in under a stable id), anchor, rope coils, harbour lamp post, life ring, heap of nets, herring
gull, tide board, mooring dolphin, tyre fenders. The pack also lists the wooden dory, felucca, gantry crane, cargo
containers and crates, barrels, a timber stack, a lantern, a bench, rocks and a cliff face already in the game.

**Gameplay.** Harbour Water, Ladders (out of the water up a quay, up the crane), drawbridge/lift/slider movers,
doors, breakable and rotten planks; boats are vehicles placed with *Rides on water* (hover bike, speeder).

**Navmesh notes.** A switchback stair inside four walls falls off Recast's navmesh (its watershed regions lose
the stacked laps); open sides keep it (the lighthouse is a skeleton tower for that reason, like the Medieval
watchtower). The 2 × 1 buildings use the Medieval houses' straight stair.
### 09 Desert City (Middle Eastern city; replaces 09 Sands of Egypt)

From the owner's concept sheet "Tileset 02 – Desert City" (Middle Eastern / arid / stone + plaster). Pack id
`desert` (tiles `desert.*`), number 09 in Sands of Egypt's place (the sheet calls it 02; 02 stays Frontier
Dust). Theme `core.desert_city` (worn paving floor, sandstone ashlar walls, weathered plaster solids, cedar
undersides, sandstone tile trim; also Sands of Egypt, Desert Town and Desert Tomb); facades **Desert ashlar**
(a sandstone plinth, a zellige band under the cornice, lattice screens and cedar lintels at the windows, a
stepped parapet) and **Desert plaster** (stone quoins, cedar beam ends under the parapet). Demo map: Qasr Medina.

**Tiles** (`map/packTilesDesert.ts`, 18). Every roof is flat and walkable at 8 m behind a 1 m parapet with
2.4 m gaps on the cell centres of every side, so a row of houses is one rooftop and bridges, galleries and
outside stairs join it there. Houses are 2 × 1 cells, two storeys: *Plaster House* (sun-faded plaster, cedar
beam ends, lattice windows), *Ashlar House* (sandstone, a zellige band, an arched door), *Shop House* (the
ground storey 2 m back behind a porch with a serving counter and a red canopy). Inside each: a stair along the
north wall to the upper floor (doors east and west at 4 m, centred, for galleries and the next house) and a
second along the south wall up to the roof, a rug and cushions, a shaded rooftop corner. *Outside Stair*
(stone switchback round an open well: a landing at 4 m along the south side, a deck at 8 m on the south
edge: put it north of a house and step through the roof's parapet gap), *Rope Bridge* (2.2 m wide at 8 m,
east–west, between two roofs' gaps), *Cedar Gallery* (a covered walk with lattice sides at 4 m between upper
doors), *Courtyard* (2 × 2: round arcades on columns round a zellige court and fountain, gateways on every
cell centre, a terrace on the arcades' roofs at 4 m reached by a stair in the court), *Covered Bazaar* (1 × 2:
a lane between shop alcoves with counters, cloths under the roof, a terrace on top round two little domes),
*Market Street* (stalls under red canopies both sides of a 4.8 m lane), *Domed Hall* (an arch on every side, a
fountain, a blue dome on an octagonal drum up to ~11 m), *Watch Tower* (switchback stair inside to a lookout
at 8 m behind merlons, a blue cap on posts), *Minaret* (a 22 m landmark; not climbed), *City Wall*, *Wall
Stair* (2 × 1), *City Gate* (3 × 1: a 4 m arched passage, two domed corner towers, stairs up both wall cells,
the walk crossing over the gate), *Arcaded Terrace* (a terrace at 4 m on piers and columns, gaps on every
side), *Well Court*, *Paved Street*.

Every stair keeps the Medieval pack's navmesh rules (treads 0.45 m, flights 2.2 m wide, ~2 m of floor at
both ends, full-width landings, roof holes off the steps). The tests walk bots onto every floor, roof,
bridge, gallery, terrace, lookout and wall-walk in all four rotations (`test/stylePacksDesert.test.ts`) and
keep every box inside its tile's cells. Not climbed: the Minaret and the Domed Hall's roof (landmarks).

**Props** (20, category *Desert City*, `tools/content/prepare-desert.mjs`, built in code, licence Owned):
Market Stall, Market Canopy, Desert Banner, Hanging Lantern, Palm Planter, Water Well, Tall Vase and Water
Jars (both break), Market Rug, Timber Crane, Cloth Line, Scaffold, Awning Window, Lattice Window, Shuttered
Window, Spice Baskets, Floor Cushions, Rug Rack, Sandstone Column, Ornate Arch (collides as a frame: walk
through it). The Market Stall, Water Well and Timber Crane are simple in-house versions under stable ids
(`dc_market_stall`, `dc_well`, `dc_crane`): a hero model can take the same id later in `content/props/<pack>.json`
without touching a map. The pack also lists crates, barrels, sandbags, a lantern, a hand cart, a ladder, a
trough, market stalls and fountains already in the game, then every Sands of Egypt prop.

**Materials** (procedural, `client/materials/patterns.ts`; ambientCG is not reachable from the build
container): Sandstone Ashlar (coursed blocks, tooled faces), Weathered Plaster (flaked to the stone in
patches), Blue Dome Tiles (glazed fish scales), Zellige Mosaic (eight-point stars and crosses), Worn Paving
(uneven flagstones), Sandstone Tiles, Market Rug, Mashrabiya Lattice, Red Canopy, Cedar Beam.

**Gameplay pieces**: *Lattice Screen* (`block:lattice`: a breakable cedar mashrabiya, 2.2 × 2.4 m, back after
30 s), with the oak door, portcullis and portcullis gate, ladders, planks, boards, crates, barrels, wall
lanterns, and the Sands of Egypt traps, portals and water.

### Portals (`sim/portals.ts`)

A **portal** entity (`kind: 'portal'`) is one of a linked pair: `position`
(the centre of its bottom edge), `yaw` (it faces the way you go in by),
`size` [width, height] (2.4 × 3.2 m by default), `pair` (the two portals
sharing it lead into each other), `startEnabled`, `color`. Walk, fall, fly or
shoot into a portal's front, inside its opening, and you come out of the
other portal's front, moving the same way relative to it: positions, push
velocities and the view all turn by the difference in the two facings (plus a
half turn), so speed is kept and you face out. Portals are one-sided (their
backs do nothing) and can stand against a wall or in the open. Players are
carried on the server and in client prediction alike (the view turns only in
live prediction, never on a replay); bots, NPCs and projectiles (rockets,
grenades, discs, spears) go through too.

- **MapMaker:** palette *Portal Pair* places two linked portals (the second
  8 m along the first's facing, turned to face back) with a fresh pair ID and
  a pair of colours; the inspector sets facing, width, height, pair, colour
  and *Starts on*, and says where it leads. Drawn as a stone frame round a
  swirling disc of light in its colour (a stylised effect, no view through).
- **Logic:** portals are toggleable (*Enable* / *Disable*, the *Is enabled*
  condition); a pair works only while both are on, and the swirl drains away
  while it is off. Replicated in the scenario snapshot.
- **Bots:** every pair is a navmesh link each way (like lifts and pads), so
  bots path through portals and walk into the surface; a pair that logic has
  switched off shuts its link.
- **Validator:** a portal without its other end (warning), a pair of more
  than two (error), two ends on top of each other, a portal that starts off
  with no rule to enable it, and ground in front of either end that nobody
  can stand on (navigation).


### 12 Snow Outpost (arctic military outpost)

From the owner's concept sheet "Tileset 05 – Snow Outpost". Theme `core.snow_outpost` (packed snow floors,
red prefab walls, snowy concrete), backdrop: snowy sky, snowy peaks, snow, light mist. Demo map
`maps/whiteout_station.json` (rebuilt in MapMaker from MAP 03 Frostbite Station, 2026-11: terrain, the pack's hangar,
comms tower, radar dome, fuel depots, drifts and frozen cliffs with the Reactor Room, Server Vault, Power Core Hall
and Loading Dock set pieces; docs/map-briefs/whiteout_station/). Tiles in `map/packTilesSnow.ts` (box helpers shared with packTilesMedieval.ts):

| Tile | Cells | What it is |
|---|---|---|
| `snow.hut` Prefab Hut | 1 × 1 | red panel hut, doors S and N; flat snow roof 3.5 m up by an outside steel stair from the north edge up the east strip |
| `snow.barracks` Barracks | 2 × 1 | bunk rows, doors on every side, 25° snow roof (walkable); stair from the NW to a deck at the eaves (3.5 m) along the north |
| `snow.comms_hut` Comms Tower | 1 × 1 (7 levels) | white Prefab Hut under a 24 m lattice mast with a red beacon |
| `snow.hangar` Vehicle Hangar | 2 × 2 | 7 m corrugated shed, 6 × 4.6 m doorway S (hang a Roll-up Door), doors W/E/N, grating mezzanine 4 m up along N |
| `snow.bunker` Snow Bunker | 1 × 1 | concrete room, firing slits S and W, door N; snow drift up the east side onto the roof (3.2 m), sandbags |
| `snow.watchtower` Steel Watchtower | 1 × 1 | switchback grating stair to a lookout 7 m up, snow roof, floodlight |
| `snow.radar_dome` Radar Dome | 1 × 1 | eight-sided drum (door S, consoles) under a 7.5 m radome |
| `snow.fuel_depot` Fuel Depot | 1 × 1 | two tanks on cradles, pipe, valve rack, bund wall |
| `snow.catwalk` / `snow.metal_stair` | 1 × 1 | grating catwalk 4 m up N–S; a stair from the ground (S) up to it (N edge) |
| `snow.ice_wall` Ice Wall | 1 × 1 | jagged ice 4–6 m high along the S edge (turn it to line a map edge) |
| `snow.ice_cliff` / `snow.drift_ramp` | 1 × 1 | frozen rock with a snow top 4 m high; a 27° snow drift from the ground (S) to 4 m (N) |
| `snow.frozen_lake` / `snow.ice_ridge` / `snow.ice_hole` | 1 × 1 | lake ice; with a pressure ridge (cover); broken open 3.6 m over water 2 m down, steps out on the N side |
| `snow.road` Snow Road | 1 × 1 | ploughed road N–S with tyre tracks and snow banks |

Navmesh note (on top of Medieval's): a landing must start exactly where a sloped slab's top surface ends; a
landing lapping over the slope leaves a sliver the navmesh can't stand on and bots stop a metre short
(`zTop` in `bunker()` / `rampUp()`). `test/stylePacksSnow.test.ts` walks bots onto every roof, deck, lookout,
mezzanine, catwalk and cliff top in all four rotations.

**Props** (16, category *Snow Outpost*, `tools/content/prepare-snow.mjs`, built in code, licence Owned):
Satellite Dish, Antenna Mast, Diesel Heater, Diesel Generator, Snowmobile, Crates under a Tarp, Arctic Lamp
Post, Flagpole, Chain-link Fence, Snow Fence, Insulated Pipe Run, Oil Drums, Radio Console, Ski Rack, Supply
Sled, Snow Pile. Snowmobile, Satellite Dish and Generator are stand-ins under stable ids (`so_snowmobile`,
`so_satellite_dish`, `so_generator`) for Meshy or community hero versions later. The pack also lists
sandbags, barriers, containers, crates, barrels, a propane tank, a bunk bed and a wooden fence already in the
game; the drivable snowmobile is the `snow_sled` mount.

**Materials** (procedural, `client/materials/patterns.ts`): Packed Snow and Snow Drift (wind ripples,
glints), Lake Ice and Glacier Ice (cracks, bubbles), Red and White Prefab Panels (seams, ribs, rivets; one
storey a repeat), Snowy Concrete, Frozen Rock (strata rimed with frost), Steel Grating, Red Beacon (glows).

**Facades**: *Prefab panels* (`prefab`: white corner posts, steel plinth, snow on the hoods and the top) and
*Snowy concrete* (`snow_bunker`: a snow berm, snow-capped hoods and top).

**Gameplay pieces**: *Roll-up Door* (`mover:rollup_door`: a 6 × 4.6 m shutter a rule rolls up 4.4 m and
down), *Ice Block* (breakable cover, back after 30 s), *Thin Ice* (4 × 4 m, gives way 0.7 s after you step
on it, back after 12 s), with blast doors, ladders, alarm lights, water, mines and the generator.
Not in the game yet: falling snow (the `snowy` sky has no precipitation) and slippery ice.

### 13 Industrial Factory (working factory)

Owner, 2026-11-12: a new pack with its own theme (not a refresh of 01 Military Compound), built from our own
pieces: factory floor, pipes, catwalks, conveyors, crates. Theme `core.industrial` (dark concrete floors, grey
sheet walls, rusted plate solids, steel undersides, safety-yellow steel trim; existing materials only; `core.factory`
is unchanged), backdrop: overcast sky, city skyline, gravel; the scenery belt is containers, long factory crates,
concrete barriers, drums and valves (kit families). Demo map `maps/ironworks.json`: still to be made in MapMaker.
Tiles in `map/packTilesIndustrial.ts` (box helpers from packTilesMedieval.ts; `tank` and `disc` from packTilesSnow.ts):

| Tile | Cells | Ports | What it is |
|---|---|---|---|
| `industrial.factory_hall` Factory Hall | 2 × 2 (3 levels) | perimeter at level 0; N at level 1 (both cells) | sheet walls 7.5 m high on a steel frame, an open window band 5 m up, a 6 × 4.6 m doorway S (hang a Roll-up Door), doors on every side, a grating mezzanine 4 m up along N (stair up the east side) with a doorway at each north cell onto a catwalk outside |
| `industrial.pipe_rack` Pipe Rack | 1 × 1 (2 levels) | all sides | three eight-sided pipes E–W on two steel bents 3 m up; walk and drive under, lay them in a row |
| `industrial.catwalk_cross` Catwalk Crossing | 1 × 1 (2 levels) | all sides at level 0 and at level 1 | grating decks 4 m up to all four edges, railed, on four legs (meets `snow.catwalk`, `snow.metal_stair`) |
| `industrial.conveyor_line` Conveyor Line | 1 × 1 | all sides | a belt 1.05 m high and 6.4 m long N–S on a steel bed, a 1.5 m guard rail along its east side: cover (it does not move; a Sliding platform can ride along it) |
| `industrial.loading_bay` Loading Bay | 2 × 1 (2 levels) | perimeter at level 0 | a concrete dock 1.25 m high south of a sheet wall, a ramp up its west end, a canopy on posts; a 6 × 4.6 m doorway in the wall at dock height (Roll-up Door) with steps down behind it to the north; the west 1.5 m stays clear at ground level |
| `industrial.silo` Silo | 1 × 1 (3 levels) | all sides at level 0; S at levels 1 and 2 | an eight-sided tank 2.8 m across, an open grating stair 2.4 m wide round it (landings N at 2 m and 6 m, S at 4 m and 8 m, the south ones to the edge for a catwalk) to a railed deck 8 m up |
| `industrial.control_room` Control Room | 1 × 1 (2 levels) | all sides at level 0; N at level 1 | a panel cabin on legs 4 m up, an open window band on three sides, a door N onto a railed balcony at the north edge (a gap in the rail for a catwalk), an open stair up the east side from the south; walk under it |

Window bands are open (no glass: you shoot through them); rails are the solid 1 m rail the other packs use; the
silo's corner posts and the hall's frame are drawn only. Navmesh notes (on top of Snow's): the bots' navmesh keeps
0.8 m off every wall and edge, so a stair or deck needs 2.4 m of width (a 2.2 m stair round the silo lost its
strip in two of four rotations, a 1.5 m one had none); steps need a run of 0.42 m or more (at 0.38 m the mesh
drops them as a ledge); a switchback whose steps run to the cell's very edge drops off the mesh (the silo's stops
0.1 m short, with sills at the south landings); and a doorway beside a 1 m stair landing connects nothing (the
control room's door faces its balcony instead). `test/stylePacksIndustrial.test.ts` walks bots onto the
mezzanine, the crossing, the dock, both silo landings and its deck, the cabin, and off the hall, silo and
control room onto a catwalk, in all four rotations, and checks each tile draws no two faces in one plane.

**Props**: none of its own. It lists our kit families (conveyor belt, factory, wooden and framed crates, steel
drums, shipping container, concrete barrier, warning sign, console panel, pipe valve, iron fence, shelves) and
pieces already in the game (machines, hoppers, piston, cog, pipes, an IBC and a propane tank, the gantry crane, the
generator, cones, a street lamp, a dumpster). So the earlier packs' "25–40 props of its own category" rule does not
apply to it: the test asks for seven tiles of its own and 25 or more pieces in all.

**Materials**: no new ones (Steel Grating, tread plate, rusted plate, hazard stripes, grey and rusty corrugated
sheet, concrete, steel). **Facades**: *Corrugated sheet*, *Bunker concrete*, *City brick*. **Set pieces**: role pack
`industrial` (sheet walls, yellow steel trim, dark concrete, crate wood, rusted plate; blast doors, reinforced
glass) on the Loading Dock, Power Core Hall, Reactor Room, Server Vault, Catwalk Bridges, Skybridges and Stair
Towers. **Gameplay pieces**: the Roll-up Door, goods lift, sliding platform, blast door, ladder, alarm light,
barrier, fence, crates and barrels, gas, the generator, crusher, flames and shock traps.

### 14 Urban & Civilian (present-day town)

Tileset 11, from the owner's universal tileset guide (`docs/map-briefs/urban/`; owner, 2026-11-13: "the guide is
applied to what we have"). **A list, not a kit**: it has no tiles of its own and copies nothing. It names pieces
the game already has (the eight Suburban tiles, the
seven Industrial tiles, the core house, shop, gas station, street, intersection, warehouse and plaza, rooms, stairs,
the ramp and the platforms; street lights, signs, benches, bins, dumpsters, barriers, cones, fences, the hydrant,
vending machines, rooftop units, parked cars, metro and gas station props, shop fittings), and those
packs keep their lists: a piece in two packs is one piece. Themes: City Block, Suburban Chaos, Factory. Facades:
*City brick*, *Storefront*, *Plaster*, *Clapboard*, *Suburban brick*, *Glass* and *Corrugated sheet*.
**It has no demo map yet** (owner, 2026-11-13), so `StylePack.demo` is optional and the picker's note leaves the demo
out for a pack with none. **Set pieces**: role pack `urban` (old brick, pale concrete trim, terrazzo, grey pavers,
dark concrete roofs, the brick facade, a wooden door, breakable glass) on the Crossroads Plaza, Loading Dock,
Skybridges, Stair Towers, Atrium Tower, Catwalk Bridges, Twin-Stair Overlook, Ramp Junction, Server Vault and Sunken
Arena. The role pack is the default for **no theme**: City Block, Factory and Research Lab maps place set pieces
with no pack named, and those keep the look their theme paints; a piece takes the urban look when it is placed with
the pack picked. `test/stylePacksUrban.test.ts`.

**Made for the pack (plan step B: same shapes, new looks).** Four materials, each a pattern of our own in
`client/materials/patterns.ts` (no downloaded artwork, no texture file): *Parking Bays* (`core.parking_bays`: asphalt
with white lines, one repeat 5 m: two bays 2.5 m wide, one 5 m deep), *Tactile Paving* (`core.tactile_paving`: 0.4 m
slabs of 6 x 6 studs; tint it), *Graffiti on Brick* (`core.graffiti_brick`: one storey a repeat, spray paint across
its middle; abstract shapes only, no letters, words, logos or real marks) and *Damaged Plaster*
(`core.damaged_plaster`: plaster fallen away in patches to brick). None sets a surface type (that is a separate
decision). Two kit looks: **Painted Door** (`kit.door.painted`, `kit.door.painted_open`: the Oak Door's frame, size and
collision; red, blue, white half-glazed and a glazed shop door) and **Shop Awning** (`kit.shop.awning`: 3.2 m wide,
1.3 m out, 1 m high; red, green, blue, yellow and faded stripes; no collision, raise it over a shop window).
`client/test/patternsUrban.test.ts`.

**Made for the pack (plan step C: small new shapes).** Two wall styles, *Shopfront* and *Arched window* (above, "Walls
and openings"; map format v38; `test/urbanWallStyles.test.ts`). A shopfront with **Glass: none** is an open shop front:
its 0.45 m riser is more than a walking step (0.3 m), so players jump it and bots do not path through; with glass it
is closed to players, and to shots as the glass kind says. Kit families, each with looks and one collision:

| Family | Size (m) | Looks | Collision |
|---|---|---|---|
| `kit.barrier.bollard` Street Bollard | 0.24 x 0.95 x 0.24 | yellow, steel, concrete, striped | its box |
| `kit.street.bike_rack` Bike Rack | 2 x 0.85 x 0.7 | steel, black, green, red | its three hoops only (5 cm tube): shots and sight pass |
| `kit.street.mailbox` Street Mailbox | 0.56 x 1.22 x 0.5 | blue, red, green, yellow | its box (crouch cover) |
| `kit.street.newsbox` Newspaper Box | 0.5 x 1.2 x 0.46 | red, blue, yellow, green, white | its box (crouch cover) |
| `kit.street.bus_stop` Bus Stop Sign | 0.66 x 2.7 x 0.16 | blue, yellow, green, red | its pole and its flag only: walked under, shots pass beside the pole |
| `kit.spool.cable` Cable Spool | 0.9 x 1.4 x 1.4 | wood, weathered, empty, orange | its box |
| `kit.fence.chainlink` Chain-link Fence | 3 x 2.4 x 0.08 | galvanised, green, rusty | posts, rails, an upright bar every 0.25 m |
| `kit.fence.chainlink_gate` Chain-link Gate (shut, a still prop) | 3 x 2.4 x 0.08 | galvanised, green, rusty | posts, leaf frames, bars |
| `kit.fence.site_panel` Site Fence Panel | 3.4 x 2 x 0.6 | galvanised, green, rusty | two block feet, frame, bars |
| `kit.fence.tennis_court` Tennis Court Fence and Net (a whole court, one piece) | 16.6 x 3.05 x 29.3 | green | posts, an upright bar every 0.25 m, open gate leaves, the net's band; the rails are drawn only |

The mailbox and the newspaper box are plain paint: no postal service's or publisher's name, sign or livery. Nothing
glows or blinks. **No curb drop wedge** (plan C8): a vehicle moves on the same controller as a player (autostep 0.3 m)
and rides up the street tiles' 0.15 m sidewalks (`test/urbanKerb.test.ts`).

### 06 Jungle Ruins refresh (Ancient Temple folded in)

From the owner's concept sheets "Tileset 04 – Jungle Ruins" (weathered mossy stone, overgrown temple
courtyards, waterfalls, rope bridges over chasms, torch-lit stairs, red banners) and "Tileset 07 – Ancient
Temple" (sandstone with teal-and-gold inlay, teal/gold banners, wall torches, hanging braziers, chain rails,
spikes, a portcullis, multi-level terraces with waterfalls). The owner folded Ancient Temple into the Jungle
Ruins refresh (2026-10-31: the two sounded alike), so it is one pack, 06 Jungle Ruins; 03 Imperial Arena stays
Roman. The pack's first twelve tiles (`packTiles2.ts`) and 17 `jg_*` props are unchanged, so Verdant Ziggurat,
Erosion, Sunken Kingdom, Fernwood Moon, After Hours and Cradle of Idols load as before. New theme
`core.ancient_temple` (mossy stone slab floors, carved temple stone walls, temple sandstone solids, jungle rock
undersides, gold trim; backdrop clear sky, forest, moss). Demo map: `maps/vinefall_sanctum.json` (Vinefall
Sanctum; Verdant Ziggurat was the demo before).

**Tiles** (`map/packTilesJungle.ts`, 20; one level is 4 m):

| Tile | Cells | What it is |
|---|---|---|
| `jungle.terrace` Temple Terrace | 1 × 1 | carved stone one level high under a mossy cornice; its top is the next level's ground |
| `jungle.terrace_stair` Terrace Stair | 1 × 2 | a 3.2 m wide stair (16 steps) north to a landing 4 m up; stack another on the landing a level up for a ziggurat (reached head-on and from the terraces either side) |
| `jungle.temple` Carved Temple | 2 × 1 | carved and relief walls, a 3.2 m gate in the west cell's south edge (the Portcullis hangs in it), doors W and N, barred windows E, columns, beamed ceiling, altar; a stair inside the north wall to a flat roof walk 4 m up, parapet gaps E and W |
| `jungle.shrine` Summit Shrine | 1 × 1 | small sanctuary on an inlaid apron, door S, stepped roof and gilded finial: a ziggurat's crown |
| `jungle.wall_carved` / `wall_relief` / `wall_window` / `wall_arch` / `wall_column` / `wall_low` | 1 × 1 | 4 m temple walls along the north edge: step-fret frieze; relief panels; two windows (one barred: shoot through); a 3.2 m arch; four columns over a knee wall (see and vault through); waist-high cover |
| `jungle.beamed_hall` Beamed Colonnade | 1 × 1 | four columns under a beamed timber ceiling 4 m up, open on every side; its roof is the next level's ground |
| `jungle.arch_hall` Arched Vault | 1 × 1 | a 5.2 m passage N–S under a carved vault (3.5 m crown), roots breaking through; its top is the next level's ground |
| `jungle.watch_tower` Jungle Watch Tower | 1 × 1 | the Medieval Watchtower's frame in lashed timber: switchback stair to a lookout 7 m up, palm thatch, a crossbar for a Zipline Post |
| `jungle.chasm` / `chasm_steps` / `chasm_bridge` | 1 × 1 | a 5 m gorge 4 m deep E–W (add Water for a river); Gorge Steps out of its west end; a Chasm with a 3 m rope bridge across N–S at ground level |
| `jungle.rope_bridge` / `stone_bridge` | 1 × 1 | bridge decks N–S with nothing underneath (rope with netting sides, 3 m; carved stone with balustrades, 3.4 m): lay them a level up between terraces, roofs and towers |
| `jungle.waterfall_wall` Waterfall Wall | 1 × 1 | an 8 m carved wall on the north edge with a serpent spout (stand the Waterfall prop under it), a pool sunk 1 m (add Water), a passage through behind the falls; its top is a walk two levels up |
| `jungle.overgrown_ruin` Overgrown Ruins | 1 × 1 | broken carved walls N and W, a broken column, a fallen drum, an overgrown beam, roots: scattered cover |

Every stair keeps the Medieval pack's navmesh rules (treads 0.42 m or longer, flights 2 m wide or wider, about
2 m of floor at both ends, turns on full-width landings, floor holes 0.3 m past the steps).
`test/stylePacksJungle.test.ts` walks bots up the terrace stairs (stacked too), onto the temple roof and the
colonnade roof beside it, the shrine, the tower lookout, across both bridge spans and the chasm rope bridge, out
by the gorge steps and through the arch wall, the vaults and the passage behind the falls, in all four
rotations; it validates every tile on its own and loads every map that uses jungle pieces.

**Props** (26, category *Jungle Ruins*, `jt_*`, `tools/content/prepare-jungle.mjs`, built in code, licence
Owned): Zipline Post, Crane and Pulley, Wooden Platform, Temple Guardian (Large and Small), Stone Obelisk,
Temple Spire, Fire Bowl, Hanging Brazier, Wall Torch, Teal and Red Temple Banners, Tree Root Arch, Mossy Tree
Trunk, Jungle Plant Cluster, Stone Planter, Temple Pottery, Rubble Pile, Collapsed Column, Broken Column, Stone
Sarcophagus, Spike Row, Chain Rail, Rope Rail, Temple Altar, Overgrown Beam. Temple Guardian (Large), Crane and
Pulley and Zipline Post are simple stand-ins under stable ids (`jt_statue_large`, `jt_crane`,
`jt_zipline_post`): a hero model (Meshy, with the owner's approval) can take the same id later. The pack also
lists the 17 earlier `jg_*` props, and a tent, a radio, crates and a drum already in the game for an expedition camp.

**Materials** (procedural, `client/materials/patterns.ts`; ambientCG is not reachable from the build
container): Mossy Stone Slab (`slabs`), Carved Temple Stone (`fret`: step-fret courses), Relief Carving
(`relief`: faces, sun discs, serpents), Temple Inlay Tiles (`inlay`: teal and gold), Root Cover (`roots`),
Mossy Planks, Temple Sandstone, Palm Thatch (`thatch`).

**Gameplay pieces**: the Portcullis door and Portcullis gate mover (in the Carved Temple's gate), braziers and
wall torches (lights), ladders (rope ladders and vines), with the pack's rope bridges, crumbling planks,
falling rocks, spikes, flames, water and swamp. **Zipline:** the pack lists the real *Zipline* (see
[Ziplines](#ziplines-simziplinets-format-v25)); the Zipline Post prop stays as scenery, and the Grapple Hook
still crosses between high points no line joins. Vinefall Sanctum has two gorge ziplines.

## Materials and themes (`content/materials.json`)

The tables are data (how to add one: docs/CONTENT_PIPELINE.md, "Materials and themes"); `map/materials.ts`
keeps the types, the pattern and category lists and the lookups. Counts below are from when the library began.

28 procedural materials (Sandbags added since) plus 49 scanned sets from ambientCG (CC0), prepared by
`node tools/content/prepare-textures.mjs` into `public/textures` (512 px colour,
normal and emission maps; `--only <ids>` fetches just new sets). 22 themes
assign a material to each slot (floor, walls, pillars/cover/steps, underside,
trim).

## Props (`content/props/<pack>.json`)

1,557 props (23 December 2026), one file per pack (how to add one:
docs/CONTENT_PIPELINE.md, "Adding a prop pack"), prepared by
`node tools/content/prepare-props.mjs`: centred, stood on the floor, scaled to
real size, texture embedded. The library began with 145 from eight Kenney kits;
the 544 by Kenney and Quaternius are off the palette now, and stay on the maps
that have them ("Who made it", same paper). The script also writes
`packages/shared/src/content/props.generated.ts` with each prop's size,
collision (box, trunk or none) and, for the breakable ones, health and an
optional explosion. Solid props collide for players, shots and bots; breakable ones are
scenario colliders that disappear when destroyed (and fire the `destroyed`
logic event). Props can be turned freely, scaled 0.25–4×, tinted and made
walk-through in the inspector.

## Terrain (`map/terrain.ts`, format v7)

A map can have one terrain: a height grid (up to 321 × 321 vertices since map
format v32, 161 before; a new terrain is 2 m apart, or 2.5-4 m past 320 m, so
at most 161 a side) with a ground material per cell. Grounds are
grass, dirt, stone, sand, gravel, snow, moss and mud, each drawn with an
ambientCG texture. Heights are stored in whole centimetres, so maps stay
small and exact.

- **Game.** The terrain is one triangle mesh in physics (players, shots and
  grenades) and in the navmesh (bots path over hills). Optional invisible walls
  round the edge keep everyone in. The kill height drops below the lowest
  ground. The minimap and map cards draw it top-down, lighter on high ground. A match's minimap draws the ground
  floor from the ground each piece stands on, so a house on a hill shows its walls (`game/planGround.ts`).
- **MapMaker, Terrain tab.** Create a 96–320 m terrain in any ground, then hold
  the left button to sculpt: Raise (Shift lowers), Lower, Smooth, Flatten (to
  the height where the stroke started), Roughen, or Paint a ground. `[` and `]`
  change the brush size; `T` cycles brushes. Each stroke is one undo step.
  "Paint steep slopes as stone" turns every face over 35° into rock.
  **Smooth all** (Light 1.5 m, Medium 2.5 m, Strong 4 m: the Gaussian's
  reach) smooths the whole ground in one undo step (`smoothTerrain`);
  with "Keep the ground under blocks" (on by default) the vertices under
  every block standing on the ground, and 1.5 m round it, stay put
  (`terrainHoldMask`), and spawns, pickups, flags, hills, vehicles and props
  standing on the ground move with it. Spawns,
  pickups and props placed over terrain stand on it. New terrain sits 15 cm
  under level 0, so tiles placed on flat ground do not flicker against it.
- **Ground and floors (tips from The Spillway's build).** The ground under a floor is lowered only within 3 m of the
  floor's top: a tunnel or room buried deeper keeps the hill over it, so Flatten its cut to the floor's height and roof
  it (a free block of rock). New terrain sits 0.15 m under a level, which with a flight's first 0.25 m step makes a lip
  bots can't climb: Flatten the ground at a stair's foot to the floor's height. Flatten levels at a steady rate a
  frame, so hold the brush on each spot; two flattened areas side by side need to overlap or a ditch stays between them.
- **Fit ground to this, and Settle onto the ground** (owner, 2026-11-12: foundations hung over slopes; shared
  `editor/groundFit.ts`). With a build selected (tiles, a set piece, blocks, props) on a map with terrain, the
  inspector's **Ground** section and the selection menu (right-click) have both; a path has them in the Paths pane.
  **Fit ground** changes the ground as made (the stored heights) and leaves the build where it is: under its footprint
  and one terrain cell round it the ground goes to the build's base (its lowest bottom; only the parts within a metre
  of that count, so a roof or an upper floor brings nothing up; a building's cellar is in the ground, not on it, so with
  one it goes by its ground floor all the same, whichever of the two was drawn first; a house drawn on a hill, on an
  upper level, goes by the floor that stands on the hill, not by the posts that run down inside it), and from there it
  is eased back into the ground about over **Blend** metres (6 by default, 0 to 40; where the ground is far above or
  below, the bank runs further, two metres out for every metre of height, so it can be walked). It raises and lowers. A thin floor slab (1 m or less)
  is the one exception (owner, 2026-11-13): a **foundation** slab, with a wall, block, tile or set piece part standing
  on its top (its bottom between the slab's bottom and 0.15 m over its top, rising at least 0.25 m over it, its middle
  over the slab; selected or not; props do not count), has the ground brought flush with its top; a **lone platform**,
  with nothing built on it, stands on the ground with its underside. Props standing on the ground Fit moved (within
  0.25 m of it, or sunk up to 1.5 m, and not held up by a floor, block or another prop) are re-bedded on it by the
  settle rule, each on the lowest ground under it, in the same undo step; the ground is not repainted. For a path
  the ground goes to the path's line across its width (props beside it re-bedded the same way). **Settle onto the ground**
  (of several things: *Settle as one onto the ground*) is the reverse and leaves the ground alone: blocks and props move
  straight down or up until their base is on the lowest ground under them (as Settle all props on ground beds a prop);
  a selection with tiles or set pieces moves by whole levels to
  the level nearest the ground; a path's points each go to the ground's height there. One undo step each. What a floor
  or a tunnel does to the ground as played is still worked out from these heights, never stored.
- **MapMaker, Terrain → Change grid…** (format v32; `editor/changeGrid.ts`).
  Resamples the terrain to vertices 1, 1.25, 1.5, 2, 2.5, 3 or 4 m apart (a
  380 m map can go to 1.25 m: 305 × 257), in one undo step. The dialog shows
  the grid, vertices and triangles now and after, and the map file against its
  3 MB budget, and says when the size changes (a width that isn't a whole
  number of the new cells grows or shrinks by under half a cell). Heights where
  old and new vertices meet stay exactly; between them **Smooth** (default)
  draws a cubic through the old heights, kept inside each old cell's corners,
  and keeps the old surface wherever the ground round it is steeper than
  30-45°, so cliffs keep their sharp foot and lip; **Exact** keeps the old
  surface everywhere. Ground paint and plants come across per cell (finer: the
  old cell each new one lies in; coarser: the commonest under it). Spawns,
  pickups, props, vehicles, flags and hills on the ground move with it. Cells
  finer than 2 m grow plants in proportion to their area (as many to the
  square metre as a 2.5 m grid: owner, 2026-11-09). In the file the terrain's grids are written a
  grid row to a line, so a 321 × 321 terrain is about 1 MB.
- **MapMaker, Terrain → Resize…** (`editor/resizeTerrain.ts`; owner, 2026-11-16: resizing without removing the
  terrain first). Grows (more than 0) or shrinks (less than 0) each edge, north (+Z), south, east (+X) and west, or
  every edge at once, in whole cells of the terrain's spacing; every sculpted height, painted cell and plant left
  keeps its exact place. New ground continues the edge: **Flat** carries its heights straight out, **Eased** eases
  them to the terrain's base height over the new strip; its paint and plants are the edge cells'. Ground cut off goes
  with the things standing on it (their foot within 1.5 m of it), listed in the dialog before it runs. The map's
  boundary follows: an edge that lay on the terrain's edge moves with it, and none is left outside the terrain (maps
  without a boundary play to the terrain's edge, which the backdrop and minimap follow). The dialog shows the size,
  vertices against the 321-a-side cap and the map file against its budget, as Change grid does. One undo step; a
  terrain grown then shrunk back is the one it was (`terrainResize.test.ts`).
- **MapMaker, Terrain → Real places (owner only, like Publish).** For a map of
  a real place. **Heights from a height grid file** reads an ESRI ASCII grid
  (`.asc`: `ncols`, `nrows`, `xllcorner`/`yllcorner` or `xllcenter`/`yllcenter`,
  `cellsize`, `NODATA_value`, then the heights, north row first) whose x is the
  map's x (east) and y the map's z (north), in metres. It becomes the terrain
  in one undo step: its cell size as the grid (coarser when the file has more
  than 161 heights along a side: 401 × 301 heights at 1 m become 161 × 121 at
  2.5 m, each height the average of the file round it, not a point sample,
  which would alias lidar's small bumps into a jagged surface), the height
  typed into "Ground level" (or the file's height at the centre point) at
  y 0, ground paint and plants kept where the old terrain reached, missing
  data filled from its neighbours (`editor/heightGrid.ts`). **Smoothing**
  (Off, Light 1 m, Medium 2 m (default), Strong 3.5 m) runs a Gaussian over
  the file first: bumps go, slopes keep their gradient and banks and knolls
  wider than a few metres their shape.
  **Trace image** lays a picture (a plan, a map render; north up) over the
  ground at the edges typed in, see-through, drawn over everything, to build
  on. Neither file is kept in the map, and players never bring files in
  (CLAUDE.md, content rules). St. Jasper's was made this way
  (docs/references/ST_JOHNS.md).
- **Rockfall Canyon** (`maps/canyon.json`, built by
  `pnpm --filter @tiletrigger/server build-canyon`) is the worked example: a
  240 m canyon between rock walls, two hills, a ledge along the west wall, a
  winding dirt trail, boulder fields from scaled rock props, and a bunker
  base at each end with stairs to a railed roof. Open it from the MapMaker
  templates to remix it.

## Curves, balconies, tall walls and the boundary (format v8)

Boxes can be turned about the vertical axis (`WorldBox.yaw`), in physics, the
navmesh, rendering (texture runs along the turned face), MapMaker picking and
the top-down plans. Curves are runs of short turned boxes that overlap by a
few centimetres, with baseboard and cornice trim on both faces, so they sit
in the same themes and paint slots as straight walls.

- **Round Corner (S / M / L)**: a quarter-circle wall over 1, 2 × 2 or
  3 × 3 cells, centred on the piece's south-west corner. Its ends meet the
  straight walls of neighbouring rooms exactly. From inside it is a room with
  a rounded corner; from outside, a building's rounded corner. Join rooms on
  its south and west sides; its north and east sides are left open.
- **Round Arcade (S / M / L)**: the same curve as a colonnade of arches
  (cloister inside, portico outside). **Round Low Wall** is the waist-high
  version.
- **Round Tower**: a round room in a 2 × 2 patch of open ground, doorway
  south, windows round it. **Curved Corridor** sweeps from a south doorway
  round to a west one.
- **Balcony** and **Round Balcony**: railed ledges off an upper doorway on
  their south side; place them a level up beside a room's upper floor.
- **Wall styles** (Walls & Openings tool): High wall (2 storeys), Towering
  wall (4 storeys) and Tall fence (3 m bars you can see and shoot through),
  next to the earlier doors, windows, arches and railings.
- **Boundary** (Map settings → Gameplay): None, Invisible walls, Solid walls or Tall
  fence round a rectangle. Choosing a style fits it round everything built,
  4 m out; "Fit to map" refits; the edges and height can be typed in. An
  invisible barrier always reaches 60 m up, so nothing is thrown or jumped
  out. MapMaker shows it as an orange outline (see "Where you can build"), and
  spawns outside it are an error.

## Drop routes: Drop Carrier and dropship (`sim/airplane.ts`)

The **Paths, Roads & Routes** group (Terrain pane) has **Carrier Drop Route** and
**Dropship Drop Route**; both place an `airplane` entity (the Drop Carrier is
also in Game Modes & Objectives). Its inspector picks the **Aircraft** (`craft`:
the Drop Carrier, 24 benches, or the Dropship's model, 12), altitude, lap time,
loop or one way, and **Air drop** (off / round start / every spawn). **Draw route
on the map** edits the points with the Paths tool's hands (click adds, drag
moves, Shift-click inserts, right-click or Del removes). Draw it in and out of
the map's boundary freely (a run-in from off the map): the route is drawn green
over the play area and grey outside it.

Riders (players and bots) can only jump out (Space or E) while the craft's tail
ramp and the spot they'd land on are over the **play area** (the boundary, or
without one what's built and the terrain, 3 m in from the edge) and over ground:
not the void of a sky map, lava or acid. A jump elsewhere is refused with "Not
over the drop zone". Anyone still aboard when the craft leaves that stretch (or
an open route ends over it) is dropped at its last good point. Bots choose a
jump point near their objective whose landing is on their navmesh. A route that
never crosses the play area is flagged (`airplane.nodrop`).

## Jump pads

A **Jump Pad** (Entities → Scenario) throws whoever steps on it
up (`power`, m/s) and along its arrows (`push`, m/s). The inspector shows
roughly how high and how far that is. Launches are predicted on the client
like any other movement. Each pad's flight is traced to where it lands and
added to the navmesh as a one-way link, so bots ride pads too, and ledges
reachable only by pad count as reachable for map validation.

## Ziplines (`sim/zipline.ts`, format v25)

A **Zipline** (palette *Zipline*, Objects & Logic → Platforms & Climbing; `kind: 'zipline'`) is a cable
between two timber posts. `position` is the foot of the start post and `end` the foot of the far post as an
offset from it (moving the zipline moves both); the cable runs between the posts' tops, `height` m above each
foot (2.5–8, default 3.6). Options: `speed` (m/s, 3–30, default 12), `twoWay` (else only start → end),
`team` (only that team rides it) and `sag` (how far the drawn cable droops, a share of its length; riders hang
from it as drawn).

- **Placing:** the palette puts the start post where you click, the far post 16 m along the facing, level
  with it. *Place ends on the map* (inspector) arms the Route tool's hands for its two ends: a click on the
  ground or a platform puts the far end there (click the start first to move that one), and either end drags;
  the cable is drawn while you drag. The inspector also has the far end's X, height and Z, post height,
  speed, *Both ways*, *Team only*, droop, and the line's length, slope and ride time.
- **Riding:** E within reach of the cable (up to 1.5 m to the side, 0.9–4.2 m overhead: under either post or
  anywhere along it) grabs it. You hang below it (feet a body length and a hand under the cable) and ride
  toward the far end: a one-way line always toward its end; a two-way line toward the other end when you
  grab near one, otherwise the way you face. The trolley holds the set speed, uphill too; downhill gravity
  speeds you up to 1.6× it. Jump or E lets go and keeps the ride's momentum (a jump adds a hop); at the far
  end you're dropped off 1 m before the post onto whatever is under it. A hit of 30 or more knocks you off.
  One hand holds the trolley: sidearms and blades fire while riding (with the air spread), two-handed guns
  don't until you let go. Shared deterministic sim, host-authoritative and predicted on the client like any
  movement; the snapshot carries `zl` (docs/MULTIPLAYER_PROTOCOL.md).
- **Looks and sound:** posts with a footing, an arm and a pulley block; a steel cable (a tube along the droop);
  a trolley with a T-bar over each rider's head (riders use the air pose); the trolley's whirr (the synth
  `hum`, pitched by speed); in first person the view banks with the ride.
- **Bots:** each line is a one-way navmesh link from where it's grabbed to where it drops you (both ways on a
  two-way line), so bots ride it when it shortens the route (Recast costs it by its length) and press E at
  the grab spot; a team line is shut to the other teams.
- **Validator:** too short (< 6 m) or long (> 160 m), too steep (> 35°): errors. With the level (MapMaker's
  navigation check, `validate-map`, the server): the cable or a hanging rider's body blocked anywhere along it
  (the same body check the ride makes every tick) is an error; ground too far below the grab point
  (`zipline.out_of_reach`), nothing to land on at the end (`zipline.no_landing`) and grab or drop points off
  the navmesh (`nav.zipline_end`) are warnings.

## Airliner (shell and cabin kit)

MapMaker category **Airliner Cabin**. The **Airliner (Widebody Shell)** (`prop.airliner_shell`) is a Meshy
Community widebody (CC0) (white livery, 68.4 m long, 59.9 m span, 21.6 m to the fin tip: a real widebody grown about a sixth so
a two-aisle cabin fits). Its doors are cut open (L1/R1, L2/R2, the over-wing exits, the rear doors), and it collides
as boxes: wings, engines, the fin and stabilisers, the gear, and the body as hollow bands round the cabin with gaps at
the doors, so the cabin kit goes inside it. Alone it is an empty hull you can walk into; with the kit it is a plane.

The **cabin kit** is built in code from the shell's own measured cross-section (tools/content/prepare-cabin.mjs) and
sits a few centimetres inside it: sidewall panels with windows (glass you see the world through: the shell's inner
faces are not drawn), carpet with a runner down each aisle, a flat ceiling at 2.55 m with light strips, the openings
lined and signed. Sections snap end to end on 0.9 m window bays:

| Piece | Length | What it is |
|---|---|---|
| Cabin: Nose & Flight Deck | 9.75 m | windscreen, instrument panel, pedestal, overhead panel; bulkhead with a 1.6 m doorway; the forward cabin and the L1/R1 doors |
| Cabin: Door Section | 3.6 m | a door each side, centred (the shell's L2/R2) |
| Cabin: Straight Section / Short Section | 3.6 m / 1.8 m | windows every 0.9 m |
| Cabin: Over-Wing Exits | 3.6 m | an exit each side, centred, up a 0.25 m sill onto the wing root |
| Cabin: Tail & Rear Doors | 11.45 m | the taper, the rear doors, two lavatories, the aft galley, the pressure bulkhead |

Fittings: Economy Seats (Triple, Pair) for a 2-3-2 layout with 1.2 m aisles, Business Seat (a pod; 1-1-1 suites),
Pilot Seat, Overhead Bins (3.6 m and 1.8 m: both sides and the centre; set at 1.95 m above the floor), Galley,
Lavatory, Cabin Divider and Boarding Stairs (a stair truck up to the cabin floor, 27 steps of 0.25 m, 2 m wide; its
platform end goes against the door).

**Bots in the cabin.** The navmesh keeps about 0.8 m off every obstacle, so a lane needs 2 m between collision boxes.
Seat rows collide to their backrests' tops but 0.4 m short of each aisle (players brush into the aisle seats), the
business pods 0.2 m short of each side, and every opening's collision gap is at least 2 m wide (the shell's cut holes
stay on its painted doors; players brush the jambs). Keep a fitting in the middle of the cabin (the galley, a
divider) at least 2 m clear of the rows round it, and never two in line, or the aisles between them close off.

**Assembling** (shell at (sx, sy, sz), facing 0; positions are what the inspector shows; z along the shell): cabin
floor at sy + 6.79. Nose at (sx, sy + 4.011, sz + 28.525); every other section at height sy + 4.107 and centre z:
straight sz + 21.85, 18.25, 14.65; door sz + 11.05; straight sz + 7.45; short sz + 4.75; over-wing sz + 2.05;
straight sz − 1.55, −5.15, −8.75, −12.35; tail sz − 19.875 (assets-src/tiletrigger-cabin/assembly.json). Bins at
sy + 8.74 over the straight and short sections (not over the door and exit sections). The shell's doors: L1/R1 at
z 24.2–25.62, L2/R2 10.3–11.8, the exits 1.28–2.82, the rear doors −23.2 to −21.7 (shell frame); the hull at the
floor stands 2.97 m out at L1 and 2.28 m at the rear doors. Runway Nine has it all assembled at gate 9: copy from
there.

## Interior dressing (`map/dressing.ts`)

Furnishes a room so it reads as what it is, from a recipe per room type:
kitchen, dining, living, bedroom, bathroom, office, classroom, library,
storage, warehouse, barracks, lab, bar / restaurant, shop, garage /
workshop, chapel, prison cell, armoury, server room, lobby / reception,
conference, Victorian parlour, crypt, conservatory and temple shrine. A recipe is data (`DRESS_RECIPES`): items of props, each a slot,
how many per cell of floor (49 m²), a minimum and a maximum.

| Slot | What goes there | Examples |
|---|---|---|
| wall | Backs to a wall, facing in; far from the doors, near them, centred on the front wall (opposite the main door) or anywhere | Bed between nightstands, a run of kitchen units, bookcases, closets, control consoles, the altar |
| centre | Groups that share one turn and one lattice, nearest the middle (or in rows facing the front) | Table and chairs, sofa and armchairs round a coffee table on a rug, rows of desks or pews, back-to-back shelving |
| corner | Inside corners, turned to face into the room | Plants, lamps, bins, vases, drums |
| decor | On the wall above what stands in front of it | Shelves, portraits, wall torches |

Placement is seeded (same seed, same room) on a 0.2 m occupancy grid of the
room's floor:
- **Doorways** keep 1.5 m clear in front; **windows**, firing slits, half walls,
  railings and bars 0.9 m; spawns, pickups and set pieces 1.2 m; hills, bomb
  sites and zones 2.5 m round their middle; the foot of a flight of stairs and
  the edges of an upper floor's stair hole or mezzanine stay clear too.
- Pieces never overlap each other or what the room already has (its own
  pillars, cover and furniture, props, free blocks).
- A piece that needs its open floor claims its whole rectangle (`whole`, `apart`): nothing
  stands beside the chair behind a desk, against a mantelpiece, in the ends of a screen
  wider than its cabinet or in front of a weapon rack.
- After every solid piece, every doorway that had a **2 m walking lane** to
  the others still has one, and most of the room's open floor stays reachable
  (sparse 60 %, normal 45 %, full 35 %). 2 m, not 1 m: bots' navmesh keeps
  0.8 m off obstacles, so this is the lane the validator's reachability check
  and the bots can follow.
- Recipes mix in waist-high solid pieces (counters, desks, tables, crates):
  every room type leaves cover to fight round.
- Recipes name our own pieces and the CC0 sets we keep, never one by Kenney or Quaternius
  (`content/legacy-packs.json`; CONTENT_PIPELINE.md, "Who made it"). What went, what stands
  there now and what is still wanted: coordination/2026-12-23-old-packs-out-of-building.md.
- **Density** (sparse, normal, full) scales the counts (×0.55, ×1, ×1.5).
  **Budgets**: at most 48 props a room (`max`), and with `models` it only
  picks models the map already uses once it is at its budget of different
  models (80, see MAP_BUDGETS.md).

`dressSpace(map, cells)` reads a room from a map: the floor inside its walls
(upper storeys use their partial floors), the walls to back onto, the
doorways and windows from the resolved edges, and what already stands
there. `dressRoom(space, type, options)` returns prop entities without IDs;
`dressMapRoom(map, cell, type)` does both for the room tile covering a cell;
`guessRoomType(space, theme)` picks a plausible type from the room's size and
the theme. In MapMaker, the tile inspector of a room, hall or building has
**Dress room**: a room type (guessed to start with), a density, a storey for
buildings, and Dress / Re-roll / Clear. The pieces are ordinary props (IDs
`dr_<room>_<n>`), added in one undoable step, so creators dress, then move or
delete what they like; dressing again or re-rolling replaces them. The map
panel's **Dress all bare rooms** dresses every room with no props in it as a
type guessed from its size and the theme.

`readRoom(map, rects, y)` (map/roomRead.ts) reads any other room the same way
from what is built round it: a building's (`builtRoomAt`), a kit piece's, a
rectangle drawn on a floor. In MapMaker that is Dress → Props → **Dress a
room…** and the bay card in Tile View (docs/MAPMAKER_BLOCKS.md 3.3).

**Hills and a volcano** (Environment → Sky → Scenery, any map): dry hills round the map and a lone volcano far to the
north (`client/src/backdrop.ts` `volcano`): a cone scored with gullies, a steady ember glow on its crater floor (an
unlit colour, no light) and a still plume of see-through smoke puffs leaning east. Nothing moves or flickers, so it is
the same under Reduce flashing. The belt past the border is rocks only.

**A saved piece's definition goes with its last placement:** a map carries the definitions of its own set pieces
(`setPieceDefs`) only while something places them; exploding or deleting the last placement drops it (one undo step
brings both back; the piece stays in your library). A saved piece's frame starts at the least cell and level of what
was selected, entities included: a light or ladder a level below the tiles puts the tiles a level up in the piece, so
place it a level lower (or leave such entities out of the selection).

## Every map is made in MapMaker

Official maps are their files in `maps/<id>.json`, made and edited in
MapMaker like anyone's map. They used to be generated by one build script
each (`packages/server/src/tools/maps/`, through `mapkit.ts`, which drove
MapMaker's own edit commands); those scripts were retired on 2026-10-28 so
that an edit made in MapMaker is never overwritten (git history has them).
A new piece a map needs goes into MapMaker's palette or inspector, not into
a script. Every map in `maps/` shows up in the Arcade and as a MapMaker
template automatically.

## Picking things inside others (MapMaker; owner, 2026-11-18)

- **Small things show through walls.** Spawns, pickups, lights and logic markers (buttons, flags, objectives,
  hostages, traps, pads; `editor/editorParts.ts` `isSmallThing`) each have an icon with a halo in its kind's colour,
  drawn only where something stands in front of it (`editor/smallIcons.ts`: a reversed depth test), so a spawn inside
  a set piece's stair shows through the steps and one in the open looks as before. A click on it picks it through
  whatever is in front. Steady, no blinking.
- **Click again to cycle.** A click again at the same spot (within 5 px) on what the last click picked steps to the
  next thing under the pointer (the small thing, then what the ray passes through, nearest first, then the cell's
  tile and set piece), with a small list by the pointer of what is there. A press that drags still moves the
  selection.
- **The move gizmo on top.** The gizmo's arrows and its white handle are drawn over everything; a drag on the handle
  moves the selection even when it is inside something (one undo step, as any move).

## Measuring and placing props (MapMaker)

- **Measure (U).** Click two points: the distance, the height difference and the slope (degrees and percent), and
  whether a player could make it, from the ground and surfaces along the line (sampled every 25 cm): the steepest
  step (walk up to 0.3 m, jump up to 1.22 m; a slope you can walk up, under 50°, is no step) and the widest gap (a pit
  you couldn't climb out of; jumpable when a sprinting jump to the far edge's height carries that far). A ditch you can
  climb out of is a drop and a step, not a gap. A third click chains a path and shows its total. Points snap to the grid (the
  Snap setting), to surfaces and to the middle of an object's top; Ctrl or Alt for no snap. Right-click takes a point
  back; Esc clears it. Nothing measured goes in the map.
- **Props drop onto what's under the pointer**: a tabletop, a roof, a ledge, the ground. The see-through preview shows
  where. Against a wall, the prop stands at its foot. Ctrl (or Shift) places it off the grid.
- **Stand against walls** (above the props; off until ticked): a prop held at a wall turns its back to it and stands flat
  against it, in a corner against both walls. R turns it from there by quarters, Ctrl frees it.
- **Hang on walls** (above the props; off until ticked; 2026-12-30, DYERS-TOOLS E, `editor/wallHang.ts`): a wall piece goes
  on the wall where you point, its flat back on it and its middle at the pointer, over floor, water or nothing. A click
  hangs one; a drag along the wall hangs a row, side by side, one undo step on letting go. The row ends where the wall
  does, at 40, or when the map is full, and says so. A wall piece is upright and flat (banners, boards, shutters, fences),
  or slender with nothing to bump into (awnings, vine curtains); everything else is placed as ever. They are saved as
  ordinary props. Every piece hangs by the catalogue's own rule: its flat back at -z, its foot at 0, its box filled.
- **Randomise** (above the props in Dress → Props, Ground → Cover and Game → Vehicles; off by default): each prop you
  place gets a random turn, size and variant within the ranges you pick, the preview showing the next one.
- **Turning by mouse.** With Select, drag the yellow ring round the selection's gizmo: it turns by the selected
  thing's own step (the same as R; Shift: the finer step), the angle by the pointer; Esc cancels. Tiles, set pieces,
  zones and water turn in quarter turns. The inspector's **Face** buttons (0°, 90°, 180°, 270°) set a facing in one
  click; 0° faces north (+Z), 90° east (+X).

## Testing, the plan and the card shot (MapMaker)

- **Play from here (Shift+F5, ▶ Here).** Fly to where you want to stand and look the way you want to face: the test
  match starts you on the floor, roof or ground below the camera (the nearest spot with room to stand, up to 4 m
  round). It says why when it can't (nothing below, no room, too steep, outside the boundary). In the plan view it
  starts you on the level shown, under the middle of the view. Esc (twice in a browser with the mouse captured) or
  the pause menu's Back to MapMaker brings you back where you were, undo and all.
- **The plan view (K; View → Plan view; the Test tab's Plan).** The level being edited from straight above, cut 0.6 of a level above its floor, so
  roofs and the levels above are out of the way. Tiles are outlined in white (the level below dashed); icons show the
  spawns (team colours, pointing the way they face), flags, hills (with their zones), objectives (bomb sites,
  Breakthrough objectives, hostages and rescue zones, with their letters) and pickups. PgUp / PgDn change the level;
  select, move and place as in 3D; the wheel zooms about the pointer, a right or middle drag (or WASD) pans, Home
  fits the map, F centres the selection. **Export PNG** downloads the plan with a scale bar, a north arrow and a key.
- **Tier (Map settings → Advanced → Tier; map format v35, `map/qualityGates.ts`).** A map is **Core** or **Experimental**
  (owner, 2026-11-11). Experimental maps are listed under "Experimental maps" in the menus and are never Quick Play's
  pick, the featured map or on the next-map ballot (a host can still put one in a rotation by hand). A new map starts
  experimental; a file without the field is core (every map offered before the tiers). Choosing Core is refused, with
  the reasons, while a quality gate fails: problems in the validation list, spawn points for as many players as the
  map recommends at most, nothing over its budgets, a card shot that isn't looking at something solid within 6 m.
  `pnpm quality-gates [map ids] [--json=file] [--seconds=n]` runs those plus the navigation audit and a bots-only
  match for every offered map, and exits 1 when a core map fails one (an experimental map's only report); a test
  (`shared/test/qualityGates.test.ts`) holds every core map of `maps/` to the gates that need only the map.
  Characters have the same two tiers and their own headless gates, printed after the maps': docs/CHARACTERS.md, "Tier".
- **Everything breaks (Map settings → Gameplay → Everything breaks; map format v36, `map/geometry.ts` `isBreakableProp`).** Off,
  only the catalogue's breakable props break (crates, barrels, furniture…). On, every solid prop can be shot apart;
  natural rocks, walls, floors, terrain and doors stay. A prop the catalogue gives no health takes one from what it is
  made of and how big it is (`propHealth`, `sim/scenarioDefs.ts`). In a prop's inspector: **Unbreakable** keeps a piece
  whatever else says; **Health** gives it its own (on any map, which also makes it breakable; 0 for the usual). Blocks
  break by their own Behaviour. Broken pieces come back at the next round. The generated environment stays whatever
  the switch says; only a fallen log (`env.deadwood.log`) can break, and only with a **Health** of its own in its
  inspector (0, the default: solid cover), on any map. A map with the switch on draws its props one
  by one (no batching) and counts them in the breakable budget (1024), so keep it small.
- **The card shot (Map settings → General → Card shot).** Set card shot… shows the menu card's frame (16:9) with the card
  picture's own lens; Eye level (on by default) keeps the camera 1.7 m over what's under it as you fly. Enter saves
  the camera in the map (`metadata.cardCamera`), Esc cancels; Preview shows the saved shot in the frame; Clear goes
  back to the automatic camera. The card picture (`maps/shots/<id>.jpg`, 640×360) is rendered from it by
  `tools/content/capture-map-shots.mjs`; MapMaker stores no picture for it (Set thumbnail is the maker's own picture).
- **Bot test (the Test tab's tool bar, and ⋯ in every tab).** Opens the Test panel, beside the view; keep building while it's open.
  - **Run bots:** a bot match on the map as it is now, played in the background (its own worker): the mode (those the
    map plays), Bots a team (team modes) or Bots (free-for-all, up to 32), and the length (30 s to 5 min). The bar shows
    how far it got; Cancel ends it at once. Then a summary (kills, stuck recoveries, failed route searches, the
    objective's first moments; King of the Hill's hill time) and four heatmaps, each on its own box: **where bots
    went** (blue few, red many), **where they got stuck** (magenta), **where they died** (red) and **where routes
    failed** (orange), lying on the floors they happened on. They show from above in the plan view too (levels above
    the one shown are cut away). Read them as: red blobs of "went" are the busy lanes, blue or empty rooms nobody
    uses; stuck and failed spots are places to open up (a step too high, a gap, a door with no way round).
  - **Check spawns:** each spawn labelled with the share of the map that sees it (places anyone can walk to, looking
    from eye height at a player's chest, out to 120 m) and how far off the furthest is; its three longest lines of
    sight drawn (red when it's exposed), with the map's long sightlines (yellow, 50 m and more). Spawns half the map
    or more can see are warned about in the list of problems until the map is edited; check again after fixing them
    (a wall, a crate, a corner).
  - Nothing here goes in the map. Clear removes what's drawn.

## Groups, copy and paste, templates, mirror and notes (MapMaker)

- **Groups (Ctrl+G).** Select things (box-select, Shift+click) and group them: a click on any of them then picks the
  lot (Alt-click picks one), so it moves, turns, flips (M), duplicates (a group again) and deletes as one. Name it in
  the inspector; Ctrl+Shift+G (or Ungroup) takes the group away and leaves the things. Groups grouped again lie in the
  new group: a click picks the outermost, the Outliner lists them one under the other and picks any of them, Ungroup opens
  one level, and Lies in on the card puts a group into another or takes it out. Groups stay in their map: to
  reuse a build in other maps, save it as a set piece.
- **Copy and paste (Ctrl+C, Ctrl+V).** The copy is kept in this browser; paste puts it where the pointer is (its
  middle cell on the cell under the pointer) on the level you are editing, with new ids, in this map or another. The
  map it goes into must have the same grid and theme; MapMaker says why when it doesn't, or when it wouldn't fit there.
- **Templates (New map → start from a layout).** Arena, Symmetric CTF, Assault (Breakthrough, two sectors and a final
  hold) or Open terrain. The new map is your own; the layouts live in `maps/templates/` and never show in map lists.
- **New map's setup (owner, 2026-11-24; `editor/newMapSetup.ts`).** One screen, every choice pre-filled, so Create
  straight away makes the same blank map as ever (Medium ground, Prototype, Deathmatch, 8 players, no boundary), and
  everything on it is in Map properties later. Besides the size or layout and the Ground theme it asks: **Theme** (the
  Structure theme; picked here because changing it later repaints everything that follows it; the Ground theme takes
  the theme's match until you pick one, and the palette's "This map's themes" puts its Style Packs first); **Mode** and
  the modes **Also offered** (Map properties' lists); **Players**, best with (Max players) and up to (the main mode's
  own cap; empty keeps it automatic; a co-op or zombies squad is one number), which suggest a size by
  docs/MAP_BUDGETS.md's "Suggested sizes by player count" (6 or fewer Skirmish, 12 Medium, 24 Large, more Huge) until
  you pick a size yourself; **Boundary** (None, the terrain edge, or Invisible walls, Solid walls, Tall fence fitted
  round the new map by Fit to map's logic, 4 m out, 8 m high: the orange outline is there from the start). A
  **layout** keeps what it sets itself: its modes and players always, its boundary when it has one, its theme unless
  it is built in the plain Prototype (all four are, so they take the theme picked); those rows show its values,
  locked and marked "layout's". The arrow keys move along the sizes and layouts; a controller's d-pad moves through
  the screen (left and right change a list or number), A presses, B cancels.
- **Mirror… (Shift+M).** For team maps: build one side, mirror it. Pick the selection or half the map, the line
  (east ↔ west, north ↔ south) or a point (a half turn) and where it is (it snaps to a cell's middle or edge). Keep
  the original adds a mirrored copy, whose team things swap to the other team (spawns, flag bases, team zones, doors,
  buttons, team vehicles); untick it to flip the selection itself. Half the map copies one half onto the other, which
  must be empty; things on the line stay. The dialog says what it will do before you press Mirror. A tile that is its
  own mirror image, or whose mirror image is itself turned (a corner; an Arena Corner storey, across its diagonal),
  is placed turned, so an exploded Arena Corner mirrors as the set piece does. Tiles that have no mirror image among
  their turns (most model buildings) can only go through a point. Terrain and paths are left as
  they are.
- **Note pins (J).** Notes for the map's makers ("too long a sightline from B"): click the map to pin one, click a pin
  to read or edit it (Ctrl+Enter saves), drag it to move it. Map settings → General → Notes lists them. They are saved in the
  map and never shown in play.

## Bot hints (MapMaker, format v33)

Bots work out good spots themselves (sniper and camp spots, parkour jumps). Bot hints add what they miss: the Entities
tab → **Bot hints** (or **Y**, the last kind you used).
- **Chokepoint, Sniper spot, Camp spot, Staging spot:** click the ground, a floor or a roof. It faces the way you look
  (in 45° steps); R turns the selected one (Shift+R a finer step).
- **Jump link:** click where the jump starts, then where it lands (Esc drops a half-placed one). The inspector says
  whether a player can make it, and the issues list warns when one can't.
- Each shows as an icon pin with its radius and facing (a jump: its arc) in the 3D view and the plan view (K), in
  MapMaker only. Click a pin to edit it in the inspector: kind, facing, radius, which team it is for (or every side),
  where it is (and a jump's landing), Go to, Delete. With the tool in hand, drag a pin to move it. Each edit is one undo
  step.
- **What bots know** (the tick box in the group) draws the bots' own computed spots in grey, read-only: sniper and camp
  spots and parkour links. Add hints only where they're missing. (Bots work out no chokepoints or staging spots.)
- Warnings: a hint outside the boundary or off the navmesh (no bot can stand there), a jump no one could make, two of a
  kind on one spot. The format is in docs/BOTS.md, "Bot hints (map data)".

## Backdrops and plants

Skies, distant scenery, ground past the border, terrain plants and the Nature tab's Environment group and brush (our trees, plants, rocks and cliffs: placing, painting, presets, filters, keep-clear and the collision preview) are covered in [SCENERY.md](SCENERY.md).

### Time of day and weather (map format v34)

Map settings → Presentation → **Time of day & weather**:
- **Time of day:** tick it and drag the slider (quarter hours), or click Dawn, Morning, Noon, Afternoon, Dusk or Night.
  The view shows the time as you drag; letting go sets it (one undo step). The map's sky (Environment → Sky) is its
  look by day; the time moves the sun (east at dawn, high in the south at noon, west at dusk, the moon at night) and
  blends the light and the sky towards sunrise, sunset, dusk and night. Untick it for the sky's own look. A starfield
  has no sun: the time changes nothing under it. It is fixed for the match.
- **Weather:** None, Rain or Snow, then **How hard**, **Wind** and **Fog banks** (each 0-100, previewed as you drag,
  one undo step each). Fog is the weather's one effect on play: everyone sees less far (fog banks at 50: about 360 m;
  at 100: about 180 m). Rain and wind have their sounds; rain fades under a roof. Low graphics draw no rain or snow,
  only the fog. The host may play another weather (Match setup, the Host tab).

Free blocks (sky platforms, crumbling floors, trapdoors, pitched ramps and roofs, movers), liquids (and their colours) and the jetpack are in [SET_PIECES.md](SET_PIECES.md); size limits in [MAP_BUDGETS.md](MAP_BUDGETS.md).

Map format v20 adds: the `mover` entity; light `off`/`blink`; block
`pitch`/`roll`/`startHidden`; liquid `tint`; `team` on buttons, doors and
zones; and the logic events, conditions and actions for lights, blocks and
movers. All of it is optional, so v19 maps load unchanged (the v19 → v20
migration is the identity).

### Below ground: the grid and what stands above (owner, 2026-12-12)
On a level below ground the grid is not the patch round the pointer: the working grid's lines (cells, every 4th stronger,
the 4 m bay lines) cover the ground's extent, flat on the level's own floor, pointer or no pointer. The bays under
whatever stands on the level over the one edited, and on Ground, are washed a faint pale blue on that floor with their
outline traced, so a basement room can be lined up under the house. Steady, nothing blinks. Show all levels and the
levels at or above Ground are as before (buildAreaVisuals.ts `underGrid`, editorView.ts `fillUnder`).
