# A steam train of our own (STEAM-TRAIN, 28 December 2026)

MapMaker's **Steam Train** card had been off the palette since 23 December: its locomotive and wagons came from an old
asset pack that no new work may use (docs/coordination/2026-12-23-old-packs-out-of-building.md, "Wanted", 1). Now there
are two pieces of our own in their sizes, and the card is back.

## The pieces

| | Size, w × h × d | Triangles near / middle / far | From | Paints |
|---|---|---|---|---|
| `kit.train.locomotive` | 3.41 × 4.30 × 6.74 m | 5,048 / 1,059 / 372 | 0 / 36 / 95 m | red, green, black |
| `kit.train.flatcar` | 2.86 × 3.01 × 7.01 m | 2,520 / 588 / 122 | 0 / 32 / 90 m | red, weathered, green |

- Drawn by `tools/content/kit/train.mjs` (kinds `locomotive` and `flatwagon`), families in `content/kitprops/train.json`.
  They look the way the old ones did (front towards −z, wheels on y = 0), so *Replace all* and a later alias need no turn.
- **Files:** 315 kB and 164 kB each. Both kinds have a size limit of their own (`maxBytesByKind`: 320 and 170 kB; a
  shipping container has 320). A map loads only the paints that stand on it.
- **Collision** follows the shape: 18 boxes for the locomotive, 11 for the wagon; one can stand on the footplate, the
  cab's roof and the wagon's deck. No two faces lie in one plane at any level (`coplanarLayers`).
- With few sides a wheel no longer reached the rail, and the middle and far levels sank by 2 to 4 cm; every wheel now has a
  corner at the bottom.

## The card

As before 60 m along its facing and back, 8 m/s, 6 s at each end, and it runs over whoever stands in the way. New are the
blocks hidden in the drawn pieces (a mover's props never collide, its blocks do): frame, footplate, boiler (two crossed
boxes), cab and coal bunker, and a deck in each wagon at 1.17 m, 2 cm under the planks one sees. Painted pink and drawn
from 24 sides at every level, nothing of them shows from the side or from above, only dark parts from below.

**A train that stands on a map stays what it was:** its own models, blocks and speed
(`packages/shared/test/legacyPieces.test.ts` now builds the old card's train by hand). No map changes with this but the
test map, which carries one of everything: the new train beside the old one
(docs/map-briefs/coverage/steps-train.json). The headless map tool puts down mover cards now, turned to their facing.

## Not in this step

- The old trains on Dustwater, Undergate Transit and the stockyard, by *Replace all* or an alias, one release after these
  pieces have shipped.
- The passenger car, the ore, hopper and timber wagons, and a piece of track.
