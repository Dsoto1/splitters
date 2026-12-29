# Two faults seen after a lost graphics context, looked into

Capacity's sightings of 26 December (docs/verify/2026-12-24-stj-capacity/middle-squares.md), both on High. Main fd0ea6319, software drawing.
**No code changed.** `wip/context-looks` holds a change that was taken out again: nothing to join.

## Brighter floors on `vinefall_sanctum`: explained, passes by itself

The sky's reflection cube (`skyEnvironment.ts`) is drawn anew after a loss. Until the sky's own picture is loaded again, the clear colour
stands in for the sky, and what faces up reflects it too brightly.

| the cube, mean of its up and down faces (0 to 255) | up | down |
|---|---|---|
| before the loss | 127.4 | 46.7 |
| while the sky's picture is on its way | 199.3 | 46.7 |
| once it is in | 127.4 | 46.7 |

The same page with a wrong cube made on purpose, seen from above: 0.7 % of the picture brighter by more than 4, at most 50 of 255; nothing
darker. It fits the sighting: brighter in some runs and not in others, by when the picture was taken.

**It heals without us.** Babylon draws the cube again in every frame until all that belongs in it is ready (`objectRenderer.js`: a mesh that
isn't ready resets the refresh counter). Watched to the end on two maps: right at the first look after the sky's picture was in, 21 s after the
loss here and 69 s on the coverage map, on a slow machine where some 450 pictures wait in line. The sky itself is missing for as long.

My first reading was wrong: I looked for 28 s only, took it for lasting and built a redraw. The control with it switched off showed it does nothing.

**If anything is to be done:** let the sky's picture come back before the others. Not built; a lost context is rare and the loading short on a real machine.

## The lamp post at St. Jasper's, nearly black in its lower part: not seen again

**Every lamp model of the sighting and of today, photographed from the same places before a real loss and a minute after it, looks the same:**
five of our own at St. Jasper's, two `prop.lantern_post` at Backwoods, two `prop.lightpost` at Blackout. Drawn on their own maps: the older two were not put back at St. Jasper's.
One loss a map, so a fault that comes once in many losses could still be missed.

- The lamps there now are our own (`kit.lamp.*`): five photographed from the same places before and after a loss, the darkest part of each
  post the same within 0.3 of 255. They are nearly black below at all times, by their colour and the tone curve (docs/perf/2026-12-28-dark-walls).
- On 26 December the map still had `prop.lantern_post` (14) and `prop.lightpost` (6), which other maps have today.
- A wrong reflection cube doesn't darken a lamp post: at St. Jasper's guns, banners and windows change, the post hardly.
- No picture of the sighting was kept.
