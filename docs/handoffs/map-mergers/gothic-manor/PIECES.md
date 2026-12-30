# The manor's two new kit pieces

Two pieces that main doesn't have, for any map. `pieces.patch` goes on main 59781be18; then run
`node tools/content/kitprops.mjs`, which builds the five models, the lock and the table. Nothing is on any map.

| Piece | Size | Looks | Triangles near / middle / far |
|---|---|---|---|
| `kit.manor.window_pointed`, Pointed Window Bay | 4 × 7.4 × 0.6 m | limestone, dark | 1,198 / 650 / 350 |
| `kit.manor.balustrade`, Wooden Balustrade | 4 × 1 × 0.2 m | walnut, oak, white | 1,560 / 792 / 216 |

- **Window** (`piece-window.jpg`): a real opening, so one sees and shoots through it. It has no glass: a Bulletproof Glass
  block 0.1 m thick in its middle closes it. Both faces are the same.
- **Balustrade** (`piece-balustrade.jpg`): turned balusters; half a post at each end, so two in a row share one. Rounds pass
  between the balusters.
- **Tint:** both take a placement's own tint. In the pictures: the window in limestone, dark, limestone tinted sand and
  limestone tinted blue; the rail in walnut, oak, white, white tinted green and white tinted dark brown.
- Family file `content/kitprops/manor.json`, not `content/props/`: pieces drawn by our own code live there, and only those
  have a triangle budget and a check that they rebuild byte for byte.

Checked on 30 December: the kit's own test 37 of 37, the rebuild check, and the patch on a clean main gives the same models,
lock and table. Looked at near and far, High and Low (software pictures). Weak: on Low the wood and stone are plain colour,
as every kit piece is; the window's glazing bars go away from 45 m. Not done: the coverage map's one-of-each, the changelog line and the kit
guide's row, which belong to the landing. Not tried: play against the pieces' collision.
