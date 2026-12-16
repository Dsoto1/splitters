# Feasibility review: GPT's world cohesion, MapMaker and Switchwater proposals

Lane B's lead, 2026-12-15, for the owner. Sources: GPT's `WORLD-COHESION.md`, `EXPERIENCE-PROPOSAL.md`, `SWITCHWATER.md` and `PLAN.md` on `wip/gpt-engine-audit` b5588f2cb3 (read-only), checked against main 16500426c2. Inputs:
- the perf session (rendering and performance, using T03's corrected per-view counts);
- the "Splitters FABLE 5.2" session (MapMaker, the Tiles phase 4 owner);
- lane B's lead's own source reads.

Lane A's terrain session hasn't been asked (it can't be messaged). Its questions are at the end.

Review only. Nothing here is built, no assets are requested, and no map format number is claimed.

**Classes:** KEEP (adopt as proposed) · MODIFY (adopt with the changes given) · RETIRE (don't do) · REVISIT LATER (park, with the trigger to come back).

**Baseline for every cost below** (T03 per view; Maple Court, two seats, 63 combatants, Medium):
- each view: 170–250 main-pass draws and 0.5–0.8 M triangles;
- shadow map: 83–98 draws, in the first view's turn only;
- paths already merged per material per 128 m square.

Draws per view, not triangles, are what limit split screen today.

## 1. Automatic terrain transitions (paths, roads, rivers, lakes, shorelines)

| Proposal | Class | Reasoning | Performance | Depends on |
|---|---|---|---|---|
| Diagnostic first: the same doorway before and after a distant crossing changes a path's height | **KEEP, first** | Cheap. It separates a drawing problem from one that needs earthworks before anything is built. | None (a comparison) | Nothing |
| Opaque path shoulders: an irregular 0.2–0.4 m outline plus a vertex tint toward the neighbouring soil, inside the existing ribbon and sharing its material | **MODIFY** | Feasible. Conditions: (a) the outline uses deterministic world-space noise, so a partial redraw equals a full rebuild (`pathsRedraw.test.ts`); (b) once a material uses vertex colours, every ribbon of that material carries a colour buffer, because `mergePathMeshes` needs identical attributes; (c) test tight bends and T-junctions against pathStrip's fold guard. | No extra draws and no extra Low pass. Nothing runs per frame (frozen static meshes). Vertices about ×2 on a 3 m path and +44 % on an 8 m road; path triangles are a small share of a view, to be counted with PERF_FAMILIES before and after. One extra shader variant per path material, compiled at load. Editor rebuild per path about ×1.5–2, so measure stroke-release p95 on a dense path map. Four seats: the same meshes, no extra draws per view. | Diagnostic above; lane A terrain owner's agreement (paths.ts, pathMeshes.ts) |
| Asphalt: keep the cut edge, add a broken gravel shoulder of 0.3–0.6 m, end edge stripes at real junctions | **MODIFY** | Same mechanism and conditions as the shoulders. Clip shoulders under structures, the winning pavement and water. The paint strips are their own material and are unaffected. | As above | Shoulders above |
| Two-material transition band on Medium and High | **REVISIT LATER** | StandardMaterial can't sample two diffuse maps in one draw, so this means a second alpha-blended strip per edge. Soft terrain borders don't do this job: they blend 2 m cells, not a ribbon's own edge. | One extra transparent draw per merged group per view, every frame, plus a second texture fetch over the band | Only if the opaque tint still reads as "painted on" in pictures; Medium/High only (the same cut as soft borders); counted per view with T03 |
| Concrete, brick, cobbles: a straight course with a darker joint; curb taper at driveways | **MODIFY** | Joint tint: yes, same mechanism. A raised curb needs collision and movement checks; never paint a ramp over a step. | As shoulders; a curb adds collision | Shoulders; movement tests |
| River mouth as one surface (the lake owns the overlap; ripples fade over 2–4 m) | **REVISIT LATER, after v79** | Mostly a correctness fix, not a performance one. The river and lake are separate alpha-blended surfaces sorted by box centre, so which one draws on top flips as the camera moves. The lake mirrors the scene on High while the river reflects only sky, leaving a seam. The overlap is shaded twice. One owned surface fixes all three; the ripple fade is also where the reflection seam should blend. Equal levels only; mismatches are flagged to the maker, never patched; a visual patch must never create a wet cell. | Saves the double-shaded overlap (close views only) and the order flip; no draws saved. No new Low pass. | v79 waterfalls landed (it edits the same WaterVisuals class; the owner holds v79 until MV01/MV02 land); lane A's terrain session owns it |
| Shoreline bands (damp band, shingle, shallows) by the sampled waterline | **REVISIT LATER** | Same family as the shoulders, but it needs the waterline sample. Do it after the river mouth work so water edges are designed once. | Shoulder-like, if done as tint | River mouth |

## 2. Structure-to-ground contact, doorways, near-equal heights

| Proposal | Class | Reasoning | Performance | Depends on |
|---|---|---|---|---|
| Keep the path lift (4 cm; 12 cm for planks; +3 cm per overlap) rather than lowering roads | **KEEP the current rule** | The ribbon samples ground only at its vertices (~1 m), while terrain triangles (2 m grid) can bulge above it. The lift stops poke-through on curved ground; polygon offset only handles coplanar fighting. Lowering every road brings back poke-through and rank fights. | None | — |
| Clip a path ribbon at a doorway's exterior boundary | **MODIFY** | Sound: build-time triangle trimming against the footprint keeps merging and rank order. GPT's own table shows only overlaps (+2 cm) and planks (+7 cm) break the 0 sill; a lone walk tops out at −1 cm. Conditions: moving or rotating a building re-runs partial redraw on the paths its footprint touches, and that redraw must equal a full rebuild. | Build time only; nothing per frame | Shoulders work (same files) |
| A MapMaker check for a door sill more than ~0.15 m from the ground or path below it, offering the existing Fit ground or Add steps | **KEEP (new, from this review)** | Nothing checks a sill against the ground today. That gap is the source of floating and buried doorways. It uses the existing tools (Fit ground: 6 m blend; porch steps since v68: rise 0.25, tread 0.5), with no automatic terrain edits. Size S–M. | Editor-only check on edit completion | Lane A's editor owner |
| Automatic grading of a one-cell exterior approach | **RETIRE as automatic; MODIFY into the explicit Fit ground / Add steps offer** | Automatic height edits affect navigation and saves, and the 2 m grid often can't isolate an opening. An explicit, previewed, single-undo action is safe; silent grading isn't. | — | Sill check above |
| Facing under a solid wall to close a small residual gap; supports under raised floors | **REVISIT LATER** | Useful, but it overlaps Structures 4 (kits). Revisit with those pieces. | Small static geometry | Structures 4 |
| New modular pieces: bridge abutment with hinge clearance; threshold wedge with corner returns | **KEEP (in-house, for Structures 4)** | Both help every map maker. Switchwater's drawbridge needs the abutment, and the wedge ties into the sill check. In-house first: no new art requested. | Static pieces, merged like tiles | Structures 4 in the approved order |
| Bank-to-quay cap with inner and outer corners | **REVISIT LATER** | Belongs with the water and shore work. | — | River mouth / shoreline |

## 3. MapMaker organisation

Approved order: building usability → Dress 3.x → Gameplay → Structures 4, with terrain in parallel. Tiles phase 4 steps 1–7 are built (stairs, layouts, deck/steps, seats, floor hole). Whole buildings such as Factory Hall and Harbour Warehouse are still tiles.

| Proposal | Class | Reasoning | Size, risk | Depends on |
|---|---|---|---|---|
| Cross-pack search: "Show matches outside <pack>" in both the palette and Ctrl+K | **KEEP, do first** | Confirmed in source: `palette.find()` skips entries outside the selected pack, and Ctrl+K (`commandSearch.ts`) uses the same lookup, though the box says "Search all pieces". A map mixing packs (Switchwater: Industrial plus Harbor) needs "All" today. Leave "Use theme" untouched and mark outside matches visibly. | S, low risk | None |
| Each workspace remembers its last pane and scroll (and a related action can return to the selection) | **MODIFY** | Keep it to remembering pane and scroll per tab, with Back restoring only a still-valid selection. | S–M; risk: e2e flows that assume a fresh pane | None |
| Renaming the workspaces to Build / Dress / Gameplay / Ground | **REVISIT LATER (after phase 4 and Structures 4)** | Renaming mid-phase-4 breaks the docs, e2e flows and tutorial that use today's names. | M | Phase 4 done |
| Contextual right inspector per workspace | **MODIFY** | Fits the existing right dock. Grow it per tool as each tool moves in the approved sequence, not as one rewrite. | M, spread over the sequence | Approved sequence |
| Related pieces (up to 3) | **REVISIT LATER** | Needs relation data per piece that nobody maintains yet. Revisit after Structures 4, when kits settle. | M; risk: wrong or stale suggestions | Structures 4 |
| Reversible terrain previews ("Preview join", the bank preview) | **MODIFY** | A ghost preview plus one undo step on Apply, Cancel leaving history untouched. Not a general preview layer during phase 4, which would clash with its stair and deck ghosts. Needs a test that saving clears every preview. | M; risk: a preview leaking into saved maps | MapMaker save recovery (MR) landed; phase 4 ghosts settled |
| Home screen labels (Quick match vs featured map) | Out of this review's scope | Lane A's picker work (T02) owns Home; their call. | — | Lane A |

## 4. UX01: "+ Add rule for this" on a selected mover

**Confirmed: reproduced independently.** The "Splitters FABLE 5.2" session put a failing check on `wip/fix-add-rule-kinds` e797c9fad (`editorAddRuleChecks`, run at the end of the `editorpieces` flow; claim in HANDOFF).
- Control on main: a Button passes (rules 0→1, undo 1→2 "Add rule", Logic opens with event `button_pressed`).
- On main: a whole-selected Drawbridge (`mover:drawbridge`) fails. The button shows, but rules stay at 1, undo is unchanged and Logic doesn't open.

**Cause:**
- `entityInspector.ts` shows the button for every non-spawn entity.
- `logicPanel.ts` `EVENT_FOR_KIND` maps only button, zone, destructible, door, trap, pickup, encounter and target, and `addRuleFor` returns silently for anything else.

**Wider than GPT reported:** lights, blocks, portals, props, water and ladders show the same dead button.

**Fix, P2, MODIFY, about 20 lines plus the test:**
1. Map mover → `mover_arrived`; the event exists, with target `mover`.
2. Toggleable kinds (light, block, portal) get "+ Add rule" with the piece as the DO target (enable, disable, light on).
3. Every other kind gets "Open rules" instead of a silent button.

Existing rule links and the Button path are kept. It's small enough for lane A's daily fix batch, or lane B can build it on that branch: the owner's or lane A's call, since MapMaker is lane A's editor.

## 5. Switchwater

**Class: KEEP as a design; REVISIT LATER for construction.**

Every piece it names exists on main. Corrections:

| Name in the proposal | What it is on main |
|---|---|
| Factory Hall | `industrial.factory_hall` (GPT's line link is stale) |
| Silo | `industrial.silo` |
| Harbour Warehouse | the harbor `warehouse` shed |
| Timber Pier | harbor `pier` |
| Shingle Beach and Slipway | two separate tiles: `beach` and `slipway` |
| Catwalk Bridge (Up) | `setpiece.catwalk_bridge_2` (aliased from `military.gantry`) |
| Yellow Gantry Crane | the Industrial prop `cargo_gantry_crane` (h 6.0); a prop, not a tile |
| Drawbridge | `mover:drawbridge` under Lifts & Movers. Listed only in Coastal Harbor's gameplay list, so it needs "All" until cross-pack search lands |
| Steady amber lamp | a light with blink 0, starting off; logic switches it |

**Before construction (all must hold):**
1. MapMaker save recovery landed and verified: MR01–06 on `wip/fix-map-recovery`, with LR01's two library writers carrying match defaults.
2. v79 landed (the river path option uses it), behind the MV01/MV02 guest format check.
3. The owner's explicit authorization for one disposable local study. It is not in `maps/`, has no campaign slot, isn't published and claims no format number.

**Limits it will meet:**
- Bots navigate a triggered or rotating mover by its starting pose, and lift links skip such movers. Keep the drawbridge event optional, and keep the two permanent crossings as the real routes.
- 8v8 is within today's caps. Play test Auto gives only three bots, so use Bot test or Custom match for 8v8.

**Useful as a MapMaker usability test:**
- It exercises cross-pack search, mover logic (UX01), water shaping, doorway sills and save recovery in one map.
- GPT's gap log records the build sha, coordinates, workaround, repeat count and time per gap, separating missing parts from tool friction. Keep that log.
- No new art before the pass.

## 6. Existing rules and restrictions

| Rule | Class | Reasoning, performance, dependencies |
|---|---|---|
| Maps only through MapMaker; no map build scripts or one-off code for a map | **KEEP** | Switchwater is the test of it; every gap becomes a MapMaker piece or tool for all makers. |
| Map reworks wait until MapMaker is done (individual maps on hold for the terrain session) | **MODIFY** | Allow one disposable local Switchwater study as an editor usability test once save recovery lands and the owner authorizes it. Shipped maps and the campaign order are unchanged. |
| In-house first; Meshy only per model with the owner's approval | **KEEP** | The new pieces above (abutment, threshold wedge) are in-house kit work. |
| Map format numbers: one reservation list, lane A's lead allocates | **MODIFY (add one line)** | Add: "Once the guest map-format check (MV01) is on main, every format bump keeps it current; no bump lands before it." The owner already applied this to v79. |
| Map budgets (`MAP_BUDGETS` in validate.ts) as content counts and warnings | **KEEP; MODIFY later** | They count content, not what a view draws. Later, add a per-view main-pass draw and triangle check from T03 to the perf gate, measured on every suite map at one and two seats. |
| Prop models budget 120 | **KEEP** | Each is a download plus draws; nothing in these proposals needs more. |
| Low drops soft terrain borders; zero extra Low passes | **KEEP** | Soft borders are a see-through mesh per material: extra draws and overdraw, which is what Low drops. Every proposal above adds no Low pass. |
| Four-view budget trade (less detail per view as seats grow) | **KEEP the mechanism; MODIFY its evidence** | Its triangle reasoning used the legacy summed figure. Remeasure 3 and 4 seats with T03 per view, both seat orders (pending-T03 notes are already on the split-screen branches). |
| View-grid culling parked | **REVISIT LATER** | After body culling the still-mesh grid had little left to take. Revisit if per-view still-mesh candidates exceed ~100 (PERF_CENSUS with corrected counts on Jasper, two and four seats). |
| GPU-adaptive resolution as research only | **REVISIT LATER** | DS01 now gives the final scale one owner, so a controller has one place to act. It needs real GPU time from the owner's Mac recorder runs at one and two seats. |
| Legacy per-camera triangle figures as evidence | **RETIRE** | T03: they sum earlier views. Per-view counts only from now on. |
| Reduce flashing on by default; the flicker check | **KEEP** | Any new water or shore effect must pass it; GPT's proposals add none that flash. |
| Official servers carry only our maps; no player uploads; maps are declarative data | **KEEP** | Unaffected. |
| Catch up before starting new features | **MODIFY** (GPT's wording) | A lead review may start one small item when urgent defects have owners and no ready change is overdue without a named blocker. Never automatic; the owner's order stays. |
| "Check immediately" vs "trains first" wording | **MODIFY** (GPT's wording) | One sentence: prepare immediately, submit between trains within the shared cap of 4, land only the reviewed green revision under the lock. Behaviour unchanged. |
| One daily fix batch | **MODIFY, as a trial** | Group fixes by shared tests and rollback scope, one commit per fix, the urgent path kept. Measure ready-to-main p90, oldest wait, runner cost and regressions for a week before keeping it. Lane A owns the batch. |
| Record every speed landing | **REVISIT LATER** | Keep it until the recorder (perf-m1-review plus the T03/A02 calibration, checking now) lands and Phase 3 runs. |
| At most 2–3 agents at a time; flag architecture changes first | **KEEP** | Today's disk-full stop shows why. |
| Fit ground only when the maker asks (no automatic terrain edits) | **KEEP** | The sill check offers it explicitly. |

## Suggested order (if the owner agrees)

1. UX01 fix (S, P2), via lane A's fix batch or `wip/fix-add-rule-kinds`.
2. Cross-pack search (S).
3. Workspaces remember pane and scroll (S–M).
4. The doorway diagnostic comparison (no code).
5. The sill check (S–M).
6. Opaque path shoulders plus doorway clipping, together (M), with T03 per-view counts and stroke-release p95.
7. After v79 and MR land: the river mouth surface and shoreline bands (lane A terrain).
8. Switchwater study, on the owner's authorization.
9. After phase 4 and Structures 4: workspace renames, related pieces, abutment and threshold pieces.

Items 1–5 are small and touch no map format, save schema or protocol. Item 6 changes how existing maps look, not their data; existing maps and saves are unaffected.

## Questions for lane A (through the owner)

1. Terrain session: do the opaque shoulders and doorway clipping (paths.ts, pathMeshes.ts) fit your Ground tabs and terrain-ground-tabs work, and who builds them?
2. Terrain session: the river mouth surface sits in WaterVisuals next to v79. Do you take it after v79 lands?
3. Editor owner: do you take UX01 into the daily fix batch, or should lane B finish it on `wip/fix-add-rule-kinds`?
4. Editor owner: cross-pack search and remembered panes are small; which lane builds them so they don't collide with phase 4?
