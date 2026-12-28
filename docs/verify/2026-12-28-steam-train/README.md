# A steam train of our own (STEAM-TRAIN, 28 December 2026)

MapMaker's **Steam Train** card had been off the palette since 23 December: its locomotive and wagons came from an old
asset pack that no new work may use (docs/coordination/2026-12-23-old-packs-out-of-building.md, "Wanted", 1). Now there
are two pieces of our own in their sizes, and the card is back; with them came the rest of the old railway: a passenger
car, three more wagons, two widths of track, bare rails for a mine, and the working stock of yards, docks and stations.

## The pieces

| | Size, w × h × d | Triangles near / middle / far | From | Paints |
|---|---|---|---|---|
| `kit.train.locomotive` | 3.41 × 4.30 × 6.74 m | 5,048 / 1,059 / 372 | 0 / 36 / 95 m | red, green, black |
| `kit.train.flatcar` | 2.86 × 3.01 × 7.01 m | 2,520 / 588 / 122 | 0 / 32 / 90 m | red, weathered, green |
| `kit.train.passenger_car` | 3.11 × 4.30 × 6.78 m | 3,663 / 720 / 164 | 0 / 36 / 92 m | red, green, yellow |
| `kit.train.hopper_wagon` | 3.12 × 3.37 × 7.01 m | 2,330 / 618 / 132 | 0 / 32 / 90 m | red, weathered, green |
| `kit.train.ore_wagon` | 3.12 × 4.28 × 7.02 m | 2,556 / 664 / 134 | 0 / 32 / 90 m | ore, coal, stone |
| `kit.train.timber_wagon` | 3.12 × 4.10 × 7.03 m | 2,898 / 786 / 174 | 0 / 32 / 90 m | red, weathered, green |
| `kit.train.container_wagon` | 2.80 × 3.80 × 7.50 m | 3,164 / 906 / 100 | 0 / 36 / 92 m | blue, red, green |
| `kit.train.tank_wagon` | 3.00 × 3.80 × 5.86 m | 3,577 / 798 / 192 | 0 / 36 / 92 m | black, white, ochre |
| `kit.train.coal_tub` | 1.90 × 2.60 × 4.27 m | 976 / 384 / 118 | 0 / 28 / 75 m | coal, ore, stone |
| `kit.train.log_wagon` | 2.47 × 2.60 × 6.05 m | 2,306 / 690 / 258 | 0 / 28 / 75 m | red, weathered, green |
| `kit.train.flat_trolley` | 1.33 × 1.40 × 3.26 m | 926 / 322 / 98 | 0 / 24 / 65 m | red, weathered, green |
| `kit.train.diesel_shunter` | 3.00 × 4.00 × 6.00 m | 3,924 / 854 / 140 | 0 / 36 / 95 m | yellow, blue, grey |
| `kit.train.metro_car` | 3.26 × 3.80 × 6.29 m | 3,096 / 728 / 92 | 0 / 36 / 92 m | blue, orange, green |
| `kit.train.tram` | 1.89 × 3.80 × 3.94 m | 1,702 / 564 / 198 | 0 / 30 / 80 m | red, green, blue |
| `kit.train.track` | 2.60 × 0.26 × 10.40 m | 1,204 / 172 / 60 | 0 / 30 / 80 m | worn, tarred |
| `kit.train.track_narrow` | 1.67 × 0.25 × 1.67 m | 294 / 42 / 24 | 0 / 24 / 60 m | worn, tarred |
| `kit.train.rails` | 1.05 × 0.15 × 6.00 m | 84 / 12 / 8 | 0 / 24 / 60 m | worn |

