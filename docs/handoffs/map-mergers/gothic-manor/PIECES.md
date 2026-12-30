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
