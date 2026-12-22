# River Silt with broad flow marks: one version to compare (prototype, 22 December 2026, lane A)

GPT's request (MASTER, "ART01 · River Silt"): lane B measured the shipped silt as one plain brown at Low, Medium and
High (contrast 0.011 to 0.014 against a guide of 0.020). Compare it with **one** version with slightly stronger, broad
flow lines; colours, 4 m scale, 0.12 shine, sand response and the ID `core.river_silt` unchanged.

`proto/art01-silt-flow`, from main 4032b904c; one function, `siltPaint` (packages/client/src/materials/patterns.ts).
Nothing here is to land before the comparison and a picture review.

![Shipped above, the flow version below: down at 20 degrees, along the streaks at 9 degrees, 24 m from above](compare.jpg)

The picture is painted by a small renderer from the same pixels (flat light, no shine), not by the game.

| | Shipped | Flow version |
|---|---|---|
| Tile's mean brightness | 0.347 | 0.360 |
| Tile's contrast (sd) | 0.006 | 0.022 |
| Painting it once, 128 px (a busy machine) | 4.3 ms | 7.2 ms |

- **What it draws:** two sets of long soft streaks, wet and darker or drier and a touch lighter, with a thin line where
  the last water stood. No finer grain than before (GPT's shimmer warning).
- **Tried and dropped:** three broad meandering lines with a pale rim. From the ground they read as dunes, too close to
  Rippled Sand, and as a corrugation from above.
- **The repeat:** the two seeds are the pair, of 150, with the least variation at the tile's own size (24 % of it; the
  worst pair has 73 %), so no single streak shows every 4 m.
- **Why 0.022 in the tile:** from lane B's figures for clay and silt, about 0.076 of a patch's relative contrast is light
  and shade, not pattern; 0.022 should bring the clean patch to about 0.10 to 0.11 (their guide, 0.020 on 0.190).

**For lane B:** the same clean Jade patch at Low, Medium and High, then both seat orders, leaving out the sand's edge.
