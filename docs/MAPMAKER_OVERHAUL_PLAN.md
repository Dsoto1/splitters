# MapMaker overhaul: the quality-of-life list (owner-approved, 2026-11-06)

The owner asked what MapMaker could use, compared with the Far Cry and TimeSplitters editors. They approved the whole
list and the extras: "all if able". HANDOFF "MapMaker quality-of-life list" has the original proposal.

Already done from the owner's earlier ask: **the real buildable area.**
- The grid is local round where you work.
- The playable boundary and the build limit are always outlined.
- Building outside the boundary is a "scenery zone" (BUILDING_KIT.md, "Where you can build").

**Set pieces** (docs/SET_PIECES_PLAN.md) are their own queue item.

## Rules that frame it
- **Maps are declarative data** (docs/MULTIPLAYER_DIRECTION.md).
  - A new map field gets a format version and a migration, with older maps loading unchanged.
  - Nothing in a map is a script.
- **No uploads.** Copy and paste between maps, templates and the outliner's hide and lock use the browser's local
  storage, like saved maps.
- **One source of truth.** Every new edit is a shared editor command with undo (`packages/shared/src/editor`),
  tested headless. The UI only wires it up.
- **The ground is worked out, never stored** (fixed 2026-11-07, HANDOFF "MapMaker's ground under floors").
  - The document keeps the ground as made. MapMaker shows the ground as played: paths laid in, the terrain kept under
    every floor (`EditorView.setMap`, from the same pieces as `withGroundAsPlayed`, which loading uses).
  - A tool that needs the ground under the pointer uses `EditorApp.shownGround`.
  - Anything bedded on the ground is bedded on the document's own ground; the view and loading re-bed it.
  - No command writes the lowered ground into the document: groups, paste and templates move floors like any edit.
- **Performance.** MapMaker stays smooth on the owner's M1. Anything that shows in play (time of day, weather) goes
  through the perf budgets and the phone tiers.
- **Tests.** Each phase adds e2e checks to the `editorux` flows (`editorux`, `editorpieces`, `editortools`, `editorenv` since 2026-11-09) and regenerates the `mapmaker.png` baseline when the
  look changes (`pnpm e2e:baselines`).

