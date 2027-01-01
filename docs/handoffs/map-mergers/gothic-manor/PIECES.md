# The manor's kit pieces

**In the lead's batch already** (`wip/pieces-20261230`): the pointed window (`piece-window.jpg`) and the balustrade (`piece-balustrade.jpg`).

**New here:** `library-pieces.patch`, made on 664682df5 of that branch. Sources only, no generated tables. `library-palette.patch` holds MapMaker's palette pictures for the manor family; make them again if another branch changed `palette.json`. It also turns the balustrade's grain upright and evens the window's stone.

| Piece | Size | Looks | Triangles near / middle / far | Bytes a look | Second map, a proposal |
|---|---|---|---|---|---|
| `kit.manor.bookwall`, Wall Bookcase, Storey High | 3.4 × 3.3 × 0.5 m | dark, dark_two, oak | 1022 / 322 / 168 | 108 KB | Hollowmere Manor |
| `kit.manor.library_ladder`, Library Ladder | 0.56 × 3.15 × 0.95 m | dark, oak | 136 / 88 / 52 | 22 KB | St. Jasper's library |
| `kit.manor.chandelier`, Great Chandelier | 3 × 1.9 × 3 m | iron, brass | 765 / 397 / 357 | 136 KB | Ravenscroft Hall |
| `kit.manor.longcase_clock`, Longcase Clock | 0.62 × 2.4 × 0.42 m | dark, oak | 228 / 159 / 85 | 36 KB | Ravenscroft Hall |
| `kit.manor.curtains`, Long Curtains, Tied Back | 2.8 × 3 × 0.3 m | red, green, cream (to tint) | 542 / 166 / 54 | 29 KB | Hollowmere Manor |

For the two older pieces: the window for St. Jasper's chapel, the balustrade for Hollowmere Manor.

- All together about 0.9 MB, a dark look for the balustrade included.
- The bookcase collides as one box and holds all it draws. The clock collides as four boxes. Ladder, chandelier and curtains collide with nothing.
- The chandelier's flames glow at night by themselves; what it lights needs a lamp beside it.

Tested on 664682df5 with the patch and rebuilt tables: `kitProps.test.ts`, `kitprops.test.mjs`, `outsideBoxes.test.mjs` and the typecheck green; prop contacts up to date. Not run: prepush, content check.
Weak: the bookcase's lower panels hardly show in the dark; the far chandelier has 357 triangles, because its candles keep their shape.

## Lit windows (step 8)

`window-pieces.patch` goes on top of `library-pieces.patch` and `library-palette.patch`, which stay as they are. Sources only: run `node tools/content/kitprops.mjs` and `node tools/content/prop-contacts.mjs` after it. The palette's pictures aren't made yet.

| Piece | Size | Looks | Triangles near / middle / far | Bytes a look | Second map, a proposal |
|---|---|---|---|---|---|
| `kit.manor.window_lit`, Lit Window | 1.5 × 2 × 0.24 m | sandstone, limestone | 228 / 110 / 60 | 38 KB | Hollowmere Manor |
| `kit.manor.window_lit_pointed`, Lit Pointed Window | 2.5 × 5.2 × 0.24 m | sandstone, limestone | 710 / 342 / 156 | 107 KB | St. Jasper's chapel |

- 290 KB for all four files. For closed walls; the back is a dark shutter, the glass doesn't break.
- The glow is painted in and steady, brightest in the middle; no flicker. It lights nothing by itself.
- Each collides as its body; 0.0 % of what is drawn lies outside its boxes (`outside-boxes.mjs`).
- Tested on 664682df5 with all patches: `kitProps.test.ts`, `kitprops.test.mjs`, `outsideBoxes.test.mjs` and the typecheck green. Not run: prepush, content check, the flicker check.

## Weeping willow (for the estate's marsh)

![The willow near and far, above on High, below on Low](piece-willow.jpg)

`willow.patch`, made on main 0c770ab17. Sources only: run `node tools/content/kitprops.mjs` and `node tools/content/prop-contacts.mjs` after it. The palette's picture isn't made yet. It doesn't need the other patches here, and the map in `estate/` needs it.

| Piece | Size | Looks | Triangles near / middle / far | Bytes a look | Second map, a proposal |
|---|---|---|---|---|---|
| `kit.manor.willow`, Weeping Willow | 7.4 × 6.6 × 7.2 m | grey_green, autumn | 1984 / 754 / 230 (from 18 and 45 m) | 155 KB | Hollowmere Manor's garden |

- It collides as its trunk only; the hanging shoots stop nothing.
- A new test holds it thin: from every side tried, at a fighter's chest and head height and at each level of detail, less than half of its breadth is leaves.
- It joins the merged kit meshes, and its leaves hold still: the flicker check passes with it in view, with Reduce flashing on and off.
- Tested on main 1eb5f587e7 with the patch and rebuilt tables: `kitprops.test.mjs` 42, `outsideBoxes.test.mjs` 2, `kitProps.test.ts` 105, all green. Carried over to main 0c770ab17 (two long lists by hand) and run there again: the same three, all green. Not run: prepush, content check, the typecheck for this patch, a real graphics card.
- Weak: right at the eye the leaves are plain broad slips; the change of level at 18 m was only looked at in still pictures.
