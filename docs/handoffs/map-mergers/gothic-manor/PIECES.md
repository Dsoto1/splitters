# The manor's kit pieces

**In the lead's batch already** (`wip/pieces-20261230`): the pointed window (`piece-window.jpg`) and the balustrade (`piece-balustrade.jpg`).

**New here:** `library-pieces.patch`, made on 664682df5 of that branch. Sources only: no generated tables, no palette pictures. It also turns the balustrade's grain upright and evens the window's stone.

| Piece | Size | Looks | Triangles near / middle / far | Bytes a look | Second map, a proposal |
|---|---|---|---|---|---|
| `kit.manor.bookwall`, Wall Bookcase, Storey High | 3.4 × 3.3 × 0.5 m | dark, dark_two, oak | 972 / 306 / 168 | 104 KB | Hollowmere Manor |
| `kit.manor.library_ladder`, Library Ladder | 0.56 × 3.15 × 0.95 m | dark, oak | 136 / 88 / 52 | 22 KB | St. Jasper's library |
| `kit.manor.chandelier`, Great Chandelier | 3 × 1.9 × 3 m | iron, brass | 765 / 397 / 357 | 136 KB | Ravenscroft Hall |

For the two older pieces: the window for St. Jasper's chapel, the balustrade for Hollowmere Manor.

- All together 0.63 MB.
- The bookcase collides as one box and holds all it draws. Ladder and chandelier collide with nothing.
- The chandelier's flames glow at night by themselves; what it lights needs a lamp beside it.

Tested on 664682df5 with the patch and rebuilt tables: `kitProps.test.ts`, `kitprops.test.mjs` and `outsideBoxes.test.mjs` green. Not run: typecheck, prepush, palette pictures.
Weak: the bookcase's lower panels hardly show in the dark; the far chandelier has 357 triangles, because its candles keep their shape.
