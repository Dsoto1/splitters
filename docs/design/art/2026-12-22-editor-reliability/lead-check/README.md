# The lead's own check of the roof fault, without a browser (22 Dec 2026, lane A's second session)

The helper saw in the browser that a roof chosen in the Structure Designer is not saved. This repeats it with the
shared code alone, on main 104c7b02d (the lines are the same on main d123c5d56). To run it again: copy
`lead-check-roof.test.ts.txt` and `lead-check.vitest.config.ts.txt` to `tools/proto/` without the `.txt`, then
`npx vitest run --config tools/proto/lead-check.vitest.config.ts`. Result: `lead-check-roof.json`.

| Step | Roof |
|---|---|
| A room drawn with the Build tool | flat |
| Opened in the designer, Roof set to Hip there (`setRoofCommand` on the scratch map) | hip |
| The designer's Save, over the earlier version (`saveStructureCommand`) | **flat** |
| The same Save for a structure with no earlier version | hip |

Cause: packages/shared/src/editor/structureDesign.ts:287, `if (opts.prev?.building.roof) building.roof =
opts.prev.building.roof;`. Save takes the earlier version's roof whenever it had one. Whether that line was meant is
not known here (the clone's history ends before it). A roof set on the map, in the inspector, is kept.
