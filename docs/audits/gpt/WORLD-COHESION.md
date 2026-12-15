# Where the ground meets the world

[Master](MASTER.md) · [MapMaker and menu](EXPERIENCE-PROPOSAL.md) · [Switchwater](SWITCHWATER.md)

**15 December 2026 · Design proposal for owner review.** Source review of [main at 43d6a48f](https://github.com/Dsoto1/splitters/commit/43d6a48fc7054d708ec0a5efc022886d4926d456). No game run, map edits, asset requests or engineering assignments. All dimensions below the source review are trial values.

**Start with one mill doorway, a path and a crossing.** Move the crossing farther down the path. Watch the doorway as well as the intersection. Tile Trigger gives a whole path one drawing height above the ground, so a distant overlap can change the apparent step at the door. This is a cheap way to separate a drawing issue from one that needs earthworks.

![Sketches of a sharp road edge and a graded gravel shoulder](design/road.png)

[Doorway section](design/doorway.png) · [River mouth](design/mouth.png) · Drawings illustrate design choices. They are schematic and exaggerate small differences.

## What the source tells us

| Join | Current behavior | Consequence to test |
|---|---|---|
| Trail to grass | [Laid paths](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/paths.ts#L126-L147) already ease ground heights over a 1–4 m shoulder. Only [fully covered cells](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/paths.ts#L219-L241) take the path paint. [Soft terrain borders](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/mapMeshes.ts#L766-L778) blend adjacent ground materials and are off on Low. | A wider height blend can leave the separate, raised [path ribbon and linework](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/pathMeshes.ts#L69-L108) just as sharp. |
| Ground to floor | A placed building's [Fit pad](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/structureGround.ts#L182-L231) targets 5 cm below datum less the plinth, rounded down to centimetres. Cut only lowers ground. Basement and room cuts have their own rules. [Ordinary ribbons draw 4 cm up, planks 12 cm](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/paths.ts#L359-L395). [Overlaps](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/paths.ts#L411-L425) add at least 3 cm over the underlying ribbon. | A path can look proud of the floor even though [movement uses the ground](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/paths.ts#L6-L17). Check it before moving the building. |
| River to lake | [The flood already enters a carved bed](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/test/rivers.test.ts#L77-L89). The renderer draws a [river ribbon 0.8 m wider per bank](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/game/waterVisuals.ts#L268-L321) and [lake cells](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/game/waterVisuals.ts#L337-L399) separately, both 3 cm below their respective levels. | Matching levels can produce overlapping surfaces. A flood test alone cannot establish a clean visual handoff. Check cross-slopes and both quality paths. |

### A section through the doorway

Assume a flat final pad at exactly −5 cm, sill at 0, no plinth, no later terrain displacement. Columns show **alternative** rendered tops. These are calculated examples, before depth bias and perspective.

```text
                      lone walk       walk over walk      plank ribbon
 visible top             −1 cm              +2 cm             +7 cm
 floor datum        ───── 0 ─────      ───── 0 ─────     ───── 0 ─────
 ground                  −5 cm              −5 cm             −5 cm
                      4 cm lift           7 cm lift         12 cm lift
```

Also check asphalt markings. On ordinary asphalt at least 5 m wide those strips sit another 2 cm above the road. Verify the actual mesh at the sill and both jambs. If only the ribbon breaks through, terminate its triangles at the exterior boundary and trim its markings. Preserve ranking at the intersection. Lowering every road could reintroduce flicker elsewhere.

## What to draw at each join

Use the final ground, authored materials and existing geometry. Keep the style visible on Low. World-space variation should stay fixed as the camera moves, with no new random placement on reload.

| Surface | Trial treatment | Stop condition |
|---|---|---|
| Dirt, sand, gravel | Break up the outer 0.2–0.4 m of the ribbon with a gently irregular outline and an opaque vertex tint toward the neighboring soil. Limit the band to 20% of path width per side. Round open ends. | Keep a readable centre. Respect the [0.5 m plant margin](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/paths.ts#L69-L86) and hand-placed props. |
| Asphalt | Keep the cut edge. Carry a broken gravel shoulder out 0.3–0.6 m, tapering into grass. End edge stripes at an actual intersecting street. | Clip shoulders under the winning pavement, at structures and at water. Preserve marked race surfaces, tunnel portals and grade-separated crossings. |
| Concrete, brick, cobbles, flagstones | Finish on a straight course with a narrow darker joint. At a driveway, taper the curb into an existing walkable landing. | A raised curb needs matching geometry and movement checks. Never paint an apparent ramp over a step. |
| Building and doorway | Follow the actual exposed slab edge. Reuse [solid plinths](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/editor/building.ts#L773-L779) and [porch steps](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/editor/building.ts#L877-L892). Close a small residual view under a solid wall with matching facing. Keep a flush approach only within the opening. | Stop facing at the jambs and slab corners. Protect open bays, intentional holes, underpasses, basement cuts and retaining walls. For raised floors offer existing supports. |
| Riverbank and lake | Let grass give way to a 0.3–0.8 m damp band, then wet shingle, then shallows. Use the sampled waterline to tint exposed ground. Vary width with slope. | Narrow it to a stain at vertical quay walls. Leave dry islands and disconnected hollows alone. Preserve the distinct look of hazardous liquids. |
| Pier, bridge and slipway | Finish approach paving at the abutment. Use a hard timber end and visible supports over open water. Keep a slipway continuous into the shallows. | No skirts across navigable gaps, drawbridge sweep, landing steps or swim exits. A decorative plank path alone cannot carry a crossing. |

Start with extra vertices in the existing ribbon, sharing its material. Tint alone only approximates a material blend. If the shoulder still looks painted on, trial a narrow transition sampled from both materials on Medium and High. Compare against the opaque version before accepting the extra texture cost.

## One visible surface at the river mouth

1. Find the connected lake flood where it first overlaps the terminal river reach. Test the actual wet cells and levels along both banks and the centre. A nearby lake across a ridge is a negative control.
2. For ordinary water at equal centimetre levels only, split the ribbon at the connected boundary, let the lake own the overlap and reuse matching edge vertices. Interpolate depth from the bed. Fade directional ripples toward the lake over the last 2–4 m. Foam belongs on exposed banks, never as a white bar across the mouth. Low uses the same geometry without a new shader pass.
3. Keep mismatched levels, mixed liquids, ambiguous overlaps and dry gaps out of the automatic case. Mark the exact location and height difference. Let the maker widen a bank with the existing brushes or adjust the basin level in preview. Leave real drops to the waterfall work. A visual patch must never create a new wet cell.
4. Preserve [river and lake simulation boxes and query order](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/sim/liquids.ts#L15-L61). A point query returns the first match while floating uses the highest eligible surface. Test both. Compare editor, reopened document and played terrain since [river levels are derived differently before and after carving](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/rivers.ts#L23-L38).

## Let the maker inspect first

Add **Preview join** beside the relevant selection in the [proposed inspector](EXPERIENCE-PROPOSAL.md). Show a movable section with separate labels for visible top, walking surface and sill or water level. Hatch fill, cut and protected areas differently. Include changed cells, affected props, maximum rise and the nearest obstruction. Cancel leaves history and saved data unchanged.

For a real height mismatch, offer [Fit ground, Settle or Add supports](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/editor/groundFitPanel.ts#L13-L54) with a preview of what moves. For a small doorway adjustment, trial an exterior approach one grid cell deep. Use the [actual terrain triangles](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/shared/src/map/terrain.ts#L312-L327). Reject automatic grading if the grid cannot isolate the opening, a pad or path overrides the result, or traversal fails. Apply only an explicit edit as one undoable command, including any [rule repaint](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/docs/MAPMAKER_TERRAIN.md#L106-L114) and prop movement. Never serialize decorative geometry.

## Cost and acceptance before shipping

| Order if approved | Relative effort and risk | Evidence required |
|---|---|---|
| 1. Diagnostic section, then a dirt path and one sill | Small for the comparison, medium for clipping. Extra vertices and rebuild work. | Compare a flat 2 m grid with a finer inclined grid, both path orders, lone and overlapping paths, tight bend and T-junction. Move the distant crossing. [Partial redraw](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/test/pathsRedraw.test.ts#L22-L35) must match a full rebuild, including neighboring paths whose lift changed. |
| 2. Additional dry materials and explicit approaches | Medium to large. Editing height can affect navigation and saves. | Fit, Cut and Leave, rotated building, steps, basement and dock. Walk and run both ways, use bots, verify vehicle clearance where applicable. Undo, redo, save, reopen and recover. Require unchanged defaults and untouched surrounding ground. |
| 3. Joined water after the terrain work stabilizes | Large. Clipping, shader continuity, lake flood changes and reflections. | Equal level, ±1 cm, angled entry, cross-slope, dry ridge and mixed liquid. Compare wet cells, wading, swimming, floating, exits and navigation. Check editor after sculpt, High reflections, Low, reduced flashing and split-screen. |

For each visual change compare baseline and candidate on identical routes, camera poses, resolution and settings. Capture plan, eye-height and grazing-angle views, then the same two cameras in both seat orders. Report per-camera draws and triangles, whole-frame p95, editor stroke-release p95, peak memory and retained materials after repeated edits. Measure ordinary and dense scenes. Preserve [path batching](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/packages/client/src/pathMeshes.ts#L111-L132). Target zero extra Low passes, zero per-frame scans and no resource growth. Investigate any regression outside baseline repeatability before expanding. Recompute on edit completion, including the full connected flood when basin connectivity changes.

**Owner choice.** I recommend reviewing the dry comparison first, then deciding whether the benefit warrants an optional editing tool. The alternative is to keep the existing tools and document manual treatments in the [Switchwater](SWITCHWATER.md) first pass. Either choice preserves the [current terrain and map order](https://github.com/Dsoto1/splitters/blob/43d6a48fc7054d708ec0a5efc022886d4926d456/HANDOFF.md#L186) and [format coordination](https://github.com/Dsoto1/splitters/blob/63ef7f691942a3a43cb345740c1607aa4ff987e7/docs/QUEUE.md#L165). No format reservation or change to existing maps is proposed.