## Phase 1: feedback while building (quick wins)
1. **The ghost says why.**
   - Today a tile's ghost already turns green or red.
   - Next to the cursor, before you click, it now also says why it's refused: overlap, past the build limit, no floor
     under it, and so on (`checkPlacement`, `buildLimitReason`).
   - The same goes for props and set pieces.
   - **As built (2026-11-08, `wip/mapmaker-p1a`):** `PlacementCheck` refusals carry `short` beside `reason`
     (`checkLayout`, `buildLimitShort`); `shared/src/editor/ghostWhy.ts` has `tileGhostCheck` (the Platform-on-an-
     upper-storey rule too), `zoneNote` and `entityGhostNote` (spawns, pickups, props, vehicles, NPCs: "No floor
     under it" from the ground within 1.5 m or a floor, block or wall top within 1 m, as the spawn check; outside the
     boundary; the scenery note; hung props and objects only get the zone notes). The hover card shows it (red ✗,
     amber ⚠, blue ℹ, each with its words); the status line has the whole reason. Worked out once per cell / spot and
     document version. Entities are warned, not refused (owner's call, HANDOFF). Tests `shared/test/ghostWhy.test.ts`;
     e2e in `editorux` (`editorPhase1aChecks`).
   - **As built, the owner's follow-up (2026-11-09, `wip/mapmaker-followups`; owner 5b: "refuse"):** spawns, pickups,
     props, vehicles and NPCs over nothing, and spawns, pickups, vehicles and NPCs outside the playable boundary or
     past the build limit, are refused: `entityGhostNote` gives `bad`, the ghost is tinted red (`EditorView`
     `setPropGhost`/`setEntityGhost`, an overlay over its own look), the card says ✗ and "Can't be placed here", the
     status line the reason, and `placeAtHover` places nothing (`ghostRefuses`). What it stands on is the map as drawn
     with blocks and solid props (`surfaceBoxes`, so a pickup on a crate is fine) and liquids (a boat on a pool).
     Props outside the boundary keep the scenery-zone note (`PROPS_REFUSED_OUTSIDE = false`, the owner's call);
     objects (doors, zones, lights, logic) are never refused. Moving, pasting and editing aren't refused. Checked
     against every map in `maps/` and `maps/templates/`: no entity there needs placing over nothing (wall shelves,
     torches and the boats were placed on a floor or the ground and raised or moved after; placing then moving still
     works). Tests `ghostWhy.test.ts`; e2e `editorPhase1aChecks` (a spawn and a prop over nothing: red, no place).
2. **A live budget bar.**
   - It covers entities, destructibles, vehicles, lights, props and draw estimate, the environment budget and the map's
     size (RESOURCE_BUDGETS, MAP_BUDGETS.md).
   - It is colour-coded and names whatever tips a budget over.
   - It updates on each edit from cheap counters, not a full validation every frame.
   - **As built (2026-11-08, `wip/mapmaker-p1a`):** `shared/src/editor/budgetCounters.ts`: `BUDGET_ROWS` (entities,
     props, prop models, draws, lights, destructibles, vehicles, the four environment budgets, the file's size),
     `countBudgets` (from scratch) and `BudgetTracker`, fed by `EditHistory.onChange` (each command, undo's inverse,
     reset): it counts only what the command touches; a set-piece, theme or set-piece-definition edit recounts the
     parts (as played, from the cached expansion); a settings edit re-measures the file without its items (the
     file's size is exact: `serializeMap`'s bytes, per item cached). The draw estimate is a draw per different
     untinted prop model, per tinted prop, per species variant and per liquid, against 136: 80 + 24 + 32, the budgets behind those rows when it was set (owner's call);
     it kept that scale when the prop model budget went to 120 (2026-11-21, docs/MAP_BUDGETS.md).
     UI `client/src/editor/budgetBar.ts`: a pill beside the level strip (OK / Near at 80 % / Over, colour and word),
     naming the worst budget; its name selects what it counts (`budgetCulprits`); the arrow lists every row. Test
     `shared/test/budgetCounters.test.ts` (counters = full count after commands, a batch, a stroke, every undo and
     redo; over a budget exactly when the validator warns).
   - **As built, the owner's follow-up (2026-11-09, `wip/mapmaker-followups`; owner 8b):** the bar is a compact item
     in the bottom status bar (between the counts and the status line): the colour, the word and the budget it names,
     the name still selecting what it counts and the arrow still listing every row (above the bar). The status line
     gives way (ellipsis) on a narrow window. e2e: `editorPhase1aChecks` checks it sits in the bar.
3. **A measure tool.** Click two points to get the distance, the height difference and the slope. It snaps to cells
   and surfaces.
   - **As built** (`wip/mapmaker-p1b`): the Measure tool, U and the tool bar (`editor/measureTool.ts`; the maths in
     shared `editor/measure.ts`, unit-tested in `mapmakerTools.test.ts`). Two clicks: distance, rise, slope in degrees
     and percent; a third chains a path with its total; right-click takes a point back; Esc clears; it stays on screen
     with another tool until then. Points snap to the Snap step on surfaces and the ground, to an object's top's middle
     (props, blocks), and a wall face's height to the step; Ctrl or Alt: free. Each stretch says whether a player
     could make it, from `PLAYER` (`sim/constants.ts`, as `sim/movement.ts` moves): the step (walk ≤ 0.3 m, jump ≤
     1.22 m, "too high") and the gap (a sprinting jump's reach to that height). Labels are DOM over the view; nothing
     is stored. e2e: `editorMeasureChecks` in `editorux`.
   - **As built, the owner's follow-up (2026-11-09, `wip/mapmaker-followups`; owner 4b):** the jump hint samples the
     ground along the line. `sampleProfile` (shared `editor/measure.ts`) reads what is under the stretch every 25 cm
     (`restUnder` on the map as drawn and the ground as shown, nothing higher than a jump above the higher end, so roofs
     and bridges overhead aren't the floor); `profileVerdict` judges it against `PLAYER`: neighbouring rises steeper than
     50° and over a step add up to one step (the steepest is the verdict's step); a fall that comes back near its height
     is a gap only when you couldn't climb out of it (deeper than a jump, or nothing under it), its width on the long
     side to within a sample; a ditch you can climb out of is a drop and a step. The labels and the status line give the
     step's height and the gap's width. `MeasureTool` keeps each stretch's verdict until the map changes (sampling once
     per stretch, not per frame). Tests in `mapmakerTools.test.ts` (a ramp walkable, a stair walkable, a ledge a step,
     a pit a gap, jumpable and too far, a deep pit, a ditch); e2e `measureRampCheck` (a 30° ramp of ground in the real
     editor: walkable, its ends 4.6 m apart).
4. **Props snap to surfaces, with randomise.**
   - A prop drops onto whatever is under the cursor: a tabletop, a roof, the ground.
   - Optionally, each placement gets a random turn, size and variant within a range.
   - **As built** (`wip/mapmaker-p1b`): `propDrop` (shared `editor/surfaceSnap.ts`) casts the pointer's ray at the map
     as drawn (tiles shown, blocks, solid props: `editor/surfaceBoxes.ts`, once per document version) and the ground
     as shown (`shownGround`). A top: the prop sits on it; a side: it stands off the face and drops to what is below;
     the ground: bedded into the document's ground (the view re-beds it). The grid snap still applies to x and z, and
     the prop lands on what is under the snapped spot. Over nothing (open air on an upper level), the level's plane,
     as before. Randomise (`editor/propPlaceOptions.ts`, `rollProp` in shared `editor/propRandom.ts`): off by default;
     turn any / ±90 / ±45 / ±15 / none, size ±0-30 % clamped to the prop's allowed scale (0.25-4, an environment
     species' own range), a variant for props with variants (the environment species). Seeded (`?test=1`: seed 1),
     roll by roll, and the ghost (`setPropGhost`, now with scale and variant) shows the next roll. Unit tests: table,
     roof, ground, a wall's foot, the snapped edge; e2e: table, ground, Randomise in `editorux`.
5. **A shortcut overlay.**
   - Press `?` to see every key.
   - It is generated from the same table the keys are bound with, so it can't go stale.
   - **As built (2026-11-08, `wip/mapmaker-p1a`):** `shared/src/editor/keymap.ts`: `EDITOR_KEYS` (pressed keys, first
     match wins), `EDITOR_KEY_NOTES` (held keys: `FLY_KEYS`, `FREE_PLACE_KEYS`; the mouse; the palette's own keys),
     `matchEditorKey`, `editorKeyGroups`. MapMaker's keydown handler is `matchEditorKey` plus `keyActions` (a Record
     over every action); the fly camera and free placing read their codes from the table. Every key does what it did,
     except Shift+/ (`?`), which opens the list (/ still searches). Phase 1B's U (measure) and its Esc order (a ring
     drag cancelled first, then a measurement cleared, then Select) are in the table (`measure`, `escape`), as are the
     measure tool's no-snap keys (`FREE_MEASURE_KEYS`) and the ring drag in the Mouse group. Overlay `client/src/editor/keyOverlay.ts`: a modal
     dialog (MapMaker's keys are off while it's open), the tool bar's **Keys** button. Test `shared/test/keymap.test.ts`
     (every key × Shift × Ctrl/⌘ against the old handler; every key it answers is listed; no key matched by hand in
     editorApp.ts).

## Phase 2: the interface
1. **Mode tabs:** Build, Props, Gameplay, Logic, Environment, Paths, Test. Each has its own palette and inspector.
   - **As built** (`wip/mapmaker-p2`): `client/src/editor/editorModes.ts` (`EDITOR_MODES`, `paneMode`, `firstPane`) and
     the top bar's seven tabs. Build: Tiles, Set pieces, Walls. Props: Props, Lights. Gameplay (`data-ws="entities"`,
     the old Entities tab): Gameplay, NPCs, Vehicles, Objects. Logic: the rules panel. Environment: Paint, Nature,
     Terrain, Sky. Paths (new pane): the Paths group from the Terrain pane, the drop routes and the Track from the
     Vehicles tab. Test (new pane, `modeInspector.ts fillTestPane`): Play test, Play from here, Bot test, Plan view,
     Problems list (the Test tab no longer plays at once; F5 still does). The inspector with nothing selected starts
     with the mode's own section (`modeSection`: Paths lists the paths; Test says ready or not, the first problem,
     spawns and pickups; Gameplay counts spawns, objectives, pickups, squads, vehicles), then Map properties as
     before (an owner's question). Unit test `client/test/editorModes.test.ts` (the page's tabs and panes against the
     table); e2e `editorpanels` → `editorInterfaceChecks`.
2. **Collapsible panels,** remembered per person.
   - **As built:** the side panel is three panels, Outliner, Inspector and Validation, each folding from its heading
     (`client/src/editor/panels.ts`, localStorage `tiletrigger.editor.panels`); the palette's groups and the two side
     panels already folded and are remembered the same way.
3. **An outliner:** everything in the map in one list.
   - It is searchable, grouped by kind and level.
   - Clicking an entry selects it and frames it.
   - Hide and lock are editor-only (kept per map in local storage, not in the map file).
   - It must stay quick with 4,096 entries.
   - **As built:** shared `editor/outliner.ts` (`outlineEntries`: tiles, set pieces, entities named as the inspector
     names them, "Door 2" numbering in one pass through `entityLabel`'s new `number`; `outlineRows`: kind groups in
     `OUTLINE_GROUP_ORDER`, level headings inside a kind on several levels, folding, every-word search;
     `outlineWindow`; `OutlinerFlags`, `parseOutlinerFlags`, `toggleOutlinerFlag`, `withoutHidden`,
     `pickableSelection`). Client `outlinerPanel.ts`: a 200 px list of 22 px rows drawing only the rows in view; a
     click selects (Shift adds), moves to the level and frames; the eye hides (left out of `EditorView.setMap` and of
     picking and box select), the padlock locks (not picked, `setSelection` drops it). localStorage
     `tiletrigger.editor.outliner.<map id>`; folded headings `tiletrigger.editor.outliner.closed`. Measured: 4,096
     props, entries and rows rebuilt in a few ms in vitest (limit 500 ms for two builds with a search), and in the e2e
     check the list keeps under 60 rows in the page. Unit test `shared/test/mapmakerOutliner.test.ts`.
4. **Favourites and recently used pieces** in the palette.
   - **As built:** they were already palette-wide (one quick row over every tab, `palette.ts`). Now the row follows
     the mode: its own favourites (or recent pieces) first, the rest after (`quickOrder`), and **This mode only**
     (localStorage `tt.palette.modeOnly`) shows just the mode's.
5. **Split `editorApp.ts`** (about 4,700 lines) along the modes first, with no change in behaviour, before adding to
   it.
   - **As built** (`wip/mapmaker-p2`, 12 commits, then green on `check/mapmaker-p2`): `editorApp.ts` 6,489 → 949 lines,
     the coordinator: the shared state (document, history, selection, tool, level, pointer), the parts and the
     built-in tools' hosts, `refresh`/`frame`, `run`/`undo`/`redo`, `setTool`, `setSelection`, levels, focus, play
     test, and the test surface `window.__editor` keeps (`stroke`, `setBrushRadius`, `thumbFor`, `setEdge`, `pick`,
     `tileGhost`, `tileGhostAt`, `allIssues` reach the modules they moved to). Each part is a class taking the
     `EditorApp`: `editorInput.ts` (pointer, drag, box select, brushes, right-click menu, keys), `hover.ts` (picking,
     hover card, ghosts), `placing.ts`, `selectionEdits.ts`, `paintTools.ts` (Paint and Walls), `terrainTools.ts`,
     `setPieceTools.ts`, `paletteBuilder.ts`, `inspector.ts`, `entityInspector.ts`, `mapProperties.ts`, `topBar.ts`,
     `mapChecks.ts`, `mapSaving.ts`; plain helpers in `editorDom.ts` and `editorParts.ts`. Done mechanically (each
     member's `this.` rewritten to the part or `this.app`), so the code is the same code; `keymap.test.ts` now reads
     every MapMaker module for hand-matched keys.

## Phase 3: workflow
1. **Play from here.**
   - Start a local test match with you standing at the camera spot.
   - Esc returns to MapMaker at the same view, with undo history intact.
   - **As built** (`wip/mapmaker-p3a`): Shift+F5 and ▶ Here beside PLAY TEST (`EditorApp.playFromHere`). The spot is
     shared `editor/playFromHere.ts` (`playFromHereSpot`): the floor, roof, block top or ground straight under the
     camera (`restUnder` over the map's boxes, blocks and solid props, and `shownGround`), else the nearest such spot
     in rings of 0.5 m out to 4 m, with room for a standing player (no box between a step and 1.8 m up, the player's
     radius round) and ground no steeper than PLAYER.maxSlopeDegrees; refused with a reason (nothing below, no room,
     too steep, outside the boundary). The match: TestRequest/LocalMatchOptions `startAt`, `Match.startHere` (the
     player put there at once, out of any race car or drop plane, and any life before play begins starts there too;
     `beginPlay` clears it, so later lives use the spawn points); the client's first life takes the server's pitch
     (session.ts). The editor is only hidden while you play, so the view, selection and history are as they were.
     Unit tests `mapmakerWorkflow.test.ts`; e2e `editorWorkflowChecks` in `editorux`.
2. **A top-down plan view:** an overhead orthographic camera, level by level.
   - It shows tile outlines and icons for spawns, objectives and pickups.
   - It exports a PNG of the plan.
   - **As built** (`wip/mapmaker-p3a`): K and the top bar's Plan (`editor/planView.ts`, `PlanView`; the maths in shared
     `editor/planView.ts`: `planFrame`, `planToScreen` / `screenToPlan`, `planZoom` about the pointer, `planPan`,
     `planTiles`, `planMarkers`, unit-tested). The editor camera turns orthographic, straight down, north up, over
     the level the selector picks (Show all off while it's on); `scene.clipPlane` cuts at 0.6 of a level above the
     floor (the terrain's materials are exempt, so hills stay whole). Tile outlines and icons are a 2D canvas over the
     view (redrawn only when the frame, level, selection or document changes). Picking and dragging are the editor's
     own (the pointer's ray points straight down). Export PNG: the next frame without the editing aids, the icons
     over it, a key strip, downloaded as `<map>-<level>-plan.png`. Nothing is stored.
3. **Groups.**
   - Group a selection, then move, turn, mirror or duplicate it as one, and ungroup it.
   - Groups belong to one map. Set pieces are the shareable kind, and groups reuse their selection code.
   - **As built** (`wip/mapmaker-p3b`): `MapDocument.groups` (v31: id, optional name, 2+ member ids of the map's own
     tiles, entities and set-piece placements; one group a thing). `editor/groups.ts`: `groupCommand`,
     `ungroupCommand`, `renameGroupCommand` (setGroups, one undo step each); `withGroups` widens a selection to whole
     groups: MapMaker's `setSelection` runs every selection through it, as a set piece or moving build is picked whole,
     and Alt-click (`single`) picks one. So moving, turning, flipping (M: `flipCommand`, east ↔ west over its middle),
     duplicating (`withCopiedGroups`: the copies are a group) and deleting need no group code of their own.
     `withGroupsTidied` drops members an edit removes, in the same undo step (MapMaker's `run`). Shift-click on a
     selected group's member takes the group out. validateMap warns on a member that isn't in the map or is in two
     groups. Inspector: `editor/groupPanel.ts`.
4. **Copy and paste between maps:** a MapMaker clipboard in local storage. Pasted items get new IDs and are placed
   relative to the cursor.
   - **As built:** `editor/clipboard.ts`: `copySelection` (the things, the map's own set-piece definitions they use,
     whole groups, the source's grid and theme, an anchor: the middle of its cells on its lowest level),
     `parseClipboard`, `pasteCommand` (new ids through `editor/copyItems.ts` `freshCopies`, which keeps movers' blocks
     and portal pairs linked; the anchor on the cell under the pointer, on the level edited; one undo step).
     `pasteRefusal`: another cell size or level height is refused; another theme too while `PASTE_ACROSS_THEMES` is off
     (an owner's call: HANDOFF, Phase 3 part B). Client: `editor/clipboardStore.ts` (localStorage `tiletrigger.editor.clipboard`).
   - **As built, the owner's answer (2026-11-09, `wip/mapmaker-fixes2`):** `PASTE_ACROSS_THEMES` is on: a copy goes
     into a map of another theme, its pieces wearing that theme wherever they wore their old map's, their own paint
     kept (a surface painted by hand, a set piece's own role pack); `pasteNote` puts it in the toast. Unit test in
     `mapmakerEditing.test.ts`; e2e `editorground` → `editorPartBChecks` (pasted into a Factory map).
5. **Templates.** Start a new map from an official starter layout: arena, symmetric CTF, assault, open terrain.
   - **As built:** `maps/templates/<id>.json` (arena, ctf, assault, open_terrain), built in MapMaker (its tools in the
     plan view; CTF's east half made with Mirror…) and exported. They sit outside `maps/*.json`, so the map index, the
     menu, playlists and the content tools never see them. `editor/templates.ts` (`MAP_TEMPLATES`,
     `startFromTemplate`: a new id, name and dates); New map → Start from (`editor/templatePicker.ts`, each template its
     own chunk). `mapTemplates.test.ts`: each validates with no errors or warnings and every spawn and pickup reachable.
6. **Mirror for team maps.**
   - Mirror a selection or half the map across a line or a point.
   - Team things swap sides: spawns, flags, bases.
   - **As built:** `editor/mirror.ts`. `mirrorCommand` (a mirrored copy, or the selection flipped in place),
     `mirrorHalfCommand` (`mapHalf`: what lies wholly on one side; things on the line stay; refused while the other
     half has anything on it), `flipCommand`. Lines east ↔ west or north ↔ south, or a point (a half turn), snapped to
     a cell's middle or edge. Tiles: `tileMirrorTwin` finds the turn of a tile that is its mirror image (cells, ports,
     default walls, solid and floor boxes; a corridor with cover on one side is itself turned half round, a corner a
     quarter), and walls, glass and upper floors are carried over; a tile with none is refused across a line. Set
     pieces flip `mirror`. Things: positions, facings, offsets (movers, planes, ziplines) and a block's roll. In a copy,
     the map's first two teams swap (spawns, flags, team zones, doors, buttons, ziplines, team vehicles); Breakthrough
     spawn groups keep their side. Terrain and paths aren't mirrored (an owner's call: HANDOFF, Phase 3 part B). One undo step.
     Dialog: `editor/mirrorDialog.ts` (Shift+M). A unit test checks every mirrored tile's geometry is the mirror image.
   - **As built, the owner's answers (2026-11-09, `wip/mapmaker-fixes2`):** half the map brings its bot hints
     (`mirrorBotHint`: spot, facing, a jump's landing), team hints swapping sides with spawns; a hint on the far half
     counts as something there. The dialog's **Terrain and paths too** (half the map only; `mirrorHalfCommand`'s
     `ground`): `mirrorTerrainHalf` gives every vertex strictly on the far side the height at its mirrored point (on
     the triangles the terrain draws) and every cell there the paint and plant cover of the cell its mirrored middle
     lies in; paths wholly on the near half are copied (`mirrorPathCopy`: new ids; the track stays the map's one, so
     a copy is a road or route), and a path on the far half then counts as something there. One undo step. Unit tests
     in `mapmakerEditing.test.ts`; e2e `editorground` → `editorPartBChecks`.
7. **Note pins:** notes left on the map for its makers.
   - They show in MapMaker, never in play.
   - They are stored in the map as editor notes (a format bump).
   - **As built:** `MapDocument.editorNotes` (v31, with groups; a chained no-op migration from v30): id, position,
     text (1-500). `editor/notes.ts`: add, edit, move, delete (setNotes, one undo step each), `listNotes`. Neither
     notes nor groups are in the content hash (`canonicalMapJson`) or read by play. Client `editor/noteTool.ts`: pins
     drawn over the view (HTML, projected each frame), a click opens a pin's editor, the Note tool (J) pins a new note
     where you click and drags pins; Map properties → Notes lists them (go to, delete).
8. **The card-shot camera.**
   - Set the menu card shot from the current view, eye level by default.
   - Preview it in the card's frame.
   - **As built** (`wip/mapmaker-p3a`): Map properties → Card shot (`editor/cardShot.ts`; shared `editor/cardShot.ts`):
     Set card shot… (eye level on: `eyeLevel`, 1.7 m over `restUnder`, kept as you fly), Preview, Clear. The frame is
     16:9, centred on the camera's axis, and the camera's FOV over it is the card picture's (`cardViewFov`: 0.9 rad
     across the frame's height, as capture-map-shots.mjs renders 960×540). Saved as `metadata.cardCamera` (position,
     yaw, pitch; format v30, a no-op migration; left out of the content hash like the thumbnail camera) by
     `setCardCameraCommand`, one undo step. `capture-map-shots.mjs` takes the card camera first, then
     `thumbnailCamera`, then its automatic choice.
9. **Turning by mouse** (owner, 2026-11-07: "add to the mapmaker overhaul, it makes most sense").
   - **Today:** you turn things only by R / Shift+R, the right-click menu's Rotate and Rotate a little, the
     toolbar's rotate button, and the inspector's "Facing °" field. The gizmo's arrows only show the axes and can't
     be grabbed.
   - **Add a rotate ring** on the selection gizmo: drag it to turn the selection about its centre. It snaps by the
     selected thing's own step (`yawStep`: tiles, set pieces, zones and water 90°; objects and NPCs 90°; spawns 45°;
     props and vehicles 15°), with Shift for the finer step.
   - **Show the angle while dragging,** and let Esc cancel the drag. A drag is one undo step.
   - **Quick facings:** four buttons in the inspector (0°, 90°, 180°, 270°) set the facing in one click.
   - **As built** (`wip/mapmaker-p1b`): the ring (`editor/rotateRing.ts`, drawn by `EditorView.setRing` beside
     `setGizmo`) is a circle round the selection's centre, clear of what is selected (at least 2.2 m). The pointer
     grabs it within 12 px on screen; the status line says so. A drag measures the turn from where it was grabbed,
     snaps it with `ringStep` (the selection's own `yawStep`, Shift the fine one; the coarsest step of a mixed
     selection; tiles, set pieces, zones and water 90° always) and previews it (things turned, tiles and set pieces
     outlined where they'd land, red where they can't), the angle in a label by the pointer and spokes and an arc on
     the ring. Letting go runs `turnByCommand`, which is `rotateCommand` with an `angle` (new): one undo step, about
     the centre exactly as R. Esc (or leaving the window) cancels. Quick facings (`editor/quickFacings.ts`,
     `setFacingCommand`): a Face row of four buttons under Facing ° (things), and under Rotation (tiles, set pieces),
     the current one lit. Fixed on the way: `rotateCommand` with a negative quarter turn left tiles' rotation
     negative. Unit tests in `mapmakerTools.test.ts`; e2e `editorTurnChecks` in `editorux` (a prop and a spawn turned
     by dragging, Shift, Esc, undo, quick facings on a spawn and a tile).

## Phase 4: testing the map
1. **A bot test run from MapMaker.**
   - A headless bot match on the map, run in a worker for a few minutes.
   - Heatmaps afterwards: where bots went, got stuck, died, and where their routes failed.
   - It builds on Bot AI Phase A (the scorecard and the navigation audit, docs/BOT_AI_PLAN.md).
   - **As built** (`wip/mapmaker-p4`, 2026-11-09; no format change, nothing stored in the map): the top bar's **Bot
     test** opens the Test panel (`client/editor/mapTestPanel.ts`): mode (the map's playable modes), bots a team or
     in all (up to 32; 64 since `wip/mapmaker-fixes2`, owner 2026-11-09), 30 s to 5 min; a progress bar and Cancel (`Worker.terminate`). The run is
     `shared/editor/mapTest.ts` `BotTestRun`: the same Match `pnpm bot-report` plays (bots added as the server adds
     them, no limits), stepped 15 ticks at a time in a worker of its own (`mapTestWorker.ts` / `mapTestWorkerCore.ts`,
     split as the match worker is for Safari). Stuck recoveries and failed searches come through `bots/botTrace.ts`
     `BotTrace`, which bot-report now reads its own stuck spots and failed searches through, so both count the same.
     Heatmaps (`shared/editor/heatmap.ts`): sparse cells (2 m, up to 8 m on big maps) split into 2.5 m height bands so
     storeys stay apart, drawn by `mapTestOverlay.ts` as one mesh a layer of squares on the floors (went: blue to red;
     stuck magenta, died red, failed orange), each on its own box, in 3D and from above in the plan view. Summary
     (`editor/botTestSummary.ts`): kills (a minute), stuck recoveries, failed searches of all, the objective's first
     moments (flag, hill, bomb, hostage, sector, round), King of the Hill hill time. **Cost:** the editor's thread only
     posts the map and draws the result; the panel times MapMaker's frames during a run and shows the longest with the
     result. On this 4-core box at load 10-13: 75-100 ms of the worker's time a match second with 6-8 bots (a 5-minute
     run about 25-30 s), a navmesh build first (70 ms on Phase 0 Arena, 1.5 s on Diamond Park). e2e
     `editorenv` → `editorMapTestChecks`; unit `shared/test/mapTest.test.ts`.
2. **Sightlines and spawn exposure.**
   - For each spawn: how much can see it, and from how far.
   - Long sightlines drawn on the map.
   - Warnings for exposed spawns.
   - **As built** (`wip/mapmaker-p4`): an on-demand check (the panel's **Check spawns**), in the same kind of worker:
     too slow for every validation (Diamond Park 2.9 s: its navmesh, 400 places × 54 spawns of rays), and MapMaker
     already builds the navmesh on its own thread for the navigation audit. `shared/editor/spawnExposure.ts`: the
     places are the navmesh's main-area places (`NavWorld.mainPlaces`, plus points 3.5 m round each so small arenas
     have enough: `densePlaces`), at most 400; a place sees a spawn when `PhysicsWorld.lineOfSight` (the ray bots spot
     and aim along) runs clear from a 1.5 m eye to the spawned player's 1.2 m chest, 4-120 m away. Per spawn: the
     share of places that see it, nearest / median / furthest, its three longest lines. Long sightlines: pairs of
     places 50 m+ apart that see each other, longest first, 24 at most, one per view (ends within 12 m). Exposed
     (`EXPOSED_SHARE`, 0.5: the owner's call) spawns become `spawn.exposed` warnings in the validator's list while the
     map is the one checked. Labels by every spawn (`.ed-exposure-label`, the share and the furthest distance).
3. **Bot hints:** chokepoints, sniper and camp spots, staging spots, jump links. These are Bot AI Phase D's hints,
   placed here.
   - **As built (2026-11-09, `wip/mapmaker-bothints`, map format v33):**
     - the data: `botHints` (`map/schema.ts` `BotHint`: kind, position, yaw, radius, team, a jump's `to`), read through
       `map/botHints.ts` (`mapBotHints`; docs/BOTS.md, "Bot hints (map data)"); bots don't read them yet;
     - the commands (`editor/botHints.ts`: add, edit, move, delete; one `setBotHints` = one undo step);
     - the Bot hints tool (Y; the Entities tab's Bot hints group; `client/editor/botHintTool.ts`): icon pins over a
       canvas of radii, facings and jump arcs, in the 3D and plan views; the inspector edits the selected one;
     - checks (warnings): outside the boundary, a jump a player couldn't make (the movement numbers), duplicates
       (validateMap); off the navmesh (the navigation validator);
     - "What bots know": the computed vantage spots and parkour links, read-only, from `validateMapNavigation`'s
       `computed` (worked out with the navigation check, only while it is on);
     - unit `botHints.test.ts`; e2e `editorux` → `editorBotHintChecks`.

## Phase 5: time of day and weather (map data, a format bump)
1. **Time of day:** a sun time per map (sun angle, light colour, sky blend) between the existing sky presets.
   - It is fixed for the match, so the shadow cache (perf round 2) stays valid.
2. **Weather:** rain, snow, wind, fog banks, with their sounds.
   - Phone tiers: Low draws no particles, only the mist.
   - It is a map setting the host may override.
   - Its effect on play is kept small: what you can see, through fog.
- **As built (2026-11-09, `wip/mapmaker-p5`, map format v34):**
  - **time of day:** `MapDocument.timeOfDay` (hours 0-24; absent: the sky's own look, as before). `shared/map/timeOfDay.ts`
    `sunAt`: the sun's arc (east at 06:00, south at noon at 62°, west at 18:00; the moon by night, west at dusk to east
    at dawn, never under 6°), the light (hemisphere, sun, colour), the haze colours and the sky picture blended between
    key times (night, dusk, sunrise, the map's own day sky, sunset, dusk, night; a grey day sky keeps its own picture at
    sunrise and sunset). `client/backdrop.ts` draws the blend (a second sky box faded over the first) and sets the sun
    once when the map is built, so the shadow cache stays valid; `previewTime` is MapMaker's live preview;
  - **weather:** `MapDocument.weather` (`fall` none/rain/snow, `amount`, `wind`, `fog`, 0-1; `shared/map/weather.ts`).
    `client/weatherVisuals.ts`: the fall is one mesh of quads placed by the vertex shader round the camera (wrapped in
    a 36 m box; one draw), fog banks a second mesh of large soft sprites; the haze thickened by `weatherFogDensity`
    (fog 0.5: about 360 m of sight; 1: 180 m), on every tier. Low draws no particles (`WEATHER_PARTICLES` low 0,
    medium 2,500, high 6,000 at full amount). Under a roof (a ray up from the camera, four times a second) the fall
    fades out. Sounds: `weather.rain` and `weather.wind`, synth recipes `rain` and `wind` (`game/weatherAudio.ts`,
    docs/AUDIO.md). No lightning;
  - **the host's override:** `MatchRules.weather` (`WEATHER_CHOICES`: clear, rain, storm, snow, blizzard, fog;
    `matchWeather`): Match setup's Advanced rules (`MatchSetup.weather`) and the Host tab (`HostRulesPatch.weather`,
    saved for the next match like the score limit; the weather never changes mid-match);
  - **MapMaker:** Map properties → Time of day & weather (`client/editor/skyWeatherSection.ts`; the commands
    `setTimeOfDay` and `setWeather`, `shared/editor/skyWeather.ts`): the sliders preview live (`EditorView.previewSky`)
    and make one undo step when let go;
  - **tests:** unit `shared/test/timeOfDayWeather.test.ts` (the sun maths, v33 → v34, the settings, the host
    override), `client/test/weatherAudio.test.ts`; e2e `editorenv` → `editorSkyWeatherChecks` (the controls, the live
    preview, TEST starts with the map's weather), `flashing` → the `rain` and `snow` moments.

## Phase 6: a guided first-time tour
A short, skippable, interactive tour, remembered once done: place a room, a spawn and a pickup, then test it. It comes
last, once the interface has settled.
- **As built (2026-11-10, `wip/mapmaker-p6`, no format change):** six cards: a welcome, Place a room, Add a spawn, Add
  a pickup, Try it out (▶ Here or ▶ PLAY TEST), and a closing card. Each step lights its mode tab until you're in the
  mode, then its palette card (or the palette tab, folded group or palette toggle hiding it), and moves on from the
  edit history (`HistoryChange` now marks undos, which never count) or the test starting, never a timer. Skip or Esc
  ends it; done or skipped is remembered (`tiletrigger.editor.tour`); the `?` key list's **Take the tour** and the tool bar's **Help** button restart it (owner, 2026-11-10: 1b).
  Not in `?test=1` unless `&tour=1`. Rules shared `editor/tour.ts`; card `client/editor/tour.ts`; unit
  `mapmakerTour.test.ts`; e2e `editorux` → `editorTourChecks`. BUILDING_KIT.md "MapMaker's first-time tour".

## Also in this lane: the Iron Coast job's editor half
- **As built (2026-11-09, `wip/mapmaker-terrain`, map format v32):**
  - the terrain cap raised to 321 vertices a side (`MAX_TERRAIN_VERTS`; new terrains and height-grid imports keep
    `DEFAULT_TERRAIN_VERTS` = 161), the file's terrain grids a row to a line;
  - **Terrain → Change grid…** (`shared/editor/changeGrid.ts`, `client/editor/changeGridDialog.ts`): one command, one
    undo step, a preview of vertices, triangles and the file against its budget;
  - the **coast** border side (`shared/map/borderCoast.ts`, `client/borderCoast.ts`), per side in Sky → Border;
  - e2e `editorground` → `editorTerrainGridChecks`; unit `terrainGrid.test.ts`, `borderCoast.test.ts`.
  - **As built, the owner's answer (2026-11-09, `wip/mapmaker-fixes2`):** plants on a grid finer than 2 m grow as many
    to the square metre as a 2.5 m grid (`terrain.ts` `plantShare`, `FINE_GRID_PLANTS_AS`; was 2 m).

### Environment Phase 3's MapMaker tools (lane item, owner 2026-11-08)
- **As built (2026-11-09, `wip/mapmaker-env3`, no format change):** the Nature tab's Environment group (Trees, Plants,
  Ground cover, Rocks, Boulders, Cliffs of our species; single placement is the prop tool with surface snap and
  Randomise), the Environment brush (paint / erase, density, radius, seed, size and turn, per-species weights and
  variants, four presets, slope / altitude / material filters, keep-clear of spawns, routes and objectives with a
  confirmation to turn it off or to place a blocker there by hand), Show what blocks, the environment budget in the
  pane and as the brush's stop. Logic `shared/editor/envBrush.ts`, UI `client/editor/envTools.ts`; unit
  `envBrush.test.ts`, e2e `editorenv` → `editorEnvironmentChecks`. Docs: SCENERY.md "Environment group and brush".
- **As built, the owner's answer (2026-11-09, `wip/mapmaker-fixes2`):** the old Scatter Brush sets are retired from
  the palette (its group, the `scatter` tool and its slider); N takes up the Environment brush (`envBrush` in
  `EDITOR_KEYS`). No shipped map or test needed them: maps store the plants as props; the shared
  `scatterProps` stays for unit tests that want a patch of plants. e2e: the rock and forest checks in `editorux` and
  `scenery` paint with the Environment brush.
- **Race wording (same branch):** the race layer reads track / NPC traffic; Map properties drops Race
  (`shared/editor/mapModes.ts`).

## MapMaker fixes 2 (2026-11-09, `wip/mapmaker-fixes2`): bugs found building The Spillway, tests, the top bar
- **The inspector dropped the first edit after a placement.** Cause: a placement selects the new thing (the
  inspector is built) and changes the map (built again on the next frame, `EditorApp.refresh`); a value typed into
  the first build's field before that frame went with the field (fields commit on `change`). Fix:
  `client/editor/inspectorKeep.ts` `rebuildKeepingEdit`: every rebuild puts the field being typed in back (the same
  field by place and kind gets the focus, the typed value and the caret, when it still shows the value the typing
  started from). e2e `editorux` → `editorInspectorKeepChecks` (fails without the fix: the focus and value are gone).
  Since 2026-12-26 (TAB-NEXT-FIELD) it keeps the rest too, in every panel with fields (inspector, Map settings, Sky,
  Paths, Environment brush, Ground rules, Logic, Tile View). Saving a value builds the panel again a frame later, when
  Tab or the pointer is already at the next field or button, and what was going on there went with the old panel: the
  next field's focus (what was typed next went to the map: Backspace deleted the thing), a press held longer than a
  frame (a browser sends no click for a button that is gone), an opened list. Three browser rules it goes by: a focused
  field half typed says `change` as it is taken out of the page (silenced: "1" was saved of a "12"); a value put into a
  field by script is never committed when the field is left (so it is typed again: `execCommand('insertText')`); a list
  opened by script as the button goes up shuts again (50 ms later it stays). Ctrl+Z in a field with nothing typed in it
  is the map's. e2e `editorux` → `editorTypedAcrossChecks` (ten checks, each failing without the fix).
- **Stair feet.** `settle.ts` `terrainUnderFloors` (worked out, never stored) also brings ground a little under a
  step (a solid no taller than `PLAYER.maxStepHeight`) up to 2 cm under its base within one grid spacing; a floor's
  edge there stays 2 cm (not 5) under its top. Idempotent (a second pass changes nothing), checked on every shipped
  map. bot-report (sunken_kingdom, glacier_line, fogbound; TDM, seeds 1-2, 120 s): stuck 42 → 25 a match.
- **Lowering deeper than 3 m: not in general** (measured: it would carve six shipped maps, up to 27 m; BUILDING_KIT
  "Ground and floors"). Instead **Cut ground to floors** (selection menu; `shared/editor/groundCut.ts`): the map's own
  ground lowered under the selected floors, any depth, one undo step. Unit tests in `terrainFloors.test.ts`.
- **`editorux` split** into `editorux`, `editorpieces`, `editortools` and `editorenv` (e2e/flowMap.mjs
  `EDITOR_UX_FLOWS`), every check kept in its order.
- **The top bar** fits Export, Import and Publish at 1400 px again (editor.css).

### Map follow-ups: tile options (Sandfall, owner 2026-11-09)
- **As built (2026-11-09, `wip/mapmaker-sandfall`, no format change):** a tile option is a tile of its own
  (`content/tiles/core.json` `optionOf: { tile, option }`, `TileDefinition.optionOf`, checked by tools/content/tiles.mjs:
  same cells and ports as the plain tile, one tile per option). The first: **Side walls** on the four Vaulted Tunnels
  (`core.tunnel_vault*_walled`): the masonry capped by a kerb 0.25 m under the level above, the passage's floor inset
  0.3 m from the closed sides and a buried floor inside each wall, so `terrainUnderFloors` keeps the ground on the
  closed sides at the kerb instead of pulling it down to the passage. The palette lists only the plain tile; the tile
  inspector's **Options** checkbox swaps them for one tile or several (`shared/editor/tileVariants.ts`
  `setTileOptionCommand`, one undo step; UI `client/editor/tileOptionPanel.ts`). Unit `tileVariants.test.ts` (swap,
  undo, several, the ground kept at the kerb, no earth in any walled tunnel's passage in any turn); e2e `editorux` →
  `editorTileOptionChecks`.

## Order
- **After set pieces part 2.** Both touch the palette, the ghost and selection, and set pieces give groups their
  machinery.
- **In the agreed queue:** after the showpiece maps, Environment Phase 2 and the tiers (HANDOFF "Owner-approved
  order"), then community maps.
- **Phase 1 can move earlier** if the owner wants the quick wins sooner.
