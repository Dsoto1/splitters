# Lantern Hall: grass in the doorway to the annex (28 Dec 2026)

The owner's screenshot (through GPT, 20:20 UTC): grass between the library's dark wood floor and the lowest white step.

![From the library, from the annex and the right jamb, High and Low, before and now](threshold.jpg)

**Cause:** a gap between two floors. The ground lies where it should, 2 to 3 cm under the floor. The library's rounded end is drawn in floor strips that stop 25 cm inside its own wall, where nobody sees them.
Its version with a doorway in that wall got no floor for the doorway. The annex's first slab begins on the wall's other side. So a strip of 2 m × 25 cm had no floor, and the lawn showed.
The rule that lowers the ground under floors (`terrainUnderFloors`) had nothing to work with there: no floor, no rule.

**Repair:** in the tile itself, "Rounded Hall End (doorway)" (`core.hall_end_round_door`): one more floor box in the doorway, 2 m × 25 cm, the same plank floor. Steps, walls and the passage are as they were.
The map's file doesn't change and has no more blocks. A test walks the doorway from the library into the annex in all four turns: it failed before, it passes now.
(The first repair, a block in the library's set piece, is out again. The pictures show it; the floor lies in the same place.)

**Elsewhere on the campus:** no. `strips.mts` looked under every roof and lintel for ground between two floors up to 60 cm apart, on straight floors: this doorway was the only place.

**Where else the tile stands:** two places in all. In St. Jasper's, inside the library's set piece (`setpiece.library_faceted_end`, choice "Annex door: North"; no other map chooses that). Alone on the coverage map, there against an annex too.
In both, the new floor touches its neighbours and overlaps none, so no two faces lie in one plane.

Looked at: these pictures, no match, no phone.

## After the merge with main (1df666afe): grass again, from the new lawn rule

Main has a new rule for the lawn at floors since map format 80 (LAWN-EDGES, `settle.ts`, `meetFloors`). With it grass shows in four places indoors, on main as well:

| Where | Floor under grass, at most |
|---|---|
| Lantern Hall's library, the rounded corner to the west (-51.5, -41.5) | 1.1 m², 2.5 cm over the wood |
| The doorway to the annex, right jamb (-43, -35.6) | 0.8 m² without the tile's new floor; with it a sliver on the sill and on the lowest slab |
| A hall's corner by a planted bed (-43.5, -68.6) | 0.2 m² |
| The gym's court at the wall (108.4, 10.9) | 0.1 m² |

![Lantern Hall on the merged state: the corner and the annex's doorway](new-lawn-rule.jpg)

**Cause:** a planted bed is a floor too for that rule. It lifts the ground's point under the bed to just under the bed's top, so that the lawn meets the bed's edge, and doesn't look at the lower floor of the house half a metre on.
The point inside the house lies 5 cm under its floor where a seam between two floors runs over it. Between the two the lawn passes over the wood. At the annex the steps' upper slab does what the bed does.

`lawn-over-floor-case.mts <tree>` is the small case: a house floor in two parts, a bed before it, the lawn before the bed 20 cm higher. New rule: 2.6 cm of lawn over the floor. Old rule: 1.7 cm under it.

**A cure, ready but not in the game** (the file is the game's; it waits for the lead's word): `docs/map-briefs/st_johns/patches/lawn-keep-under.patch`, one function of 40 lines. What came up to meet one floor's edge goes back down as far as it would run over a lower floor beside it, never lower than the ground was. Tried on a throwaway copy, all 50 maps with ground of their own:

| | Main's rule | With the cure |
|---|---:|---:|
| The small case, lawn over the house floor | 2.6 cm over | 1.7 cm under |
| St. Jasper's, the four places, on the walk's map | 1.6 m² | 0.01 m² |
| St. Jasper's, ditches of 12 cm and more along floors | 160 m | 161.8 m |
| Iron Coast, the same ditches | 69.3 m | 73 m |
| The other 48 maps | | unchanged |

(Lawn over floors is counted on a grid of 10 cm at the four places.) Not run with it: the unit tests, bots' ways, pictures.

The scripts: `lawn-over-floors.mts <tree> <map.json>` lists the places on one map; `lawn-all-maps.mts <tree> <out.json> <part> <of>` counts every map of a tree; `lawn-compare.py` sets two such runs side by side.
