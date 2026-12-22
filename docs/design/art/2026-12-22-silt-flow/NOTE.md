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

## Second round (22 December 2026, 08:58 UTC)

Lane B's matched views (docs/core-feel/2026-12-22-silt-flow.md): from the ground the first round reads as mud where the
shipped silt is one brown, but its marks lie along the map's x axis, across a river that runs along z, and from above a
round swirl and two or three bright streaks bring the 4 m repeat out. Their order followed: the repeat first, then the
direction. The wet look still needs a real graphics card.

![Shipped, first round, second round: down at 20 degrees, at 9 degrees, 24 m from above](compare-2.jpg)

| | Shipped | First round | Second round |
|---|---|---|---|
| Tile's mean brightness | 0.347 | 0.360 | 0.360 |
| Tile's contrast (sd) | 0.006 | 0.022 | 0.023 |
| Of its variation, in waves of 2 m or longer | 4 % | 21 % | 13 % |
| The half metre that stands out most (in the tile's own spreads) | 1.33 | 1.81 | 1.57 |
| How far its marks follow one direction (0 none, 1 one line) | 0.42 | 0.65 | 0.09 |

- **What it draws:** soft wet hollows about half a metre across between drier humps, no line of streaks, with the thin
  darker line where the last water stood. The patches sit on two lattices turned 16 and 20 degrees off the axes, in
  opposite ways, that still repeat every 4 m, so no row or column shows.
- **The repeat is weaker, not gone:** any 4 m tile repeats. With the seeds of 270 tried that leave no patch standing out,
  it reads as an even mottle at 24 m across in this renderer. Whether it still shows from 10 m up is lane B's to see.
- **Cost:** one paint of the 128 px tile, about the same as the first round.

**For lane B, when a slot is free (no map uses River Silt, nothing waits on it):** the same stops as the first round, and
one on a river running along x if it is cheap.