- Tub, log wagon, trolley and tram run on the narrow track (1 m between the rails), everything else on the wide one.
- Drawn by `tools/content/kit/train.mjs` (kinds `locomotive` and `flatwagon`) and `tools/content/kit/wagons.mjs` (`passenger`,
  `hopperwagon`, `railtrack`; frame, trucks, couplers and brake wheel are the flat wagon's) and `tools/content/kit/stock.mjs`
  (`containercar`, `tankcar`, `lightwagon`, `diesel`, `metrocar`, `tram`), families in `content/kitprops/train.json`.
  They look the way the old ones did (front towards −z, wheels on y = 0), so *Replace all* and a later alias need no turn.
- **Files:** locomotive 315 kB, passenger car 253, ore and timber wagon 183 to 185, flat wagon 164, hopper 153, track 104,
  narrow track 28, rails 10; diesel 254, container 230, tank 217, metro car 205, log wagon 162. The big kinds have a size limit of their own (`maxBytesByKind`; a shipping container has 320). A map loads only the paints that stand on it.
- **Collision** follows the shape: 18 boxes for the locomotive, 11 for the flat wagon, 12 for the passenger car, 14 for the
  hopper (one can stand in it), 8 and 9 for the loaded ones, 6 to 23 for the working stock; one can stand on the footplate, the cab's roof and the wagon's
  deck. Track and rails are walked through, as the old ones are, and join their like end to end; the rails' heads are polished, the bright line one sees a track by. No two faces lie in one plane at any level (`coplanarLayers`).
- With few sides a wheel no longer reached the rail, and the middle and far levels sank by 2 to 4 cm; every wheel now has a
  corner at the bottom.

- **Dustwater's train needs the card, not a swap.** On a trial copy with our pieces in its places the engine's side and the
  coach's ends stood pure black, on Low as on High. That is not the paint: the map's own cover blocks (`train_boiler`,
  `train_cab`, `train_coach_body`: dark steel, 2.0 to 2.9 m wide) fill the bulkier old models and stick out of ours. When
  Dustwater's turn comes, its train is put down again from the card, whose blocks are fitted; an alias would show them.
  (Before that was found the family's blacks and irons had been made a third lighter, #3c3e42 to #4a413b. They stay: ribs
  and rods read better for it.)
- **No sun through the seams** (`docs/coordination/2026-12-27-camp-kit/leaks.mjs`, cm² on average over the sun's places):
  where two faces meet in an inside corner, the shadow map pulls them apart by up to 14 mm. A plain box stands behind the
  container's folds now and a plain lid under the heaps: container wagon 2,110 → 142, coal tub 1,310 → 84, ore wagon
  948 → 312. The others: locomotive 488, tank wagon 601, hopper 586, timber wagon 332, diesel 240, flat wagon 173, tram 163,
  metro car 119, passenger car 101, log wagon 78, trolley 40. For comparison: the shipping container that stands on the maps today 3,571.

## The card

As before 60 m along its facing and back, 8 m/s, 6 s at each end, and it runs over whoever stands in the way. New are the
blocks hidden in the drawn pieces (a mover's props never collide, its blocks do): frame, footplate, boiler (two crossed
boxes), cab and coal bunker, and a deck in each wagon at 1.17 m, 2 cm under the planks one sees. Painted pink and drawn
from 24 sides at every level, nothing of them shows from the side or from above, only dark parts from below.

**A train that stands on a map stays what it was:** its own models, blocks and speed
(`packages/shared/test/legacyPieces.test.ts` now builds the old card's train by hand). No map changes with this but the
test map, which carries one of everything: the new train beside the old one
(docs/map-briefs/coverage/steps-train.json). The headless map tool puts down mover cards now, turned to their facing.

## The working stock beside the old pieces

By the game's own rules (`tools/content/compare-pieces.mts`), for whoever swaps them on a map later. No map uses ours yet,
so nothing changes now. Sizes and places agree to within 5 cm but for the locomotive (20 cm narrower, 16 longer).

| Old piece, places | Ours | Shots that struck the old and pass ours | A rifle's round stopped on | Bots' ground, less / more |
|---|---|---|---|---|
| coal car, 3 | `coal_tub` | 8.4 % (12.7 from its worst side) | 6.91 → 7.31 m² | 0 / 0 m² |
| lumber car, 1 | `log_wagon` | 14.6 % (43.8) | 9.84 → 6.00 m² | 0 / 1.04 m² |
| flatbed car, 2 | `flat_trolley` | 38.3 % (58.6) | 1.34 → 0.42 m² | 0 / 0 m² |
| container cars, 5 | `container_wagon` | 8.3 % (13.4) | 21.67 → 20.38 m² | 0 / 1.80 m² |
| tank car, 3 | `tank_wagon` | 10.9 % (22.1) | 14.96 → 14.22 m² | 3.72 / 1.04 m² |
| locomotive, 2 | `locomotive` | 16.0 % (20.0) | 19.77 → 18.70 m² | 1.76 / 2.64 m² |
| diesel, 2 | `diesel_shunter` | 17.2 % (35.4) | 16.70 → 14.65 m² | 1.16 / 0.68 m² |
| subway car, 4 | `metro_car` | 3.5 % (8.2) | 17.35 → 19.58 m² | 5.80 / 0 m² |
| tram, 2 | `tram` | 10.2 % (20.1) | 8.84 → 9.43 m² | 0 / 0.60 m² |

**The first table here was worse, by my own fault** (tank wagon 25.8 %, diesel 26.3, tram 17.7, coal tub 16.9): a shot counts only on
drawn faces inside a piece's collision boxes, and I had laid boxes inside the round tank and 1 to 3 cm inside flat walls, so shots flew
through what one sees. The boxes hold the walls now (a round body: nested boxes round its circle).
`node tools/content/outside-boxes.mjs train` measures it, and `tools/content/test/outsideBoxes.test.mjs` fails for any piece that draws more
than 8 % of its surface outside: red for ten of these pieces with the old boxes, green now (0.3 to 6.8 %).

What still passes goes under the frames: ours stand on wheels and trucks one sees between, the old ones were nearly solid down to the
rail. Logs and planks are wood, which a rifle goes through, and the diesel has a walk with railings where the old one was a full block.
**So the log wagon, the trolley and the diesel give less cover than what they'd replace,** and the bots' ways beside the metro cars and the
tank wagon want a look.

## Not in this step

- The old pieces on Undergate Transit, the stockyard, Cinder Foundry, Iron Maw and Riot Junction, by *Replace all* or an
  alias, one release after these have shipped; Dustwater's running train anew from the card (above).
- A broken piece of track (the old one stands on no map).
