# Aldergrove Hall in warm buff limestone (step 155)

30 December 2026. Owner: "Use warm buff limestone across the visible front and long wing. Keep the entrance straight."

![High, day](day-high.jpg)

![High, 19:00](dusk-high.jpg)

![High, inside](inside-high.jpg)

![Turret, High](turret-high.jpg)

Low: [day](day-low.jpg), [19:00](dusk-low.jpg), [inside](inside-low.jpg).

- **The stone**: Dressed Limestone (`core.pbr_limestone`, tint `#f4f0ea`) on the tower front, the turret and both floors of the long wing, buttresses and battlements with them. The pale bands, coping and red brick are as they were; nothing moved.
- **Unchanged**: the short wing with the officer's apartment stays in rubble; the two stones meet at a buttress in the inner corner and at the one on the north side. The lobby, the stair and the rooms keep their stone inside. The first pictures showed limestone on four inside walls of the tower front; its walls are now built of an outer part and an inner 10 cm in the rooms' stone (the same shape as before). Only the sides of the narrow slit and the window in that wall are limestone to 10 cm from the room.
- **In MapMaker**: an option, Stone outside (Rubble / Buff limestone), on Dorm Bay, Dorm Bay (two rooms shut), Dorm Entry Bay, Dorm Corner Bay and the Stair End Bay with the tower. Nine placements on the map have it; nothing else in the map file changed. The map stays at format 82.
- **Older games**: the public page of today (3b20afefd2) opens the map, warns, shows the hall in rubble as now, and its MapMaker saves the map back byte for byte with the nine choices kept.
- **Explode and Save as set piece**: the front goes back to rubble, whole, and the message says so. A map file has no word for a room's own facade stone, so none is written.
- **A known difference, at dusk** (19:00): the front, which then lies in shade, is clearly darker than it was in rubble, and the lit wing takes on more of the sky's pink. Collegiate Rubble is lifted in shade (its `shadeLift`), Dressed Limestone is not.
- On Low the bands stand out less from this stone than from rubble, as the trial showed.
- Not measured again: draws and triangles. The trial had them equal to the last one; since then only the inner parts of the tower's walls are new.

Test: `packages/shared/test/facadeStone.test.ts`. Pictures at 15:00 and 19:00, 960 x 540 each.
