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
