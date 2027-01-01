# MapMaker's edits: only what changed is worked out (MM-EDIT-MARGIN, 29 December 2026)

On 29 December the speed gate `perf (mapmaker)` went red on lane B's round (run 52499966206): the Build tool's edit on
St. Jasper's took 321 ms on a slow GitHub machine; the re-run took 209 ms and passed. Nothing in that round is read by
MapMaker, but the edit had little room left under its limit. The gate, its limits and its five counted edits are unchanged.

## Measured

Ten Build tool edits on St. Jasper's in one profile, before and after, on our machine (one run each, so read them as sizes,
not to the millisecond), in ms for all ten:

| | before | after |
|---|---|---|
| the whole edit (`refresh`) | 1,109 | 794 |
| the ground under floors | 239 | 43 |
| the pieces' own list (`renderMyPieces`) | 67 | 27 |
| the selection's drawing (`updateSelectionVisuals`) | 63 | 37 |
| the prop groups' list (`propGroups.render`) | 28 | under 12 |
| the browser's memory clean-up, over the whole profile | 483 | 250 |

## What changed

1. **The ground under floors** (LAWN-UNDER-FLOORS, on main since that morning) was worked out over the whole map after every
   edit. `terrainUnderFloorsAgain` (packages/shared/src/map/settle.ts) finds the floors that came, went or changed and works
   out only the ground round them. It does all of it again when the ground itself, its paths or its tunnels changed, when the
   edit reaches over a third of the map, or when a height differs further out than an edit can reach.
   `packages/shared/test/groundAgain.test.ts` holds it to the full calculation; run over every map with
   `GROUND_EDITS=60`: 2,700 random edits on 45 maps, 1,342 of them moving the ground, the same heights each time.
2. **The selection was drawn twice** by one edit, before and after it was put right. Once now, after.
3. **The palette** counted every list's cards again when one list had changed. It counts that one.

## Left

The largest parts now: the faces' sort (`updateVisibleFaces`, 131), the outlines above (62) and the things' walk
(`setEntities`, 95 in two goes).
