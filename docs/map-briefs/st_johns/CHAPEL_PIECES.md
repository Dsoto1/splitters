# New pieces for a wide chapel: what they are, for lane A's review

23 December 2026. Written by the campus session. **Nothing of this is in the game.** The pieces stand in a throwaway
checkout, and the owner has yet to say whether the chapel is built. `patches/chapel-pieces.patch` holds their sources
(it applies to main `a749d4fb7`, where Phase 0 is in); after applying it, `pnpm content:rebuild` makes the models, the tables and the locks again.
Requests 13 (tall windows with stepped buttresses) and 14 (chapel lamps, flags, hymn boards) of `MAPMAKER_REQUESTS.md`
are what they answer. They need no map format number and no change in the engine, and every piece works on any map.
Lane A agreed on 23 December, 13:58 UTC, that the campus session builds both requests; it reads this patch before it goes
on a branch that lands. All of it is our own work: nothing of Kenney's or Quaternius', no downloaded model or picture.

## The files the patch touches

It only adds: no existing piece changes. The two lines it alters in `tools/content/kitprops.mjs` grow by one name each.

| File | What | In lane A's yes |
|---|---|---|
| `tools/content/kit/campus.mjs` | the shapes: great window, truss bay, arched leaves | yes |
| `content/kitprops/window.json` | the great window, two looks | yes |
| `content/setpieces/campus.json` | the bay and the front | yes |
| `content/kitprops/roof.json` | the truss bay | **asked for now** |
| `content/kitprops/door.json` | the arched leaves | **asked for now** |
| `content/tiles/core.json` | the stair turret | **asked for now** |
| `content/kitprops.json` | the triangle limits of the arched leaves, one entry | **asked for now** |
| `tools/content/kitprops.mjs` | the arched leaves' generator by name, two lines | **asked for now** |

`content/kitprops/wall.json` isn't needed, nor a file of its own for lights and hangings: the chandelier, wall lamps and
lanterns MapMaker has are enough, and the flags are blocks. The generated tables stay out of the patch. They are made
again with `pnpm content:rebuild`, last, once Phase 0 is on main.

## The six pieces

| Piece | What it is | Made from | Size | Solid |
|---|---|---|---|---|
| tile `core.stair_turret` | an eight-sided battlemented tower, four storeys, a spiral stair inside; doorways at the ground and one floor up | the tile format's own boxes, the Spiral Stair's flight (16 steps of 0.25 m) | one cell; 7.1 m across, 17.5 m high | 109 boxes |
| `kit.window.great` (two looks: nave, front) | a tall round-headed window with stained glass seen from inside, dark leaded glass from outside | a new shape, `great`, of the window generator | 4.5 × 6.8 m, or 5.1 × 5.75 m; 0.36 m deep | its box; the set pieces mark it as unbreakable |
| `kit.roof.truss_bay` | one 8 m bay of a low timber roof 24 m across: boards, purlins, rafters, one truss on stone corbels | a new shape, `truss`, of the vault bay generator | 23.4 × 6 × 8 m | nothing |
| `kit.door.arched_leaves` (red, oak) | two arched leaves folded back beside an open doorway | a new small generator, `archleaves` | 6.2 × 3.7 × 0.4 m | nothing (they lie 14 cm off the wall) |
| `setpiece.chapel_great_bay` | one bay of a great chapel, five cells across: a nave of three cells, an aisle of one on either side | blocks, `core.hall_tall_3`, `core.room`, the pieces above, pews, altar, organ, lectern, rose window, chandelier | 8 × 40 m, 14.5 m to the ridge | see below |
| `setpiece.chapel_great_front` | the front: two stair turrets, a porch between them, a landing over the way in, a great window | two `core.stair_turret`, blocks, the pieces above | 8 × 24 m, 17.5 m high | see below |

**The bay's options.** *Inside:* pews, gallery over the entrance, altar behind a great arch, clear. *South aisle* and
*north aisle:* aisle, aisle closed at the west end, flat-roofed end with a door outside, flat-roofed end with a door east.
Each aisle bay has a sloping tiled roof with a board ceiling under it, one window and one wall lamp.
Any number of bays stand side by side; the front stands before a gallery bay, one cell in from its corner.

## What one copy costs

| Piece and options | Blocks | Tiles | Props | Lights | Solid and drawn boxes |
|---|---|---|---|---|---|
| front | 25 | 3 | 2 | 4 | 298 |
| bay, pews | 30 | 3 | 7 | 3 | 165 |
| bay, gallery, both aisles closed | 38 | 6 | 8 | 4 | 198 |
| bay, altar, one door outside, one door east | 71 | 5 | 7 | 5 | 197 |
| bay, clear | 30 | 3 | 3 | 3 | 137 |

A front and five bays (gallery, three of pews, altar): 224 blocks, 23 tiles, 38 props, 22 lights.

| Model | Triangles near, middle, far | File |
|---|---|---|
| `kit.window.great`, nave | 957, 366, 66 | 133,212 B |
| `kit.window.great`, front | 837, 326, 66 | 116,936 B |
| `kit.roof.truss_bay` | 398, 218, 28 | 48,040 B |
| `kit.door.arched_leaves`, each colour | 172, 92, 16 | 24,532 B |

Every model is drawn once for all its copies, so the four add at most five draws to a map, however many bays it has.
Nothing glows, flickers or moves. The chandelier is the one the game has, with its own calm mode.

## What was checked

- `node tools/content/kitprops.mjs`, `tiles.mjs` and `setpieces.mjs` pass.
- **Bots climb the turret's stair:** in four turns at six places on the ground's grid, up and down, 48 of 48 ways.
- On a scratch copy of the campus with a front and five bays, bots reach both towers, the gallery, the nave, both aisles,
  the altar and every room behind it. The navigation audit finds no trap.
- `kit.test.ts`, `kitProps.test.ts`, `tilesData.test.ts`, `setPiecesCampus.test.ts`: 172 of 175 pass. The other three
  are lists that name every piece and want the new names (two set pieces, one tile, the two models that nothing
  collides with).

**Not done yet:** those three lists, a climbing case for the turret in `kit.test.ts`, the coverage map, palette
pictures, and MapMaker's own look at the pieces in a browser.

## Two things found on the way, for the stairs you have

1. **A spiral's steps must stay clear of the shaft's wall.** With the wall's inner face at 3.15 m, a stair of radius 3.05
   or 3.10 m can be climbed; at 3.14, 3.16 and 3.20 m it cannot, for bots: the first step's corner reaches into the
   doorway.
2. **The Spiral Stair (`core.stair_spiral`) fails for bots at one place of the ground's grid:** unturned, 16 cm off the
   grid both ways, they come neither up nor down. The other 46 of 48 ways are right. No map is known to have one there.

## Which choices are yours

- Where the two set pieces belong: now they are in the campus family, category Chapel, for the collegiate and gothic
  looks.
- Whether the window's two looks should be two pieces.
- Names and blurbs.
