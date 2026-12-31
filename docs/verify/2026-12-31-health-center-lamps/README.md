# St. Jasper's health center: two lamps, and the white edges on Low (31 December)

## Two wall lamps (step 177)

One beside each side door, on the right as one comes in: the same wall lamp as at the red chapel's doors (step 176). They stand
0.8 m clear of the door frames, 2.35 m up, in the open, so they rest by day and are lit from dusk to dawn. 237 lights of 256.

![Night with the lamps: Low above, High below](night.jpg)

23:00. Two upper rows Low, two lower rows High: the east door near, far and close, then the west door.

## The white edges on Low

![Low: with the moon and without it](moon.jpg)

Left as it is, right with the moon's light switched off in the running game; above the health center, below the red chapel.

- **Cause: the moon, with no shadow.** With its light off the white edges are gone at both buildings, with every lamp still on. So it is neither
  an indoor lamp shining through the wall nor baked light.
- At 23:00 the moon stands in the south. It falls almost square on every face that looks south, and the trim is nearly white, so
  the thin south sides of frames and pillars show bright beside a wall that gets no moonlight at all. On High the building's own shadow
  covers them; Low draws no shadows.
- It shows on every house with pale trim, at night, on Low. The strength is set in `packages/client/src/backdrop.ts`
  (`sun.intensity = sky.light.sun * LIGHT_BALANCE.sun`; 0.48 at night).

Nothing was changed for it: a weaker moon on Low would change the look of every night map there.
