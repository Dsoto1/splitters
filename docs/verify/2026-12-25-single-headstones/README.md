# Single headstones of our own, in the exact places of the old pack's

25 December 2026, campus session, for lane B's lead and lane A (they asked, 07:21 UTC). **Pieces only, as a patch. On no map; the swap itself is lane A's.**

## In short

- **Three pieces:** Old Headstone, Old Wheel Cross, Broken Old Headstone. Each has the exact size and the exact collision boxes of the old gravestone whose place it takes, and the broken one
  breaks as easily (40). Shots, ways and cover stay as they are.
- They come from the generator of St. Jasper's rows of headstones: the same weathered stone, three looks each (limestone, slate, mossy), no words, nothing that glows.
- **The swap was tried and works:** three lines in the kit's alias list and one word in the painted scenery.
- St. Jasper's own 39 go with its first buildings. On five other maps 57 are left: 22 round ones, 23 crosses, 12 broken ones, most of them (41) on Hollowmere Manor.

![The old pack's stones and ours in the same places, on High and on Low](1-old-and-ours.jpg)

What I see in the pictures: the same outlines in the same places, no gap under a foot, nothing flickering. The violet-grey of the old pack becomes the stone colours of the rows. The little pale stones on the
far hill in every picture belong to the painted scenery outside the map (point 3 below); they changed colour in none of them, because these copies swap only the map's own.

## How the swap goes

1. `docs/map-briefs/st_johns/patches/headstones.patch`, then `single-headstones.patch` beside it. Both fit on main c986655dc. Then `node tools/content/kitprops.mjs`, and `pnpm content:rebuild` for the palette's
   pictures.
2. In `content/kitprops.json`, under `aliases`:

   ```json
   "prop.gravestone_round": { "model": "kit.monument.headstone", "variant": 0, "scale": 1 },
   "prop.gravestone_cross": { "model": "kit.monument.wheel_cross", "variant": 0, "scale": 1 },
   "prop.gravestone_broken": { "model": "kit.monument.headstone_broken", "variant": 1, "scale": 1 }
   ```

3. In `packages/client/src/backdrop.ts`, the scenery of `core.manor`: `'gravestone_round'` becomes `'kit.monument.headstone'`. That file is lane B's (core-feel). Without it one test says so: retired props "are
   named by no … scenery belt".

An alias gives every copy the same look. For a mixed churchyard, MapMaker's Replace all can put the pieces themselves on the map, each stone with its own look.

## What was run (scratch checkout, 25 December, 07:49 to 08:01 UTC)

| | Result |
|---|---|
| The pieces' own tests: size, boxes, breaking; bodies of three sizes past them and away from every side; meshes sound at every level, no two layers in one plane | 14 of 14 and 21 of 21 |
| With the three aliases: every map's prop collision as it was, sizes, boxes, what rounds do (`kitProps`, `sentMap`, `stylePacksUrban`, `headstones`) | all green |
| With the scenery's line too: `retiredProps`, and the scenery's four test files | 9 of 9, 78 of 78 |
| The rows and the obelisk of the first patch | their 15 meshes unchanged |

| | Triangles, the old one | Ours: near / from 18 m / from 60 m | File, the old one | Ours |
|---|---:|---:|---:|---:|
| Round | 178 | 388 / 78 / 32 | 23 KB | 38 KB |
| Cross | 222 | 676 / 152 / 58 | 25 KB | 67 KB |
| Broken | 134 | 216 / 98 / 60 | 21 KB | 29 KB |

Nearer than 18 m ours are heavier, farther off lighter. The count of draws doesn't change: one kind for one kind.

## Not covered

- **The old pack's obelisk** (21 on four other maps, 16 of them on Sunstone Crag). Our obelisk can't take its place as it is: the old one is a box 0.8 m wide up to 1.9 m, ours is slimmer there, so shots would stop in the
  air. One more entry with the old one's outline does it (steps, block, cap and shaft are settings of the same generator). Say so and I make it.
- **The kerbed grave** (10 on two maps), the crypt (7), the coffins (18), the altar (4) and the cross column (3) of the same pack still stand on other maps.
