# The plans on the menu's map cards measure from the ground (31 December 2026)

The plan on a map card (`packages/client/src/frontend/mapPlan.ts`) took everything within a metre of the map's **zero** for the ground floor. On a hill a house therefore had no walls and nothing in it, only see-through floors. It now asks the minimap's own rule, `onGroundFloor` in `packages/client/src/game/planGround.ts`; there is no second rule.

What was drawn from zero stays: a floor up to 1 m is solid as before, and a block or a prop may still start up to 1.5 m over zero (the card has always been that half metre more generous than the minimap).

All 90 maps were drawn before and after, 480 x 270. **16 change; the other 74 are the same to the pixel.** Most: Iron Coast (6.8 % of the picture), Sunken Kingdom 5.5, Shingle Point 3.7, Backwoods Lodge 3.3, The Spillway 2.5, Dustwater 1.6, Frost Basin 1.2, St. Jasper's 0.7. The 16 were looked at; the first two, Dustwater and Shingle Point at double size. Houses gain walls, furniture and solid floors; nothing vanished.

![The 16 that change](changed.jpg)
![All 90, before and after](all.jpg)

Test: `packages/client/test/mapPlan.test.ts` (a room on a hill is drawn as the same room on the flat; the storey above as before), red on the old code.

Not looked at: the cards in the running menu, a phone.
