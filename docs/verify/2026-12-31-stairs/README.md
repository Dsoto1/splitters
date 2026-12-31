# MapMaker's stairs: Roof access and Porch steps (31 Dec 2026)

The rest of the wish of 12 December ("more stair options"). Two new cards under Parts, Stairs and ladders. No map is
changed, a stair that already stands keeps its shape, and the map format stays 83.

- **Roof access**: click a bay on the top floor of a building with a flat roof. A stair goes up through the roof, with a
  small walled and roofed house over its opening and a door onto the roof. R turns it.
- **Porch steps**: click a door or an arch whose floor stands 0.5 to 2 m above the ground. Steps lead from the ground up to
  it. Shift+click takes them out.

How each works and when it refuses: docs/MAPMAKER_BUILD_TOOL.md.

## Pictures

`high.jpg` and `low.jpg` (graphics High and Low): a scratch map with two houses on a slope, made with the same commands the
cards run. The left house has a door and a straight stair to the roof, the right one an arch and a U stair.
From above, the steps from the side and as a player walks up, the stairs from inside, the stair houses on the roof.
(The houses stand on a slope with no plinth, so their south wall hangs a little above the grass: that is the scratch map, not the parts.)

`mapmaker.jpg`: both cards in MapMaker itself, with real clicks: the ghost and the result of each.

## What was checked

- Bots in a real match, four at a time: up the porch steps, in at the door, up a straight, a U and an L stair onto the
  roof, and back out (packages/shared/test/stairAccess.test.ts).
- In a browser: both cards build on a click, Shift+click takes porch steps out, undo gives the house back unchanged.
- That browser run showed two false warnings right after placing Porch steps, now mended in the checks themselves: "the ground
  comes up through its ground floor" (steps have no floor: such bays are left out now) and "faces in the same plane" (the
  end of a wall's base course, which the next bay's covers: an overlap nobody can see is left out now, for every map).

Not run: the browser flows of e2e/, the whole prepush.
