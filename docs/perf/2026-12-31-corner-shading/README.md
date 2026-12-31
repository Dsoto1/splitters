# High's corner shading, smoothed along the surface (31 December 2026)

The owner's report: a white seam at the top of the wall in St. Jasper's third-floor corridors shimmers while walking. Lane B
found the cause and proposed the way (`wip/seam-relief`, b2f6fc7e9b). Code: `packages/client/src/game/halfShading.ts`. Only High with
one view has corner shading; Medium, Low, phones and split screen are as they were.

**Cause.** The smoothing took only neighbours at the pixel's own depth, to about 3 mm. On a wall seen at a slant the depth
changes more than that from pixel to pixel, so hardly anything was smoothed, and streaks stood in the picture that crawled.

**Now** each neighbour is compared with the depth the surface itself would have there (1/depth runs straight across a flat
surface's picture). Changed from the proposal, after looking at edges:

- **Thin things** (a rail, a blade of grass, a twig): both sides are something else, and the proposal took the jump to it for the
  surface's slope. A rail one pixel wide, 0.5 m before a wall, kept 49 % of its own shading; before 92 %. Where neither side runs
  straight (to a centimetre) the old rule holds.
- **The sky** counts as the farthest thing. With no depth, or past the 128 m that are packed, it took in the shading of leaves
  before it: a faint dark rim. The last step had that before too; it is gone there as well.
- **No more reads:** fifteen a pass, as before (the proposal: nineteen).

## Measured (software browser, one page, the clock held, today against today equal to the pixel in every still)

The seam, eye 45, 9.65, -84: a band 60 pixels wide along it, 12,097 pixels; pixels a step that jump by more than 3 / 6 / 10
levels, five steps of 12 mm (glide) or 0.03 degrees (pan).

| | before | now |
|---|---|---|
| glide, 1200 x 675 | 2,657 / 634 / 182 | 1,857 / 590 / 199 |
| pan, 1200 x 675 | 330 / 32 / 15 | 248 / 64 / 35 |
| glide, 2400 x 1350 (48,516 pixels) | 10,592 / 2,921 / 1,000 | 8,235 / 2,815 / 1,008 |
| brightness | 154.0 | 154.7 |

- The small jumps, which are the shimmer, go down by 30 % (22 % at the larger size). The rest here is the plaster's relief
  under the lamp, lane B's part (`levelMerge.ts`).
- **One thing is a little worse:** the edge between wall and ceiling is sharper now, and some 20 to 30 pixels more on it jump in a pan.
- The proposal's numbers on this band are the same as ours.
- Sky beside trees, seen through a window: 3 pixels darker than before by more than 5 levels, 518 lighter (the old rim gone);
  the proposal: 285 darker.
- A picture's time, six in turns: 2,425 and 2,426 ms before, 2,456 now, inside the spread. Software: nothing sure about a real card.

## Looked at (`before-now.jpg`; with the proposal between them: `looked-at.jpg`)

The seam, a corner of the same corridor, trees against the sky, an iron fence near and far, a room with windows, a lawn with
houses, a street of the market town; on St. Jasper's a room and a lawn at dusk and the room at noon too. No rim round anything. On a lamp's
bright face, close under its frame, the shading stands in small steps instead of streaks; seen only enlarged.

Split screen was opened with two players on High: the corner shading is attached to neither view.
The browser flows `flashing` and `visual` pass.

Not looked at: a crowd (no player stood near in the street), a real graphics card, a clip in motion.
