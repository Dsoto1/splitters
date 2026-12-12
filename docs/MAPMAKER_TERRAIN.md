# MapMaker's terrain: the second track (spec, 2026-12-12)

QUEUE plan item 3b, phase 5 "Terrain, as the Ground workspace". The owner, 2026-12-12: **"run terrain as a second track"** (docs/MAP_REWORK.md 2.4): terrain no longer waits last in lane A's line, it runs beside the building blocks.

**A spec to read, with the first slice built** (T1's first landing, `wip/terrain-1`, 2026-12-12: section 3, T1). Section 6 has seven questions, each with a recommendation (★); they are still open, and T1's Flatten change waits for the first. What the phase was planned to hold is the owner's decision of 2026-12-02 (docs/MAPMAKER_PARTS.md: "one Ground workspace and brush ring (size, strength, falloff; Alt picks), flatten without the lip, ramp, terrace, erosion, noise stamps, slope clamp, storey plateau; auto-paint rules saved with the map; rivers that carve their bed and lakes to a height"; decision 11, "terrain overhaul without caves").

## In short

- **Six slices, one landing each**, in the order the maps need them: T1 the brush ring and brushes that do what they show, T2 ramps and plateaus, T3 auto-paint rules, T4 lakes to a height, T5 rivers along a path, T6 the Ground workspace. Terraces, erosion, noise stamps and the slope clamp come after.
- **T1 and T2 need no map format number** and touch almost none of lane A's files, so they can start at once. T3 to T5 each add a little to the map format (numbers claimed in HANDOFF first).
- **Everything grows a tool we have**: the sculpt brushes (`applyBrush`), Fit ground, the Paths tool that already lays roads into the ground, the water entity. Nothing new stands beside an old tool left derelict.
- **T6 is the only slice that meets lane A's files** (the workspace bar). It goes last, or with the other workspace moves if the owner takes that step of the fast track.

## 1. What exists today

- **One height grid a map**: up to 321 × 321 points in the format, 161 × 161 at 2 m (320 m) in the budget (docs/MAP_BUDGETS.md); heights in whole centimetres; one ground per cell out of at most 16 a map; a plant level per cell. No chunks, no levels of detail, no blend layers (`packages/shared/src/map/schema.ts` `Terrain`, `map/terrain.ts`). Map format 67 today.
- **Seven brushes**: raise, lower, smooth, flatten, roughen, ground paint, plants (`terrain.ts` `applyBrush`). Size 2 to 40 m, strength 5 to 100 %. The falloff is fixed: full strength only at the very centre, fading to nothing at the edge.
- **Flatten creeps.** It moves the ground toward the height a little each frame, weighted by that falloff, so a flattened spot is a shallow dish with a soft rim, and two spots side by side leave a ditch (docs/BUILDING_KIT.md: "hold the brush on each spot; two flattened areas side by side need to overlap or a ditch stays between them"). This is read here as "the lip" (question 1).
- **The ring** shows the size, half the size and a tick, whatever the brush does (`editorView.ts`).
- **Whole-map tools**: Paint steep slopes as rock (over 35 degrees, once, no saved rule), Smooth all, Change grid, Resize, Mirror, the owner's height-grid import.
- **Fit ground** levels the ground under a selection or a path and banks it out 2 m for each metre up or down (`shared/editor/groundFit.ts`); structures seat themselves the same way (`map/structureGround.ts`). Dig Basement and tunnels cut the ground at load and are never stored.
- **Roads shape the ground already.** A path with a road look is laid into the terrain at load: levelled across its width, shoulders blended, its ground painted, plants cleared (`map/paths.ts` `layPathsIntoTerrain`). Never stored.
- **Water is a box**: an axis-aligned volume of water, lava, acid or swamp that the mapper sinks into a pit by hand (25 map files place them). Swimming, floating and deadly liquids work on boxes (`sim/liquids.ts`, `sim/movement.ts`). No river, no lake that follows the shore.
- **Without the browser** only Flatten can be run (`shared/editor/mapActions.ts`); the other brushes, ground paint, plants, Fit ground and water have no action.
- **A stroke copies the whole height grid every frame**, and undo keeps whole grids (`applyBrush`, the `setTerrain` command).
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
- **No empty undo steps.** A sculpt stroke that moved nothing (off the terrain's edge, smoothing flat ground) used to leave an undo step that did nothing; now it leaves none.
- Checks: `packages/shared/test/terrain.test.ts` (soft equals the old brush exactly; hard and half; the ring's marks; what Alt takes) and `mapActions.test.ts` (each brush held, its history labels, the refusals, the step ops); the `canyon` flow's sculpt check (the ring by falloff, Alt-click takes the height with no stroke, a hard Raise lifts everything inside it alike and nothing outside, Alt-click takes the ground). Pictures looked at: the ring soft, half and hard from the usual view and from above, on flat ground and draped over a hill and a mesa.

**Still open in T1 (a second landing, T1b):**

- **Flatten reaches its height** waits for question 1. Found while building, and part of the answer: Flatten not only fades toward its edge, it **stops short of its height**. Each frame it moves the ground a share of the way and rounds to whole centimetres, so once the step is under half a centimetre nothing moves: at full strength it can stop up to 2 cm short in the middle (4 cm at half strength, 37 cm at 5 %), and further out from the middle the shortfall grows with the fade. A hard Falloff takes the fade away (level right across, in about a second of holding) but not the shortfall; setting the height outright in one pass takes both.
- **A stroke on the patch it touches** is measured, not built: section 3a.

### T2 Ramps and plateaus (M, no format number)

- **Ramp**: press at the foot, drag to the top. A straight grade between the two heights, as wide as the brush, banked into the ground. While dragging, its card shows length, rise and slope, and says whether players, bots and vehicles can take it (the sim's own limits).
- **Plateau**: a level pad at a storey height. It snaps to the bay grid in plan and to storey levels in height, and banks out like Fit ground. It is the building site made before the building (Fit ground stays for after).
- Both as actions without the browser.
- Checks: bots path up a ramp at the limit and not beyond it; a plateau is exact and its bank stays inside the blend; an e2e check; pictures.

### T3 Auto-paint rules, saved with the map (M, a format number)

- **Rules in order** on the terrain: where (a slope range, a height range) gets which ground, and optionally which plant level. "Paint steep slopes as rock" becomes the first rule of a starter set; each ground theme brings its set, so a new map looks right from its first hill.
- **It follows sculpting**: with Auto-paint on, the cells a stroke touched are repainted as it ends, so a cliff turns to rock as it is raised. "Repaint the map" runs the rules everywhere.
- **Hand paint stays** (question 2): rules repaint only the base and the grounds some rule paints. A ground no rule owns (a courtyard, a road) is never repainted. No per-cell lock in the map.
- Format: one optional list on the terrain, old maps unchanged.
- Checks: the rules' unit tests, the migration, an action, an e2e check in `editorenv`.

### T4 Lakes to a height (S-M, a format number)

- **Click in a basin, set the level**: the water fills the ground below that level outward from the click until it meets higher ground. The shore follows the terrain; raise the level and it spreads. A problem pin if it would run off the edge of the terrain.
- Worked out at load from the click point and the level, never stored, like roads and ground cuts.
- Swimming, floating and deadly liquids work as on boxes; the lake draws with today's shore foam.
- Boxes stay for pools, harbours, tanks and water indoors.

### T5 Rivers along a path (M-L, a format number)

- **A river is a path**, drawn with the Paths tool like a road. At load it carves its bed along the path (depth, banks, the bed's ground, plants cleared), level or downhill from its first point to its last; the tool marks any stretch that would run uphill.
- **It carries water**: a ribbon that follows the bed and visibly flows downstream. Shallow to wade by default, deep where the bed is dug deeper (question 3); no current in the first version (question 4).
- A river that ends at a lake joins it.
- To settle while building: how bots treat shallow and deep water, and a waterfall where the bed drops (the Jade Empire's maps want one).

### T6 The Ground workspace (S-M, no format number)

- Environment's four tabs and Paths' roads become **Ground**: Shape (the brushes, ramps, plateaus), Cover (ground paint and its rules, plants, water), Roads and paths (roads and rivers), Sky and time. Plants in one place, ground paint in one, time of day only in the Map card, the terrain's point spacing as an option inside Ground (docs/EXPERIENCE_REVIEW.md 7.1).
- It touches the workspace bar, the tool bar and the e2e checks that name workspaces: lane A's ground. It lands last, or with the Dress and Gameplay moves as one landing.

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

## 6. Questions for the owner (★ = recommended)

1. **The lip.** Flatten today leaves a shallow dish with a soft rim, and a ditch between two spots. Is that the lip you mean?
   a) ★ Yes: flatten sets the height exactly across its core in one pass, with a banked edge.  b) No, it is something else (say what you see).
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
