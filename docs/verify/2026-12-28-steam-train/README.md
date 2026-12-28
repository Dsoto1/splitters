# A steam train of our own (STEAM-TRAIN, 28 December 2026)

MapMaker's **Steam Train** card had been off the palette since 23 December: its locomotive and wagons came from an old
asset pack that no new work may use (docs/coordination/2026-12-23-old-packs-out-of-building.md, "Wanted", 1). Now there
are two pieces of our own in their sizes, and the card is back; with them came the rest of the big railway: a passenger
car, three more wagons, two widths of track and bare rails for a mine.

## The pieces

| | Size, w × h × d | Triangles near / middle / far | From | Paints |
|---|---|---|---|---|
| `kit.train.locomotive` | 3.41 × 4.30 × 6.74 m | 5,048 / 1,059 / 372 | 0 / 36 / 95 m | red, green, black |
| `kit.train.flatcar` | 2.86 × 3.01 × 7.01 m | 2,520 / 588 / 122 | 0 / 32 / 90 m | red, weathered, green |

| `kit.train.passenger_car` | 3.11 × 4.30 × 6.78 m | 3,663 / 720 / 164 | 0 / 36 / 92 m | red, green, yellow |
| `kit.train.hopper_wagon` | 3.12 × 3.37 × 7.01 m | 2,330 / 618 / 132 | 0 / 32 / 90 m | red, weathered, green |
| `kit.train.ore_wagon` | 3.12 × 4.28 × 7.02 m | 2,556 / 664 / 134 | 0 / 32 / 90 m | ore, coal, stone |
| `kit.train.timber_wagon` | 3.12 × 4.10 × 7.03 m | 2,898 / 786 / 174 | 0 / 32 / 90 m | red, weathered, green |
| `kit.train.track` | 2.60 × 0.26 × 10.40 m | 1,204 / 172 / 60 | 0 / 30 / 80 m | worn, tarred |
| `kit.train.track_narrow` | 1.67 × 0.25 × 1.67 m | 294 / 42 / 24 | 0 / 24 / 60 m | worn, tarred |
| `kit.train.rails` | 1.05 × 0.15 × 6.00 m | 84 / 12 / 8 | 0 / 24 / 60 m | worn |

- Drawn by `tools/content/kit/train.mjs` (kinds `locomotive` and `flatwagon`) and `tools/content/kit/wagons.mjs` (`passenger`,
  `hopperwagon`, `railtrack`; frame, trucks, couplers and brake wheel are the flat wagon's), families in
  `content/kitprops/train.json`.
  They look the way the old ones did (front towards −z, wheels on y = 0), so *Replace all* and a later alias need no turn.
- **Files:** locomotive 315 kB, passenger car 253, ore and timber wagon 183 to 185, flat wagon 164, hopper 153, track 104,
  narrow track 28, rails 10. The big kinds have a size limit of their own (`maxBytesByKind`; a shipping container has 320). A map loads only the paints that stand on it.
- **Collision** follows the shape: 18 boxes for the locomotive, 11 for the flat wagon, 12 for the passenger car, 14 for the
  hopper (one can stand in it), 8 and 9 for the loaded ones; one can stand on the footplate, the cab's roof and the wagon's
  deck. Track and rails are walked through, as the old ones are, and join their like end to end. No two faces lie in one plane at any level (`coplanarLayers`).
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
- A broken piece of track (the old one stands on no map), and the small railway: coal car, lumber car, small flat car,
  container cars, tank car, small locomotive, diesel, subway car and tram (docs/coordination/2026-12-23-old-packs-out-of-building.md).
