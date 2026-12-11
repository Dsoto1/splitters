# MapMaker rebuilt around parts (decided 2026-12-02)

The owner's proposal doc "MapMaker Rebuilt Around Parts" (claude.ai, private to the owner) holds the full text; this is the
working summary for agents. Owner, 2026-12-02: "all recs", with the rule **build on and fix the systems we have; nothing
new beside an old one left derelict**. A system is retired only once everything using it has moved over and the all-maps
tests pass.

## Why
Shape and style are welded together (a theme only re-colours slots), one piece per 8 m cell, ceilings only on 14
configurable tiles, nothing reaches from a floor to the ground (Fit ground raises the mountain instead), and St. Jasper's
is 0 loose tiles: 109 set-piece placements made by code generators (tools/content/kit/campus.mjs, academy.mjs…).

## The design
- **Parts on a 4 m bay grid** under the 8 m tile (2 × 2 bays per tile; 4 m storeys, optional 2 m half-storeys):
  floors/ceilings on cells, walls/openings/railings/beams on edges, columns/supports/buttresses on corners, roofs and
  foundations from the building footprint. A map stores choices only; corners, roofs, ceilings, supports, trim are
  derived (a "pin" freezes one). Parts expand to the same WorldBoxes/props/doors as today (like expandSetPieces), so
  physics, nav, faces, merging and the server are unchanged.
- **Adapting rules** (fixed order, deterministic): corner joins, automatic ceilings, roofs from footprints (gable/hip,
  L/T/U with valleys, cone/dome, lean-to), **supports to the ground** (posts on hanging floors' outer corners every 1–2
  bays, braces over 3 m, cross-bracing, footings, edge beam; refit when terrain changes), fitted stairs with stairwell
  openings, railings over drops > 1 m, trim (never collides), foundations/plinths.
- **Styles as data** (content/styles/<id>.json): stretchable recipes per part, materials by role, ornaments, rules.
  Per building, per storey, per part type, per part. Change style never changes collision. Themes, edge styles, room
  ceilings, harbour piles and St. Jasper's generator shapes map into styles.
- **Same look on both sides** (owner: not mirror tools): one style, wall-run repeat patterns ("Same as north side"),
  building blocks (saved bays/facades/towers, linked copies by default, Make unique), per-side changes as overrides.
- **Stairs:** stair sockets on the bay grid (1×1/1×2 footprint, N storeys, connectors per storey edge); kinds as data
  (straight, L, U, spiral, ladder, ramp); the floor above cuts its own opening with rails and refills on removal;
  Change stair type offers only kinds with the same exits; live headroom on the ghost; set pieces with stair connectors.
- **Underground:** camera reaches every build level; automatic see-through ground whenever the active floor is below the
  ground (plus a toggle); a Cutaway control (Off / Slice / Ghost) over every layer; Dig Basement; Play lighting.
- **Terrain facelift:** one Ground workspace and brush ring (size, strength, falloff; Alt picks), flatten without the lip,
  ramp, terrace, erosion, noise stamps, slope clamp, storey plateau; auto-paint rules saved with the map; rivers that
  carve their bed and lakes to a height; cliffs from kit pieces and bores later; time of day on the toolbar.
- **Agents:** short MapMaker steps (`building`, `wall-pattern`, `override`, `add-supports`), a validation report, saved
  viewpoints for pictures; St. Jasper's rebuilt from parts one building at a time.

## Decisions (all as recommended, owner 2026-12-02)
1 4 m bays · 2 store choices, derive the rest · 3 a solid sloped (wedge) primitive for roofs · 4 keep old tiles and set
pieces, Convert to parts on request · 5 braces collide only below 2.2 m · 6 building blocks linked by default · 7 phase 0
first · 8 St. Jasper's: finish step 15, pause the shells step until phase 4 · 9 stair sockets · 10 automatic underground
view with manual override · 11 terrain overhaul without caves · 12 quick wins in phase 0.

Later decisions: owner, 2026-12-11: a Room inside a building adds no walls; the user places them (with Wall;
docs/MAPMAKER_BUILD_TOOL.md section 12).

## Phases, each growing an existing system
| Phase | Size | Builds on |
| --- | --- | --- |
| 0 Add supports, Add ceiling, quick wins (camera to every level, automatic see-through ground, live stair headroom, the stair copies folded into options, a Ways up tab, time of day on the toolbar) | S–M | supports: groundFit/settle + ordinary grouped blocks; ceilings: tileOptions CEILINGS for every tile; stairs: core.stairwell variants as options; editorView clampCamera/glassBelow |
| 1 Parts on the bay grid | L | tile edges (edges.json/resolveEdge), upperFloors, room options |
| 2 Adapting | M–L | corners option, kit roofs, groundCut/groundBore (Dig Basement) |
| 3 Styles | M–L | themes, paint and set-piece looks merged into one |
| 4 Building blocks and repeat rules | M | set pieces gain linked copies/overrides; the queued prop groups and room fit-outs are built here |
| 5 Editor and terrain | M–L | terrain brushes, envBrush, paths, groundGlass, Show all levels, Plan view joined |
| 6 Agent tools, St. Jasper's from parts | M | the queued "MapMaker's actions without the browser" |

## Progress
- **Phase 0, part A (stability and safety): built on `wip/mapmaker-0a` (2026-12-02).** The navigation check's crash-loop
  guard (a crash in a check reopens MapMaker with checks off and a notice), Recast's memory (intermediates freed early, a
  16 M-cell cap, a big map's worker ended after its check), drafts in IndexedDB with a toast when a write fails, Versions
  (the last 10 saves per map, Restore as an undoable edit), and the edit and Test-start times printed by
  `tools/perf/mapmaker-times.mjs` for phase 1's gates (docs/perf/2026-12-02-mapmaker-phase0a.md). Part B (Add supports,
  Add ceiling, the quick wins) is next.
- **Phase 0.5 (design the Build tool): mock ready for the owner on `wip/mapmaker-05` (2026-12-02).** The spec
  docs/MAPMAKER_BUILD_TOOL.md (the flow, what each piece grows from, format v60 as set pieces made of parts, 9 open
  questions with recs) and the clickable mock docs/map-briefs/mapmaker/build-tool-mock.html. Phase 1 starts after the
  owner's sign-off.
- **Phase 1 (Parts), step 1: built on `wip/mapmaker-1` (2026-12-03).** The Build tool (Shift+O, Parts tab: Room,
  Floor, Wall, Opening, Stair, Ladder, Erase on the 4 m bay grid, levels), buildings as set pieces made of parts (map
  format v60: `building` on a definition, `bay` on a placement; every roof and stair kind stored, flat/None roofs and
  straight stairs and ladders drawn), plain corners, a flat roof with parapet, open stairwells, the Building and bay
  inspector, Save as set piece keeping a building a building, Convert to parts for plain room tiles; unit tests, the
  `editorbuild` flow. Details and the decisions taken: docs/MAPMAKER_BUILD_TOOL.md, section 8. **Step 2** (next): the
  editor redraws only the changed piece, so an edit on St. Jasper's is within 100 ms in the browser, and that CI gate
  (today the Build tool's own work is 10–16 ms; the editor's refresh after any edit there about 330 ms here).
