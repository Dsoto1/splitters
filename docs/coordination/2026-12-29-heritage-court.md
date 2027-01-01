# A ceremonial field gun and its pad, for Heritage Court

29 December 2026, lane A, on `wip/kit-cannon-20261229`. Two pieces of our own for the owner's wish (GPT's list, `heritage-court`). Helper 1 places them. No map, alias or old id is changed.

| Piece | Looks | Size, m | Boxes | Triangles near / middle / far |
|---|---|---|---:|---|
| Ceremonial Field Gun `kit.campus.field_gun` | weathered, kept | 1.5 × 1.1 × 2.6 | 18 | 2064 / 740 / 340 |
| Stone Pad with Posts and Chains `kit.campus.chain_pad` | limestone, granite | 2.5 × 0.66 × 3.5 (the slab 0.14 high) | 1 | 2910 / 378 / 114 |

The gun's muzzle looks towards +z. It stands in the middle of the pad at 0.14 m, both with the same turn.

![At 3, 10 and 30 m; High at the left, Low at the right; the old cannon at the left of the picture. The 30 m row is cut out and enlarged](2026-12-29-heritage-court/near.jpg)

![A player beside it, and from behind; then the middle and the far level](2026-12-29-heritage-court/size-and-far.jpg)

- **The gun** has a bronze barrel that goes green on top, a timber carriage with a long trail, iron-tyred wheels with twelve spokes and a flat chest on either side of the barrel. Nobody can fire it. Nothing comes from the old cannon or the four-wheeled naval draft.
- **The pad:** only the slab is solid, a step people walk up. Posts and chains stop neither people nor shots, as the walk's edging does today.

## Cover, the old cannon against the gun

The old one is measured at 1.1, as it stands at St. Jasper's (`tools/content/compare-pieces.mts`).

| | Old cannon | Field gun |
|---|---|---|
| Size, m | 1.46 × 1.1 × 2.01 | 1.5 × 1.1 × 2.6 |
| Stops a submachine gun on, m² | 1.72 | 1.22 |
| Stops a rifle on, m² | 1.65 | 0.88 |
| Stops a precision rifle on, m² | 1.47 | 0.66 |
| Ground it takes from people, m² | 5.72 | 5.69 (0.55 given, 0.52 taken) |

**It is less cover than the old one.** 32 % of the shots that struck the old cannon fly past, 49 % from its worst side: between the spokes, under the axle and over the trail. The two chests are there to win some of it back. Bots get 1.16 m² less ground, beside the trail. Both former places want a look for cover once the guns move.

## Checked

The kit tests, the boxes test, the far looks, `kitProps.test.ts`, the surface types, the palette test, the content check, the typecheck. Every picture here was looked at.

Not tried: the pieces on St. Jasper's, a match, bots' ways round them there.
