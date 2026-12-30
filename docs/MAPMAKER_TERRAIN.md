# MapMaker's terrain: the second track (spec, 2026-12-12)

QUEUE plan item 3b, phase 5 "Terrain, as the Ground workspace". The owner, 2026-12-12: **"run terrain as a second track"** (docs/MAP_REWORK.md 2.4): terrain no longer waits last in lane A's line, it runs beside the building blocks.

**A spec to read, with the first slice built** (T1's first landing, `wip/terrain-1`, 2026-12-12: section 3, T1). Section 6 has seven questions, each with a recommendation (★); the owner answered them on 2026-12-12 ("1c, the rest as recommended": section 6), so T1's Flatten stays as landed, with no one-pass Flatten. What the phase was planned to hold is the owner's decision of 2026-12-02 (docs/MAPMAKER_PARTS.md: "one Ground workspace and brush ring (size, strength, falloff; Alt picks), flatten without the lip, ramp, terrace, erosion, noise stamps, slope clamp, storey plateau; auto-paint rules saved with the map; rivers that carve their bed and lakes to a height"; decision 11, "terrain overhaul without caves").

## In short

- **Six slices, one landing each**, in the order the maps need them: T1 the brush ring and brushes that do what they show, T2 ramps and plateaus, T3 auto-paint rules, T4 lakes to a height, T5 rivers along a path, T6 the Ground workspace. Terraces, erosion, noise stamps and the slope clamp come after.
- **T1 and T2 need no map format number** and touch almost none of lane A's files, so they can start at once. **T2 is built** (`wip/terrain-2`, 2026-12-13: the Ramp and Plateau tools). **T3 is built** (`wip/terrain-3`, 2026-12-13: auto-paint rules, map format v70). **T4 is built** (`wip/terrain-4`, 2026-12-13: lakes to a height, map format v71). **T1's first landing is built** (`wip/terrain-1`, 2026-12-12): Falloff, the ring that shows the brush, Alt picks, every brush without the browser, and a Flatten that ends exactly on its height. T3 to T5 each add a little to the map format (numbers claimed in HANDOFF first).
- **Everything grows a tool we have**: the sculpt brushes (`applyBrush`), Fit ground, the Paths tool that already lays roads into the ground, the water entity. Nothing new stands beside an old tool left derelict.
- **T6 is the only slice that meets lane A's files** (the workspace bar). It goes last, or with the other workspace moves if the owner takes that step of the fast track.

## 1. What exists today

(As it stood on 2026-12-12 before T1. T1's first landing changes four of these lines: the fixed falloff, the creeping Flatten's shortfall, the ring, and Flatten being the only brush without the browser: section 3, T1.)

- **One height grid a map**: up to 321 × 321 points in the format, 161 × 161 at 2 m (320 m) in the budget (docs/MAP_BUDGETS.md); heights in whole centimetres; one ground per cell out of at most 16 a map; a plant level per cell. No chunks, no levels of detail, no blend layers (`packages/shared/src/map/schema.ts` `Terrain`, `map/terrain.ts`). Map format 67 today.
- **Seven brushes**: raise, lower, smooth, flatten, roughen, ground paint, plants (`terrain.ts` `applyBrush`). Size 2 to 40 m, strength 5 to 100 %. The falloff is fixed: full strength only at the very centre, fading to nothing at the edge.
- **Flatten creeps.** It moves the ground toward the height a little each frame, weighted by that falloff, so a flattened spot is a shallow dish with a soft rim, and two spots side by side leave a ditch (docs/BUILDING_KIT.md: "hold the brush on each spot; two flattened areas side by side need to overlap or a ditch stays between them"). This is read here as "the lip" (question 1).
- **The ring** shows the size, half the size and a tick, whatever the brush does (`editorView.ts`).
- **Whole-map tools**: Paint steep slopes as rock (over 35 degrees, once, no saved rule), Smooth all, Change grid, Resize, Mirror, the owner's height-grid import.
- **Fit ground** levels the ground under a selection or a path and banks it out 2 m for each metre up or down (`shared/editor/groundFit.ts`); structures seat themselves the same way (`map/structureGround.ts`). Dig Basement and tunnels cut the ground at load and are never stored.
- **Roads shape the ground already.** A path with a road look is laid into the terrain at load: levelled across its width, shoulders blended, its ground painted, plants cleared (`map/paths.ts` `layPathsIntoTerrain`). Never stored. Walks are laid first, then roads (5 m and wider), then streets (asphalt, the track), and of a kind the one that ends on another before that one, whatever their order in the map (2026-12-25): the one that goes on keeps its own height and the other comes to it. Rivers keep their turn.
- **Roads and paths that meet are joined** (2026-12-25, `packages/shared/src/map/pathJoins.ts`; the rule in drawings: docs/design/2026-12-24-path-junctions). It is worked out from the paths as they lie; nothing of it is in the map file.
  - An open end by another path's side opens into it: it stops along that one's edge, both at one height, its corners rounded. Two that cross do the same: the greater goes on (street or track, then road, then walk; of a kind the later in the map's list).
  - Two ends by one another are drawn as one path that bends there, or three as one fork. Of unlike ones the lesser comes in at the greater's edge, or runs on from its end where they lie nearly in line.
  - An end is joined within **1 m** of the other's edge, or within half its own width where that is more. **To keep a gap** (before a door, a parking bay), leave more than that. In the Paths tool a white ring shows where an end is joined, and the end goes right there when it is let go; with Alt held it stays under the pointer, and while the ring shows it is still drawn joined.
  - A path more than 2 m over or under the other (on a bridge), and one that is in a tunnel there, have nothing to do with it.
- **What is drawn on the ground follows it between its own points** (2026-12-22, `packages/client/src/ribbonTriangles.ts`): the ground folds along its grid's rows and columns and each cell's diagonal; a walk's or a road's flat triangle let it through where it folded up. A triangle the ground bends under by more than 1 cm is cut along those folds, and its neighbours take the same corners, so no gap opens. On even ground nothing changes. MapMaker lays a walk again in place when an edit moves the ground under it.
- **Water is a box**: an axis-aligned volume of water, lava, acid or swamp that the mapper sinks into a pit by hand (25 map files place them). Swimming, floating and deadly liquids work on boxes (`sim/liquids.ts`, `sim/movement.ts`). No river, no lake that follows the shore.
- **Without the browser** only Flatten can be run (`shared/editor/mapActions.ts`); the other brushes, ground paint, plants, Fit ground and water have no action.
- **A stroke redraws the whole terrain every frame** (measured 2026-12-12, section 3a: the redraw is 85 to 96 % of the frame; copying the height grid is under a millisecond), and undo keeps whole grids (`buildTerrain`, `applyBrush`, the `setTerrain` command).
- **Where it lives**: the Environment workspace's Terrain tab, beside Paint, Nature and Sky; roads in their own Paths workspace. Plants can be placed from four places, ground paint from three (docs/EXPERIENCE_REVIEW.md 3.6).

## 2. What the maps need from it

- **29 of the 67 live maps have no terrain at all**, among them Vinefall Sanctum, Qasr Medina and Market Town in the first two waves. Giving a map its ground starts with plateaus under what is built.
- **The pilot, Cradle of Idols**: 111 × 111 points with about 60 m of relief. Temple platforms want plateaus at storey heights, the climbs want ramps bots can take, the cliffs want rock by rule.
- **Sunken Kingdom**: tiers 8 m apart and a flooded city: plateaus, and a lake to a height.
- **The Jade Empire shows waterfalls**, Dustwater sits in a canyon, Frost Basin is ice: rivers and the terrain maps of wave 4.

So the order is brushes, then shapes, then paint, then water.

## 3. The slices

Sizes as QUEUE: S one small landing, M one landing with real design, L several.

### T1 The ring, and brushes that do what they show (S-M, no format number)

- **Falloff is a setting** (hard to soft; fully soft is today's brush, so old strokes come out the same). The ring draws the full-strength core and the outer edge.
- **Flatten reaches its height**: across the core the ground is set to the height in one pass, and the edge is a bank (Fit ground's 2 m for each metre), not a rim. Two spots side by side leave no ditch.
- **Alt picks**: Alt-click takes the height under the pointer into "Flatten to", and the ground under it for Paint.
- **Every brush runs without the browser** (raise, lower, smooth, roughen, paint, plants beside flatten), so tests and agents can shape ground.
- **A stroke works on the patch it touches**, for the frame step and for undo, measured on the largest terrain before and after. It also keeps the brushes ready for terrain in tiles (docs/TECH_ROADMAP.md).
- Checks: fully soft equals today's output; a hard flatten is exact across its core; two adjacent spots leave no ditch; the actions' tests; the sculpt check in the `canyon` flow; pictures of the ring.

**Built: T1's first landing (`wip/terrain-1`, 2026-12-12; no format number, no map file touched).** It holds what needs no answer from the owner:

- **Falloff.** The Terrain tab has a Falloff slider under Strength, Soft (100 %) to Hard (0 %), for the five sculpt brushes. Soft is the brush as it was, to the last bit (`brushWeight` in `map/terrain.ts`; a test pins it), so nothing sculpts differently until the slider is moved. Hard is full strength right out to the edge: a Raise makes a mesa, a Lower a pit with straight sides. Between, a full-strength core of (1 - falloff) x the size with the fade round it. Ground paint and plants cover their whole size as before.
- **The ring shows the brush.** Its edge is where the brush reaches and the tick its middle (as before). A sculpt brush adds a dashed circle where its strength is half (at half the size for a soft brush, where the old inner circle was) and, once it is harder, a solid circle round the full-strength core. Ground paint, plants and the scatter brush show the edge alone: the old half-size circle meant nothing for them. The status line adds "falloff 50%" or "falloff hard".
- **Alt picks.** Alt-click with a sculpt brush takes the height under the pointer into "Flatten to" (to the centimetre, no stroke, nothing to undo); with Ground paint it takes the ground there (the base where nothing is painted; a road's ground on a road, since it reads the ground as shown); with Plants the cover. The hint, the Flatten to tooltip and Ground paint's card say so.
- **Every brush without the browser.** `MapActions.brush(brush, x, z, { radius, holdMs, strength, falloff, y, ground, level, seed })` presses, holds and lets go as MapMaker steps a held brush (the per-frame strength is now one shared function, `brushStepStrength`, that MapMaker calls too); `flatten` is that brush with its height typed, with the same numbers as before. Step ops `raise`, `lower`, `smooth`, `roughen`, `groundpaint` and `plants` beside `flatten` (docs/MAPMAKER_BUILD_TOOL.md section 10). It refuses as the tab does: no terrain, a ground that is no ground, no room for a seventeenth ground.
- **Flatten reaches the height it is given** (a defect found while building; the rounding only, not question 1's change). Heights are whole centimetres and a held brush moves the ground a little each frame, so a frame's step under half a centimetre was rounded away. Flatten therefore stopped short: at the default Strength (50 %) on a 60 Hz screen 7 cm short in the middle and 14 cm short half way out (3 and 7 cm at 30 frames a second, 14 and 29 cm at 120), so a pad flattened from below and ground flattened from above to "the same height" met at a step. A low Strength did little or nothing on a fast screen (at 5 % and 120 frames a second Raise and Lower moved no ground at all). A stroke now keeps each point's fraction from frame to frame (`BrushStroke.carry`), in MapMaker and without the browser: Flatten held long enough ends exactly on its height (about a second and a half at the default Strength), every Strength moves the ground at its rate, and the brush keeps its shape out to its edge. One application of a brush without the fractions is unchanged.
- **No empty undo steps.** A sculpt stroke that moved nothing (off the terrain's edge, smoothing flat ground) used to leave an undo step that did nothing; now it leaves none.
- Checks: `packages/shared/test/terrain.test.ts` (soft equals the old brush exactly; hard and half; the ring's marks; what Alt takes; Flatten's shortfall before and its exact height after, at 30, 60 and 120 frames a second) and `mapActions.test.ts` (each brush held, its history labels, the refusals, the step ops; the nine step lists replayed against the maps the browser made still match); the `canyon` flow's sculpt check (the ring by falloff, Alt-click takes the height with no stroke, a hard Raise lifts everything inside it alike and nothing outside, Alt-click takes the ground). Pictures looked at: the ring soft, half and hard from the usual view and from above, on flat ground and draped over a hill and a mesa.

**Still open in T1 (a second landing, T1b):**

- **Flatten in one pass with a banked edge: not wanted** (owner, 2026-12-12, answer 1c: the step was the lip; the fix and the hard Falloff are enough).
- **A stroke on the patch it touches: built** (T1b, `wip/terrain-1b`, 2026-12-13). Not tiles: the terrain stays one mesh a ground (tiles would add draw calls in the game, against its budgets). MapMaker's stroke preview now moves the changed vertices and their normals in the meshes it has (`MapStyler.patchTerrainHeights`, on in MapMaker only with `terrainKeep`), and sends the graphics card only that run of vertices; the soft paint borders move with them. The result is the mesh a full build makes, to the bit (unit test). It builds in full, as before, when anything but heights changed (ground paint, the grid) or the brush is over a cell a buried tunnel cuts. (Since 2026-12-22 every edit redraws the ground this way, not only a stroke, and a cell a tunnel or a basement cuts is taken out of the meshes and its left-over ground drawn beside them, so a stroke over a tunnel is a patch too: docs/perf/2026-12-22-mapmaker-save.md.) (Since 2026-12-23 a ground the map had none of, as the rock on the slopes of the first deep dig or a new paint's first stroke, leaves no hole to the sky while its pictures load: until it can be drawn, a double of its mesh on the same vertices wears the look that lay there, `standIn` in mapMeshes.ts; `terrainDraw.test.ts`.) The game's drawing is untouched. A stroke's frame, same container and measure as 3a: a new 320 m map 0.9 ms (was 7 to 10), Iron Coast 3.7 to 4.2 (was 53 to 62), Sandfall Colosseum 3.8 with an 8 m brush (was 27 to 34) and still about 24 with a 40 m brush, which reaches its tunnels. What is left of a frame is mostly keeping the ground under floors (`groundShownFor`).
- **Undo by patch: built** (`wip/terrain-undo-patch`, 2026-12-15; owner: "start undo by patch once the water moment lands"). A step used to keep the whole terrain on both of its sides (the documents before and after, and the command's own two terrains), so every stroke kept another copy of the height grid, up to 500 of them. The history (`EditHistory`, shared editor/commands.ts) now keeps, for a terrain change that leaves the grid's size alone, only the rectangle of heights, painted cells and plant cover that changed, before and after, and its documents without their terrain; undo and redo write the rectangle back into the terrain as it is. Nothing outside the history changed: tools still give whole `setTerrain` commands, and `onChange` still gets them (built again on undo and redo, so the view's redraw, the budget bar and the step lists read what they always read). A change of the grid's size, or to or from no terrain, is kept whole as before. The patch is made from the document's own terrain, not the command's `before`; a 0 that became -0 counts as changed, so the very numbers come back. Measured on Iron Coast (305 × 257 vertices), 500 strokes of an 8 m Raise dragged 15 m: the history's memory **287.5 MB before, 3.4 MB now** (198 000 numbers kept against 39 million); an undo 0.27 ms (it copies the grid once to write the rectangle in; it was a pointer swap). One difference a caller can see: after an undo the terrain is an equal object, not the same one as before the stroke. Checks: `packages/shared/test/undoByPatch.test.ts` (40 mixed steps of sculpting, slope paint, plants, a resize, joined batches and other edits undone and redone to the exact documents, key order included; a drag's joined stroke; `onChange`'s whole commands; a stale `before`; 100 strokes on a 321 × 321 ground keep at most 338 numbers each).

### 3a. What a frame of a stroke costs (measured 2026-12-12, T1)

A held Raise stepped 41 times in MapMaker on the built game, in the cloud container (software drawing, so the times are long; the shares are what counts). Milliseconds a frame:

| Map | Grid | Whole frame | Redrawing the terrain | Ground under floors | The brush itself | Hover and ring |
|---|---|---|---|---|---|---|
| New map, 320 m | 161 × 161 at 2 m | 6.9 to 10.7 | 6.3 to 9.3 | 0.1 to 0.4 | 0.1 to 0.6 | 0.3 to 0.5 |
| Sandfall Colosseum | 161 × 161 at 2 m | 27 to 34 | 24 to 30 | 2.5 to 3.3 | 0.1 | 0.4 to 0.5 |
| Iron Coast (the largest in the suite) | 305 × 257 at 1.25 m | 53 to 62 | 50 to 60 | 1.3 to 1.7 | 0.2 to 0.3 | 0.5 |

- **The redraw is the cost, not the brush.** 85 to 96 % of a stroke's frame is `buildTerrain` (`packages/client/src/mapMeshes.ts`) throwing every terrain mesh away and making them all again, whatever the brush's size (2 m or 40 m: the same). Copying the height grid, which section 1 names, is under a millisecond even on Iron Coast.
- **It grows with the map, not the stroke:** three times the points, six to eight times the redraw; Sandfall costs three times a bare map of the same grid (more grounds, so more meshes and borders).
- **Undo** keeps one new height grid a stroke: about 26,000 numbers on a 161 × 161 terrain, 78,000 on Iron Coast, up to 500 steps deep.
- **So T1b's patch work is the redraw first:** draw the terrain in tiles and remake only the tiles a stroke touched (and their neighbours' edges, for the normals), then undo by patch. It is the same step the roadmap's terrain in tiles needs (docs/TECH_ROADMAP.md), in the file the game draws its ground with, so it gets its own landing with the perf flows and pictures at every level of detail; the brushes' own code needs no change for it.

### T2 Ramps and plateaus (M, no format number)

- **Ramp**: press at the foot, drag to the top. A straight grade between the two heights, as wide as the brush, banked into the ground. While dragging, its card shows length, rise and slope, and says whether players, bots and vehicles can take it (the sim's own limits).
- **Plateau**: a level pad at a storey height. It snaps to the bay grid in plan and to storey levels in height, and banks out like Fit ground. It is the building site made before the building (Fit ground stays for after).
- Both as actions without the browser.
- Checks: bots path up a ramp at the limit and not beyond it; a plateau is exact and its bank stays inside the blend; an e2e check; pictures.

**Built (`wip/terrain-2`, 2026-12-13, on `wip/terrain-1b`).** Two tools at the end of the Terrain tab's brush row.
- **Ramp**: press at the foot, drag to the top, let go. A straight grade from the foot's height to the top's, as wide as the ring (twice the Radius slider), banked 6 m into the ground at its sides and ends. The line under the view says length, rise and slope while dragging, and "players and bots can walk it", "players can walk it, bots may find no way up (over 36°): make it longer" or "too steep to walk (over 50°): make it longer" (`rampWalkVerdict`). 50° is the player's limit. The bots' is lower: their navmesh takes no place where the ground rises more than a step (30 cm) over two of its cells (40 cm), 36.9° straight along the map's grid and up to 46° across it, so 36° is what they are sure to walk (`BOT_SLOPE_DEGREES`, measured on the navmesh in `groundShapes.test.ts`; until 2026-12-22 the line promised bots 50° too).
- **Plateau**: drag a rectangle. Its edges go to bay lines (4 m), at least one bay; its height is the storey level (4 m steps) nearest the ground at the first corner, or the height typed in the Flatten height box. The line says size, height, level and how many points go up or down.
- Each is one undo step. Props standing on the ground they move are bedded again, as Fit ground does.
- Without the browser: `MapActions.ramp({from, to, width, fromY?, toY?, blend?})`, `MapActions.plateau({from, to, y?, snap?, blend?})`, and the step ops `ramp` and `plateau` (docs/MAPMAKER_BUILD_TOOL.md). `rampInfo` and `plateauInfo` give the numbers without changing the map.
- Checks: `packages/shared/test/groundShapes.test.ts` (the grade, landings and banks; refusals; bots find no path to a sheer mesa, find one with a walkable ramp and none with a 56° one; the plateau's snapping and level); three checks in the e2e flow `canyon`; pictures.
- **The verdict for vehicles: built** (`wip/terrain-ramp-vehicles`, 2026-12-15; owner: "start the vehicle verdict for ramps after the Lake card"). The sim has no slope limit for vehicles (they climb by their driving model), so the limits were measured: each ground vehicle and hovercraft driven in the sim up a straight terrain ramp 30 m along the ground, full throttle from a standstill at its foot, 25 s to reach the top. **The Troop Buggy (the rigid body on wheels) climbs 39° and not 40°; the other nine climb 64° and not 66°.** MapMaker uses those less a margin (`VEHICLE_CLIMB_DEGREES` in shared sim/mountSlopes.ts: 37° and 60°). The Ramp's line under the view now ends "vehicles can drive it", "too steep for the Troop Buggy (over 37°), other vehicles can drive it" or "too steep for vehicles (over 60°)" (`rampVehicleVerdict`; `RampInfo.vehiclesStopped`, `noVehicles`), and the `ramp` step's log says so when a vehicle is stopped. Flyers and turrets are left out. Checks: `mountSlopes.test.ts` drives all ten up their number and fails each a few degrees past its measured limit (about 35 s), so a change to driving that moves a limit shows; the e2e flow `canyon` reads the verdict in the Ramp's line. With a run-up the buggy takes a degree or so more; the verdict is the standstill's. No card: the numbers are in the line under the view.

### T3 Auto-paint rules, saved with the map (M, a format number)

- **Rules in order** on the terrain: where (a slope range, a height range) gets which ground, and optionally which plant level. "Paint steep slopes as rock" becomes the first rule of a starter set; each ground theme brings its set, so a new map looks right from its first hill.
- **It follows sculpting**: with Auto-paint on, the cells a stroke touched are repainted as it ends, so a cliff turns to rock as it is raised. "Repaint the map" runs the rules everywhere.
- **Hand paint stays** (question 2): rules repaint only the base and the grounds some rule paints. A ground no rule owns (a courtyard, a road) is never repainted. No per-cell lock in the map.
- Format: one optional list on the terrain, old maps unchanged.
- Checks: the rules' unit tests, the migration, an action, an e2e check in `editorenv`.

**Built (`wip/terrain-3`, 2026-12-13, on `wip/terrain-2`; map format v71).** An Auto-paint section in the Terrain tab, under Ground paint.
- **A rule** is a ground (the base, or any ground material), a slope range in degrees, a height range in metres and, if wanted, a plant level. A blank range means any. The list is in order: **the first rule a cell fits paints it**. At most 8 rules a terrain.
- **What the rules own:** the base and every ground some rule paints. A cell in one of those that fits no rule goes back to the base (a cliff levelled away turns to grass again). A cell hand-painted in a ground no rule uses (a courtyard, a road) is never repainted (the owner's answer 2a). So ground painted by hand in a rule's own ground (rock on a flat, with a rock rule) is the rules' to repaint.
- **Paint as I sculpt** (a tick, on; kept for the session, not saved): when an edit moves the ground (a sculpt brush, a ramp, a plateau, Smooth all, Fit ground), the cells it moved and their neighbours are repainted as it ends, in the same undo step. **Repaint the map** runs the rules on every cell.
- **Starter set:** a new terrain (a new map, Create terrain) starts with its Ground theme's set: slopes of 35° and over as rock, bare of plants (gravel where rock is the theme's base, shingle on Rocky). The Starter set button puts it back and repaints. It replaces the button "Paint steep slopes as rock", which is gone; old maps have no rules until one is added.
- **Plants:** a rule with a plant level sets it on the cells it paints. A cell that goes back to the base keeps the plant level it had.
- **Format v71:** the terrain's optional `paintRules`; older maps load unchanged (identity step). Only MapMaker runs rules; the game reads painted cells as before.
- Without the browser: `MapActions.paintRules(rules | 'starter', repaint?)`, `MapActions.repaint()`, the flag `autoPaint`, and the step ops `paintrules` and `repaint` (docs/MAPMAKER_BUILD_TOOL.md). Code: `packages/shared/src/map/terrainRules.ts`.
- Checks: `packages/shared/test/terrainRules.test.ts` (order, slope, height, plants; hand paint kept, rock given back to the base; a sculpt repaints only where it moved; the starter sets; saved and loaded, a v69 map unchanged, a bad rule refused; the actions and step ops); a check in the e2e flow `canyon` (it already holds a brush on a new terrain; `editorenv` has no sculpting); pictures.
- **Not built:** a rule by distance to water (sand at the water's edge) waits for T4's lakes; changing the Ground theme does not swap the starter set; a rule's own picture in the list.

### T4 Lakes to a height (S-M, a format number)

- **Click in a basin, set the level**: the water fills the ground below that level outward from the click until it meets higher ground. The shore follows the terrain; raise the level and it spreads. A problem pin if it would run off the edge of the terrain.
- Worked out at load from the click point and the level, never stored, like roads and ground cuts.
- Swimming, floating and deadly liquids work as on boxes; the lake draws with today's shore foam.
- Boxes stay for pools, harbours, tanks and water indoors.

**Built (`wip/terrain-4`, 2026-12-13, on `wip/terrain-3`; map format v72).**
- **A lake is a liquid with the Lake tick** (the liquid inspector: "Lake: fill the basin"). It stands at a point; its Level is the water's height. The water fills the ground lower than the level, outward from the point, until it meets higher ground: its shore is the terrain's. Raise the level and it spreads; over a ridge it runs into the next basin. Any of the four liquids can be a lake.
- **Never stored as cells:** the map keeps the point and the level (`lake: true` on the water entity; its width and length are not used). The flood is worked out from the ground as played, in whole centimetres, the same on every machine (`packages/shared/src/map/lakes.ts`).
- **In play it is water like a box:** the sim gets the flooded cells as a few boxes (`mapLiquids(entities, terrain)`), so swimming, wading, drowning, floating vehicles, bullets slowed by water, bots' navigation and deadly liquids work unchanged.
- **Drawn as one surface** with today's water shader (depth colour, shore foam), one quad a terrain cell, only the flooded cells: a second basin behind a ridge stays dry. In MapMaker a small float marks its point, and the lake is drawn again when the ground under it is sculpted.
- **Warnings** (Validation): a dry lake (its point is at or above its level), a lake whose water reaches the edge of the terrain (it would run off the map), a lake on a map with no terrain.
- Without the browser: `MapActions.lake(x, z, level, liquid?)` and the step op `lake` (`at`, `level`, `liquid`).
- Checks: `packages/shared/test/lakes.test.ts` (the flood and its limits, the rectangles, the sim's liquids, saving and the v71 migration, the warnings, the action); a check in the e2e flow `canyon`; pictures from above and from the shore.
- **The Lake card: built** (`wip/terrain-lake-card`, 2026-12-15; owner: "start the Lake palette card once undo by patch lands"). A Lake card in the palette's Liquids group (`water:lake`): clicked into a basin it makes a lake of water filled 1.5 m (`LAKE_CARD_DEPTH`) over the ground under the pointer, the same entity the tick and the `lake` action make (`newLake`, shared map/lakes.ts; no format number). MapMaker says what it filled (cells, its deepest), warns when the water reaches the edge of the terrain (open ground: sculpt a basin or lower its Level), and refuses on a map with no terrain. Its Level and liquid are changed in the inspector as before. Checks: `lakes.test.ts` (the card's entity, its level, the same lake as the action's, open ground, no terrain) and a check in the e2e flow `canyon` (the card clicked into a pit); pictures looked at (the card in Liquids, the lake in the pit with its shore and float, the toast).
- **Not built:** the shore's foam follows the terrain's 2 m cells, so it is a little stepped from straight above; a lava or acid lake's glow light is still sized as a small box; plants are cleared under the lake only as under a box's footprint.

### T5 Rivers along a path (M-L, a format number)

- **A river is a path**, drawn with the Paths tool like a road. At load it carves its bed along the path (depth, banks, the bed's ground, plants cleared), level or downhill from its first point to its last; the tool marks any stretch that would run uphill.
- **It carries water**: a ribbon that follows the bed and visibly flows downstream. Shallow to wade by default, deep where the bed is dug deeper (question 3); no current in the first version (question 4).
- A river that ends at a lake joins it.
- To settle while building: how bots treat shallow and deep water, and a waterfall where the bed drops (the Jade Empire's maps want one).

**Built (`wip/terrain-5`, 2026-12-13, on `wip/terrain-4`; map format v73).**
- **A river is a path with the River use** (Paths tool, "New path is a": River). Drawn like a road, from upstream to downstream. Its pane has its width, its depth (0.6 m when not set: shallow, to wade) and the ground of its bed.
- **Its bed is carved when the map loads**, like a road is laid: along the path the ground is lowered to the river's line minus its depth, the banks eased back into the ground as it was; it never raises ground. The line runs level or downhill from the first point to the last: where the ground rises ahead, the line stays level and the bed is cut through the rise. The map keeps its ground as made; MapMaker shows the carved ground, and the map as played has it carved in (`layPathsIntoTerrain`, `pathTargets` in `packages/shared/src/map/paths.ts`).
- **It carries water**: the sim gets the water as boxes over the bed, cell by cell, each at the river's height there (`riverBoxes`, through `mapLiquids(entities, terrain, paths)`), so wading, swimming where the bed is dug deeper, floating, bullets and deadly liquids work as in any water. A river's `liquid` can be any of the four.
- **Drawn as a ribbon** down the bed with today's water shader: foam at the banks, and the wave pattern runs downstream (one new value in the shader, the flow's direction; other water moves as before). No mirror on a river (it has no one height); it reflects the sky. On Low graphics it is the plain scrolling surface.
- **A river that ends in a lake joins it**: the lake's flood runs up the carved bed as far as its level reaches.
- **Warnings** (Validation, and a note in the river's pane): a river drawn uphill for a stretch (how many metres), a river on a map with no terrain.
- Without the browser: `MapActions.river(points, {width, depth, liquid})` and the step op `river` (`points`, `width`, `depth`, `liquid`).
- **Fixed on the way:** water in MapMaker went undrawn after a terrain edit at the map's edge rebuilt the backdrop (its material kept the old sky picture, never ready again). Water now takes the backdrop's sky of the moment each frame (`followSky` in `waterVisuals.ts`); this also covers boxes and lakes.
- Checks: `packages/shared/test/rivers.test.ts` (6 tests: the carve and its banks, uphill stretches, the sim's water before and after laying, a lake joining, saving and the v72 migration, the step op and warnings); a check in the e2e flow `canyon`; pictures from above and from the bank.
- **Not built:** (a current and waterfalls: built since, below); bots treat a river as any water (they wade shallow water, path round deep); on a slope across the river the lower bank can sit under the water's edge (the ribbon is level across: shape the bank with the brushes); a river's surface is not redrawn while a brush stroke over it is still held.
- **Flicker check:** the `water` moment (owner, 2026-12-14: "add the water moment for all water"; `wip/water-moment`): a river is drawn by the same water shader as every liquid (`ttLiquid`: same waves, glint and speed; only the direction the waves travel is the river's), so one moment covers all water: a shallow pool 30 m across in the check's day scene, you stand in it looking toward the sun and down, the sun's sheen and the moving waves over most of the picture. It plays in `flashing6`. Measured: 0 transitions a second, on and off.

### T6 The Ground workspace (S-M, no format number)

- Environment's four tabs and Paths' roads become **Ground**: Shape (the brushes, ramps, plateaus), Cover (ground paint and its rules, plants, water), Roads and paths (roads and rivers), Sky and time. Plants in one place, ground paint in one, time of day only in the Map card, the terrain's point spacing as an option inside Ground (docs/EXPERIENCE_REVIEW.md 7.1).
- It touches the workspace bar, the tool bar and the e2e checks that name workspaces: lane A's ground. It lands last, or with the Dress and Gameplay moves as one landing.

**Built, a first version (`wip/terrain-6`, 2026-12-13, on `wip/terrain-5`; no format number).**
- **Environment and Paths are one workspace, Ground**: the top bar has Build, Props, Gameplay, Logic, Ground. Its tabs: Terrain (it opens here), Nature, Roads (roads, streets, trails and rivers; the track and the AI and drop routes too, for now), Sky, Paint. Its tool bar has Ground paint, Terrain, Plants and Paths side by side. G still takes up the Paths tool from anywhere and opens the Roads tab; with nothing selected on that tab the inspector lists the map's paths.
- Only the mode table and names changed (`editor/editorModes.ts`, `index.html`, `toolBarTools.ts`); no pane's contents moved, and the workspace keeps its id `environment` in the page, so lane A's Dress and Gameplay moves fit beside it.
- **Ground's tool bar keeps its 11 tools** (owner, 2026-12-14).
- **Not built (the rest of this slice):** structure Paint to Dress and the AI and drop routes to Gameplay (lane A's moves).

**Built, the rest (`wip/terrain-ground-tabs`, 2026-12-15; owner: "start the rest of T6 after waterfalls and current"; no format number).**
- **Ground's tabs are Shape, Cover, Roads, Sky, Paint.** Terrain is split in two and the Nature tab is gone:
  - **Shape** (the pane keeps its id `terrain`): Create terrain; the sculpt brushes with Ramp and Plateau, size, strength, falloff, Flatten to; Smooth all; and at the bottom **Terrain size and grid** (the size, Change grid, Resize, the walls round the edge, Remove terrain): the point spacing is no longer the first thing in the tab.
  - **Cover** (a new pane, `cover`): Ground paint and the grass brush with their own brush size; the grounds; Auto-paint and its rules; the Ground theme; Grass and flowers; **Water** (two buttons: Pools and lakes goes to Props → Lights, the Liquids group; Rivers takes up the Paths tool set to River on Roads); then **Trees, rocks and plants**: the whole palette the Nature tab had, the Environment brush first. With no terrain, Cover says so and still offers the trees and rocks.
- **A tool opens its own tab**: a sculpt brush, Ramp or Plateau opens Shape; Ground paint (Shift+B), the grass brush and the Environment brush (N) open Cover.
- **Time of day is set in the Map card alone** (Look: the switch, the slider, the six presets, the day cycle). The View menu's seven Time of day items are gone: they changed the map, not the view.
- Texts that named the old tabs now say Ground → Shape and Ground → Cover (the Map card, the status line, the Plants tool's tip, the keys list, two validation messages).
- **Not moved:** the liquids' cards stay in Props → Lights (Cover links to them: a card in two tabs would be two of the same control); structure Paint and the AI and drop routes stay lane A's moves.

### After these

Terraces, erosion, noise stamps, the slope clamp, the text size setting; cliffs from kit pieces and bores; terrain in tiles with levels of detail past 161 × 161 (engine work: docs/TECH_ROADMAP.md).

## 4. Rules for every slice

1. Grow the tool that exists. Say what a new control replaces.
2. Nothing worked out is stored: lakes and river beds are made at load, as roads are.
3. The same ground for everyone: whole centimetres, the same result in the sim, for bots and on every client.
4. Every tool is an action without the browser, with a unit test, and one check in an existing editor flow.
5. Inside the budgets: 161 × 161 at 2 m; MapMaker's perf flows run on every slice.
6. Reduce flashing: flowing water passes the flicker check; no glint that flickers.
7. Old maps load unchanged. A slice with new data claims its format number in HANDOFF first and brings a migration test.
8. Pictures with every slice: top-down, from inside, every level of detail, looked at before it is called done.

## 5. Claims

Held in HANDOFF by the session that builds the track; one slice a landing, each on its own check branch.

- **T1, T2**: shared `map/terrain.ts`, `editor/mapActions.ts`, `editor/groundFit.ts`, `editor/commands.ts` (the terrain command only); client `editor/terrainTools.ts`, the brush ring in `editor/editorView.ts`, Alt in `editor/editorInput.ts`, the Terrain pane in `index.html`; their tests.
- **T3**: `map/schema.ts`, `map/migrate.ts`, `map/mapKeys.ts` (a format number), `map/terrain.ts`, the Terrain pane.
- **T4, T5**: `map/schema.ts` and the migration (a format number), `map/paths.ts`, `sim/liquids.ts`, `sim/movement.ts`, `sim/mapNav.ts`, client `game/waterVisuals.ts`, `editor/pathTool.ts`, the water inspector.
- **Shared with lane A's building work**: `editorView.ts`, `editorInput.ts`, `index.html`, `mapActions.ts`, `schema.ts`. Edits there stay small and additive; when both lanes touch the same lines, separate trains.

**Waterfalls and a current (`wip/terrain-waterfalls`, 2026-12-15; owner: "start waterfalls and current after the vehicle verdict"; map format v79).**
- **A waterfall is where the river's ground drops off a cliff**: 1.5 m or more at 35° or steeper along its path (`steepDrops`, `FALL_SLOPE`, `FALL_DROP` in `packages/shared/src/map/paths.ts`). Nothing to place: draw the river over the cliff. Before, a river's line was smoothed over 12 m everywhere, so a 6 m cliff became a 13 m ramp cut back into the plateau; now the smoothing stops at the lip and at the foot (`pathTargets`), the water runs level to the edge and falls. `riverLine(...).falls` lists them (top, foot, drop).
- **Drawn** by the water shader (`FALLS` in `ttLiquid`, only for a river that has one, so other water is drawn exactly as before): the face is white water with streaks running down it, and at the foot the river churns white, settling over some 8 m downstream. With Reduce flashing on the streaks run at half the speed and show less than half as strong.
- **A current**: a river's `current` (m/s, 0 to 4; the Current field in its pane; none unless set). Whoever wades or swims in the river is carried downstream by that much, on top of their own movement (`movement.ts`, the same on the server and in prediction; bots too); down a waterfall it pushes twice as hard (`FALL_CURRENT`). Players wade at about 4 m/s: 2 can be crossed and waded against, 4 sweeps you along. The sim's river boxes carry the push (`RiverBox.flow`, `LiquidBox.flow`), along the path where each box lies, to 0.1 m/s.
- **A river's colour and bank** (2026-12-30; look only): `river.tint` (Water colour in the pane) is the colour of its deep water whatever its bed; `river.bank: 'soft'` (Soft bank) thins the water out over the last 20 cm of depth and the ribbon's last 1.4 m in place of the line of foam. With either set the ribbon has 15 corners across instead of 5 and its depth is the bed under each (the ground and the level's boxes, read once when it is made), so Low, Medium, High and MapMaker agree; with a colour, a low ray across the river meets the shade of its far bank rather than the bright sky. No extra pass over the scene. Neither set: drawn exactly as before.
- The river's pane counts its waterfalls with their drops; `MapActions.river(points, {current})` and the step op `river` take `current`, and the step's note names the waterfalls.
- Checks: `packages/shared/test/rivers.test.ts` (3 more: the line keeps the lip and the foot, before and after the bed is carved, and a plain slope has none; the boxes' push, doubled on the fall, none without a current, saved with the map; a player standing in a 2 m/s current is carried 2 m in a second and can wade against it); a check in the e2e flow `canyon` (a cliff across a river: the fall's face on the ribbon, drawn, undone).
- **Flicker check:** the `waterfall` moment (`flashing6`, its own scene `FLASHING_FALL`, on High graphics): standing in the river 8 m below a fall 6 m high and 10 m wide, looking up its face. Measured: 0 transitions a second with Reduce flashing on and off (once 1 a second within a 10° field with it off; the limit is 3). The face is mostly white, its streaks a soft change in it. **Found on the way:** the `water` moment had been played on Low graphics, the flows' default, where water is a plain surface, so it never measured the shader's glint; both water moments are now played on High (`dayHigh`, `fall` in `FLASHING_PARTS`), and `water` measures 0 there too.
- Pictures looked at: MapMaker from below, from the side, from above and at the lip; in play from the river below the fall.
- **Not built:** mist and a sound at a waterfall (no water loop among our sounds yet: one from Freesound or the Sonniss bundles is the owner's call); a plunge pool (dig one with the brushes); the current moves players and bots only, not vehicles, floating boats, pickups or bodies; bots do not plan for it (they path as through any water); lava and acid falls are drawn as their river is (no white water); on Low graphics a fall is the plain surface.

## 6. Questions for the owner (★ = recommended)

**Answered (owner, 2026-12-12): "1c, the rest as recommended".**
1. **c)** The step was the lip: T1's fix (Flatten ends exactly on its height) and the hard Falloff are enough. **No one-pass Flatten with a banked edge.**
2. **a)** Rules repaint only the grounds a rule owns; hand paint stays; Auto-paint has a switch and follows sculpting.
3. **a)** Rivers are shallow by default (wade, slowed), deep only where the bed is dug deeper (swim).
4. **a)** No current in the first version.
5. **a)** The new tools sit in today's Environment → Terrain tab; the Ground workspace is the last slice.
6. **a)** The order: T1, T2, T3, T4, T5, T6.
7. **a)** Terrain stays inside today's budget (161 × 161 points at 2 m); bigger terrain in tiles is later engine work.

The questions as asked:

1. **The lip.** Flatten today leaves a shallow dish with a soft rim, and a ditch between two spots. Is that the lip you mean?
   a) ★ Yes: flatten sets the height exactly across its core in one pass, with a banked edge.  b) No, it is something else (say what you see).
   **New with T1 (2026-12-12):** Flatten also stopped centimetres short of its height (7 cm in the middle at the default Strength on a 60 Hz screen, more toward the edge), so two pads flattened "to the same height" met at a step. That is fixed, and with Falloff set to Hard a Flatten is level right across. So a third answer:  c) That step was the lip: the fix and the hard Falloff are enough, no one-pass Flatten.
2. **Hand paint and the rules.**
   a) ★ Rules repaint only the grounds a rule owns; anything else you painted stays. Auto-paint has a switch and follows sculpting.  b) Rules run only when you press Repaint.  c) A "keep" brush that locks cells (more data in every map).
3. **How deep a river is.**
   a) ★ Shallow by default (wade, slowed), deep only where the bed is dug deeper (swim).  b) Always scenery: ankle-deep, nobody swims.
4. **A current.**
   a) ★ None in the first version.  b) A gentle push downstream.
5. **Where the new tools sit until Ground exists.**
   a) ★ In today's Environment → Terrain tab; the Ground workspace is the last slice.  b) Build the Ground workspace first.
6. **The order.**
   a) ★ T1 brushes, T2 ramps and plateaus, T3 auto-paint, T4 lakes, T5 rivers, T6 Ground.  b) Lakes and rivers first.  c) Other.
7. **How big terrain may be.**
   a) ★ Stay inside today's budget (161 × 161 points at 2 m, 320 m across); bigger terrain in tiles is engine work for later.  b) Raise it now.
