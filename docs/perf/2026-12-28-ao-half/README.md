# High's corner shading, denoised at half size (28 December 2026)

Part of the owner's 45 frames a second at St. Jasper's on High (STJ-FRAMES). Switch: `?perfoff=aohalf` (as before). High on a computer with
one view; split screen has no corner shading. Code: `packages/client/src/game/halfShading.ts`, two lines in `atmosphere.ts`.

## What cost most

The shading of corners (SSAO) was already worked out at half the picture's width and height, 16 samples a pixel. Denoising it was not: two
passes over the full picture, each reading shading and depth at 16 places, about 66 reads for every pixel of the picture. An earlier try to
denoise at half size in the engine's own way was grainy: its steps get twice as wide there, and the depth it goes by is read
smoothed, a mix of near and far along every edge.

## What it does now

- The first pass keeps the depth of its pixel beside the shading, in the same small picture.
- Both denoising passes run at half size, 15 reads each, and take in only neighbours at the same depth (a surface seen at a slant counts as one).
- The last step gives each pixel of the picture the shading of those of its four half-size neighbours that lie at its own depth. So nothing
  runs over an edge, a rail or a leaf.

About 13 reads for a pixel of the picture where there were 66, and at 2400 × 1197 about 17 MB less graphics memory. If a new version of the
engine changes the shader's text, the step finds that out and shades at full size as before.

## Looked at

Six views of St. Jasper's on High at 1600 × 900, the clock held, both ways (`look.jpg`: full size left, half right; a library corner, a
brick hall from the lawn, a window from close by). No halo, no grain, no band along an edge. What differs between the two pictures of a
pair is the plants, which the wind had moved, and on walls and furniture a noise of one to three steps of 255, seen only when made stronger.

| View | Full size, ms a picture | Half size |
|---|---|---|
| room 2 | 2,725 | 2,398 |
| room 6 | 2,345 | 2,047 |
| avenue | 2,576 | 2,304 |
| plaza | 2,197 | 1,904 |
| hall from the south | 2,744 | 2,379 |
| hall, near | 3,072 | 2,797 |

(The times are those of a computer without a graphics chip, good only beside each other: about a ninth of the whole picture less.)

**What it is good for.** On the owner's Mac the page's own work sets the pace at St. Jasper's, not the graphics chip (lane B's reading of the
recording of 28 December), so this step alone won't raise the frame rate there. It is room for the chip: larger windows, sharper resolution
under Auto, slower chips.
