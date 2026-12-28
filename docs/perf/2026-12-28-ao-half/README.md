# High's corner shading, denoised at half size (28 December 2026)

Part of the owner's 45 frames a second at St. Jasper's on High (STJ-FRAMES). Switch: `?perfoff=aohalf` (as before). High on a computer with
one view; split screen has no corner shading. Code: `packages/client/src/game/halfShading.ts`, two lines in `atmosphere.ts`.

## What cost most

The shading of corners (SSAO) was already worked out at half the picture's width and height, 16 samples a pixel. Denoising it was not: two
passes over the full picture, each reading shading and depth at 16 places, about 66 reads for every pixel of the picture. An earlier try to
denoise at half size in the engine's own way was grainy (docs/LOOK.md): its steps get twice as wide there, and the depth it goes by is read
smoothed, a mix of near and far along every edge.

## What it does now

- The first pass keeps the depth of its pixel beside the shading, in the same small picture.
- Both denoising passes run at half size, 15 reads each, and take in only neighbours at the same depth (a surface seen at a slant counts as one).
- The last step gives each pixel of the picture the shading of those of its four half-size neighbours that lie at its own depth. So nothing
  runs over an edge, a rail or a leaf.

About 13 reads for a pixel of the picture where there were 66, and at 2400 × 1197 about 17 MB less graphics memory. If a new version of the
engine changes the shader's text, the step finds that out and shades at full size as before.
