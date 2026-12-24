# Where walks and roads meet badly today

24 December 2026, Architecture session: St. Jasper's examples for PATH-JUNCTIONS, which lane A builds in MapMaker. For lane A, through lane B's lead.
Game pictures of the team's common copy, on High, from a software renderer. **Nothing is patched here; these places wait for the tool.**

**Of the 39 places where two of them meet, all looked at, 16 look wrong:** [one picture of each](50-junctions.jpg). Six kinds of fault, worst first.

| | Fault | Seen at |
|---|---|---|
| A | **The road sinks or heaves where something joins it.** The drive or walk presses its own height right through the road | 1, 2, 3 and eight more |
| B | **Two ends at an angle.** Each is cut square: outside the bend a wedge of grass stays open, inside it one lies on the other with its edge line on top, and the dashes in the middle miss each other | 4, 5 |
| C | **Edge lines run on** across the other road, at a crossing and in the mouth of a side road | 6, 7, 8, 9 |
| D | **An end that stops beside the road or sticks out past it** instead of running in | 10, 11, 12 |
| E | **Stone on stone.** The upper walk's edge draws a dark line through the courses; in a sharp bend the stones shrink to a point | 13, 14, 15, 16 |
| F | **A walk that crosses a road** stops at both edges; nothing marks the crossing | 2 |

## The places

x and z on the common copy; the walks and roads there are the ones on today's map.

| | Where | What meets | What one sees |
|---|---|---|---|
| 1 | (79, −102) | drive into Tamarack Street | the street sinks 46 cm: from eye height the road drops out of sight and comes back |
| 2 | (−62, −65) | walk across a road | a hump of 27 cm, 18 of them the road's own; no crossing |
| 3 | (154, −15) | walk into the road past the old parish church | a flat stretch of 6 m, then the road falls 24 cm within 2 m |
| 4 | (82, −9) | two roads end to end, and the cairn's drive | the clearest case of B: wedge of grass, doubled edge line, dashes that miss |
| 5 | (−197, −92) | two roads at a corner | the outer corner is missing |
| 6 | (−62, 88) | two roads cross | the upper road's edge lines go straight across; the lower one's stop at them, 3 cm further down |
| 7 | (86, 85) | two roads cross at a slant | the same, and the stub of a dash is left over |
| 8 | (−62, −98) | a road ends in Tamarack Street, two walks and a drive beside it | its edge line and a dash run on into the street |
| 9 | (−192, 92) | side road, T | an edge line across the mouth; square corners |
| 10 | (35, −9) | the cairn's drive, west end | cut off square, a gap of grass before the road |
| 11 | (61, −11) | the cairn's drive, east end | the same; one corner touches |
| 12 | (90, −141) | two drives | one sticks out 3 m past the other, and its edge shows as a dark line |
| 13 | (6, −65) | walk with a bend of 1 m radius, brick beside it | the stones fan out from one point |
| 14 | (32, −34) | two cobbled walks | a dark line across the courses |
| 15 | (−29, −101) | two walks join just before a street | courses at an angle; the end is square, so a wedge of grass stays open at the street |
| 16 | (−28, −49) | two brick walks cross | a dark line along one side |

**Flicker: none seen.** From 60 to 75 m, with the camera moved 10 cm, the same surface lay on top at 4, 6 and 8. The other places I did not test for it.

## How far a road heaves at a join

The most its middle departs from a straight line over 16 m: as the map is, and with that road laid alone. `scripts/road-humps.mts` prints it for any
map; run it before and after the fix. On the asphalt roads the join costs more than 5 cm at 14 of 33 joins, in 11 places:

| Where | Now | Road alone | | Where | Now | Road alone |
|---|---|---|---|---|---|---|
| (79, −102) | 46 cm | 7 cm | | (−62, −98) | 15 cm | 5 to 7 cm |
| (154, −15) | 26 cm | 6 cm | | (−60, −4) | 15 cm | 2 to 3 cm |
| (113, −104) | 23 cm | 6 cm | | (−129, 92) | 14 cm | 1 cm |
| (141, −104) | 17 cm | 3 cm | | (181, −104) | 10 cm | 3 cm |
| (−62, −65) | 27 cm | 18 cm | | (102, −15) | 9 cm | 2 cm |
| | | | | (−62, 88) | 7 cm | 1 cm |

Not a join's doing: (80, 46) 26 cm and (86, 85) 19 cm; the ground is like that there. Of the 17 joins on concrete drives only 12's is over 5 cm: 28 cm,
21 without the join.

## Where it comes from

- **A:** `layPathsIntoTerrain` (`packages/shared/src/map/paths.ts`) lays every path's height from the raw ground, in the map's list order; the last one
  wins, whatever its rank. In a road's bed its own height should win: the street over the road, the road over the walk, as `pathDrawLevels` already
  has it for what is drawn on top.
- **B, D, E:** each ribbon ends in a row straight across (`pathStrip`, `packages/client/src/pathMeshes.ts`), and the editor joins only a path's own
  two ends (`canJoin`, `packages/client/src/editor/pathTool.ts`).
- **C:** the edge lines and dashes run the ribbon's whole length (the same file) and know nothing of the other road; the upper road lies 3 cm over the
  lower one (`PATH_RANK_LIFT`).

## What I would ask of the tool, from these places

1. The higher rank keeps its height; the lower one comes up or down to it over its last metres. This is the one that is felt in play: 1 to 3.
2. Ends snap to an end or an edge, and the bend is closed with one round piece: 4, 5, 10 to 12.
3. In a crossing and in a mouth the edge lines stop; the dashes go on in the through road only: 6 to 9.
4. Two walks of one material lie at one height, without an edge between them: 14, 16.
5. A crossing for walkers where a walk goes over a road, as a choice: 2.

## What touches my own lists

- `steps-walks.json` already runs both ends of the cairn's drive into the road (10 and 11). If the tool snaps them first, leave out its steps 10 to 12;
  the rest of the list stands without them.
- The gym's walk (`steps-walk-gym.json`) crosses a road at (80, 46) as the walk at 2 does, and would want the same crossing.
- My new joins move no road by more than a centimetre, measured as above.

**To check the fix** I take the same 19 pictures again; their cameras are in `scripts/junction-views.json`.
