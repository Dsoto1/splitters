# Nine points of the last two days on main, looked at in a browser

A helper of lane A's lead, 25 Dec 2026. Main 2f69401580, GitHub's own build of it, software drawing. Every picture named here was
looked at by the helper. **In work:** points without a line below aren't looked at yet.

| Point | What was done | Result |
|---|---|---|
| 1 Roofs from the Build tool | four houses by hand (gable, lean-to, an L, two storeys), hip, dome, undo, redo, Test and back; from front, end, back, above and inside | **right on Low** (`1-roofs-low.jpg`); High waits |
| 2 The palette's cards | all 14 tabs, 1,839 cards; the 26 pieces pictured from behind; the new campus pieces | **right**, but for the two finds below (`2-cards.jpg`); placing them waits |
| 7 Walls along flat roofs | walked without a browser, by the game's own movement, every 80 cm (Halcyon Station 30 cm) on Riot Junction, Maple Court, Neon Spire, Halcyon Station and Serene City | **solid where drawn, open where not**; pictures wait |

## Finds so far

- **Nine building tiles have a bare grey slab for a card** (Brownstone, Midrise, Office Block, Glass Tower, Spire Tower, Stepped
  Tower, Twin-Block Tower, Corner Shop Block, Apartment Block). Old: the same on 17 Dec. `renderTile`
  (`packages/client/src/frontend/modelThumbs.ts`) draws a tile's solid boxes only, never the model it wears.
- **Two new cards show a back:** *Dorm Room Set* its desks from behind, *Side Stair (3 floors)* mostly a blank wall. The first
  needs `"pictured": "back"`; for tiles that word doesn't exist yet.
