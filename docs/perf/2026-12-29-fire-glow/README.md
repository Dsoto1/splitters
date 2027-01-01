# The glow of burning patches, worked out by the graphics card (12:20 UTC 12-29, perf session)

Branch `wip/fire-glow` 411621209, on top of `wip/fx-live` 864fd7d24. Switch: `?perfoff=embershader` (off: as before). All numbers from the software browser.

**In short:** the picture is the same, and the page's part of the glow for eight burning patches falls from 0.34 to 0.02 ms a picture.

## What changed

Until now the processor painted a small picture (48 by 48 points) for each burning patch and sent it to the card: with every picture while the patch caught and died down, about eight times a second between.

Now each patch gets one picture, painted once as it catches: its two patterns of cracks, its noise, and when each spot goes out. How far the fire has spread, how far it has died down, the mix of the two patterns and the colour are numbers handed to the shader. The formula is the old one. Nothing is thinned out in time, so nothing steps.

## Is it the same?

- **By the numbers:** a unit test works out the shader's formula at every point of three shapes, through catching, burning and dying: at most 7 of 255 away from the painted one, from rounding the stored numbers.
- **In pictures:** `glow-1.jpg` (flames hidden; Reduce flashing on) and `glow-2.jpg` (Reduce flashing off; from 12 m). The same three patches at the same moments, drawn both ways in one page; the third row is the difference, four times as strong. What shows there on the bushes is their swaying.
- **The one difference:** a thin line along the rim while it goes out, at most 24 of 255 with Reduce flashing on and 31 with it off, in the last 1.4 seconds. The edge of what still glows is now worked out for every pixel instead of blended between 48 points. I could not find it by eye without the difference row.

## Cost

| Eight patches, a whole life of 4 s, in turns on one page | ms a picture (each run) |
| --- | --- |
| painted by the processor | 0.31 to 0.41 |
| worked out by the card | 0.01 to 0.03 |

In the St. Jasper's fight the painting was 0.70 of the fires' 1.25 ms, with 11 patches burning; nearly all of that should go, but it was not measured again in the fight. The card has a few more sums to do for each pixel a patch covers; not measured on a real card.

## Checks

- 150 tests in 24 files that name the changed files: green.
- Flows `flashing`, `flashing3` (falling fire), `flashing10` (burning oil), `flashing12` (cook-off), each with Reduce flashing on and off: green. `blastview` and `warmvariants` (no shader built during a fight): green.
- The WebGPU version of the shader is only checked as text (that it finds the line it replaces); it has not been drawn.
