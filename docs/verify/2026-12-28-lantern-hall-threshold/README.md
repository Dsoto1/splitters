# Lantern Hall: grass in the doorway to the annex (28 Dec 2026)

The owner's screenshot (through GPT, 20:20 UTC): grass between the library's dark wood floor and the lowest white step.

![From the library, from the annex and the right jamb, High and Low, before and now](threshold.jpg)

**Cause:** a gap between two floors. The ground lies where it should, 2 to 3 cm under the floor. The library's rounded end is drawn in floor strips that stop 25 cm inside its own wall, where nobody sees them.
Its version with a doorway in that wall got no floor for the doorway. The annex's first slab begins on the wall's other side. So a strip of 2 m × 25 cm had no floor, and the lawn showed.
The rule that lowers the ground under floors (`terrainUnderFloors`) had nothing to work with there: no floor, no rule.

**Repair:** the library's set piece (`setpiece.library_faceted_end`, choice "Annex door: North") has one more block, a piece of the same plank floor in the doorway. Steps, walls and the passage are as they were.
The map's file doesn't change; it has one solid block more in play. A test walks the doorway in all four turns: it failed before, it passes now.

**Elsewhere on the campus:** no. `strips.mts` looked under every roof and lintel for ground between two floors up to 60 cm apart, on straight floors: this doorway was the only place.

**Elsewhere in the game:** the tile itself, "Rounded Hall End (doorway)" (`core.hall_end_round_door`), still has the gap for whoever places it alone. Its repair is one more floor box, `[3, -0.5, 3.75, 5, 0, 4]` in the tile's own frame; the block in the set piece could go then.

Looked at: these pictures, no match, no phone.
