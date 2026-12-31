# Aldergrove Hall in warm buff limestone (step 155)

30 December 2026. Owner: "Use warm buff limestone across the visible front and long wing. Keep the entrance straight."

![High, day](day-high.jpg)

![High, 19:00](dusk-high.jpg)

![High, inside](inside-high.jpg)

![Turret, High](turret-high.jpg)

Low: [day](day-low.jpg), [19:00](dusk-low.jpg), [inside](inside-low.jpg).

- **The stone**: Buff Limestone (`core.pbr_limestone_buff`, tint `#f4f0ea`; Dressed Limestone's picture, colour and size with a lift in shade) on the tower front, the turret and both floors of the long wing, buttresses and battlements with them. The pale bands, coping and red brick are as they were; nothing moved.
- **Unchanged**: the short wing with the officer's apartment stays in rubble; the two stones meet at a buttress in the inner corner and at the one on the north side. The lobby, the stair and the rooms keep their stone inside. The first pictures showed limestone on four inside walls of the tower front; its walls are now built of an outer part and an inner 10 cm in the rooms' stone (the same shape as before). Only the sides of the narrow slit and the window in that wall are limestone to 10 cm from the room.
- **In MapMaker**: an option, Stone outside (Rubble / Buff limestone), on Dorm Bay, Dorm Bay (two rooms shut), Dorm Entry Bay, Dorm Corner Bay and the Stair End Bay with the tower. Nine placements on the map have it; nothing else in the map file changed. The map stays at format 82.
- **Older games**: the public page of today (3b20afefd2) opens the map, warns, shows the hall in rubble as now, and its MapMaker saves the map back byte for byte with the nine choices kept.
- **Explode and Save as set piece**: the front goes back to rubble, whole, and the message says so. A map file has no word for a room's own facade stone, so none is written.
- **Shade** (added later on 30 December): in Dressed Limestone the long east side was nearly dark brown by day, and so was the front at dusk, because rubble is lifted in shade (0.24) and that stone is not. The buff now has a material of its own with a lift of 0.14. Tried first: 0.10 (a touch darker than rubble in deep shade) and 0.24 (washes out the sunlit front and shines at night). Dressed Limestone itself is untouched; Step Temple and Sandfall use it. The pictures above were taken before this; the two sheets below show the change.

  Lightness of one patch of wall (0 black, 100 white), rubble / before / now:

  | | east, High | front, High | east, Low | front, Low |
  |---|---|---|---|---|
  | 15:00 | 36 / 28 / 37 | 46 / 49 / 55 | 36 / 28 / 37 | 45 / 54 / 54 |
  | 19:00 | 24 / 16 / 24 | 20 / 14 / 20 | 23 / 16 / 23 | 19 / 12 / 18 |
  | 22:00 | 19 / 12 / 19 | 31 / 25 / 33 | 19 / 12 / 18 | 30 / 25 / 32 |

  The sunlit front is a little paler than before, so its pale bands stand out less there.

  [Sheet, High](shade-high.jpg), [sheet, Low](shade-low.jpg): rubble, before (marked "today"), now (marked "new").
- On Low the bands stand out less from this stone than from rubble, as the trial showed.
- **Draws** of the stone's own material (5 places round the hall, 8 ways each, the map's other changes equal): High, the least of five frames differs by -1 to +1 and once by 6 in 40 views; median 219 before, 220 now. Low 185 and 185. The map now draws two limestones, since 43 blocks elsewhere are in Dressed Limestone.

Test: `packages/shared/test/facadeStone.test.ts`. Pictures at 15:00 and 19:00, 960 x 540 each.
