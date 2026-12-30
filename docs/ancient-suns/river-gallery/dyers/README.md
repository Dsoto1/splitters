# The Dyers' Landing: the walk, second step (30 December 2026)

A new version of the River Gallery walk, aimed at the feel of the owner's target painting. The old walk stays as it is.
The new map has its own id and name. Nothing in `maps/` is touched, no code, no format number.

![The painting, the new walk and the old walk from one camera](walk-step2.jpg)

All game pictures come from a software renderer. The new walk plays at 08:00 on the map's clock, the old one at its own 09:30.
The top right picture runs with lane A's river colour (`"tint": "#2a8f86", "bank": "soft"`), which needs a format number.
The others run in today's game. The first step's picture is [walk-step1.jpg](walk-step1.jpg).

## What changed since the first step

- **Light:** a low morning sun from behind right, on the red wall and across the stones, with more haze and mist. [Three hours were tried](walk-hours.jpg); in the afternoon the wall lies in shade. A map can choose its hour, cloud, haze and mist, but not the sun's colour or the picture's brightness.
- **The red wall:** the house's long wall faces the landing. Red goes down to a low, dark, damp foot. The jade band runs across the wall, the panel is 2 m wide, and pale quoins stand at both corners.
- **The stones:** irregular slabs as one ground, in warm sand. Small raised stones only along the water. The manor's cellar floor is dark by nature and a tint can't lighten it, so this is the Roman rubble finish.
- **The way in:** steps 6 m wide, slim pillars, and the pyramid free in the opening.
- **The stall:** cloths face the viewer, with three clay jars of powder on the bench.
- **Gone:** the great tree's root arches, until the root piece stands.

## Where it differs from the owner's walk

Same scale, the same length and way. River width 22 m, depth 2.2 m and current 0.8 m/s are unchanged.

- The river's western half turns north-west.
- The dye house stands in the west shelter's place.
- The jetty stands 26 m further east. Jetty to clearing is 87 m, as before.
- The gallery has an open front between pillars and a thatched roof.

## Measured

| | Old walk | New walk |
|---|---|---|
| Draws, High, four places | 180 to 240 | 186 to 235 |
| Draws, Low, four places | 101 to 139 | 104 to 128 |
| Triangles, High | 729,000 to 924,000 | 713,000 to 912,000 |
| Picture time, High, software | 750 to 1,100 ms | 750 to 1,083 ms |

One player, one page load each. All 12 places I tried reach each other by the bots' ways.

## What still separates it from the painting

- The water in today's game is white and striped. Lane A's colour cures most of it.
- The leaves stay dark, and the sky behind them is a deep blue.
- The panel has a plain pattern, not a carving, and the great tree has no roots.
- The cloths are boards. The wine red one is cut off by the picture's edge.
- The boat is short and round, and the powder in the jars is blocky.
- The river takes less of the picture than in the painting, and the top sunken step lies at the surface like a plank.
- On Low there are no shadows, so the red wall is flat and bright.

Not tested: a real player, a real graphics card, two players, opening and saving it beside the old map in MapMaker.
