# The Dyers' Landing, next step: a carved panel, a buttressed root, warmer light

Proposal of 30 December 2026. **The two play files are unchanged.** They can hold the two new pieces only when the pieces are on `main`.
All pictures and times come from a software renderer.

## The two pieces

![The pieces](pieces.jpg)

| | Temple Panel | Buttressed Root |
|---|---|---|
| What | Serpent in a square coil, or a sun with stepped rays; each painted or plain stone. Cut in real depth, 16 cm, whole in its frame | Eight high roots, every other one forked. Round any tree, or alone as a hollow stump |
| Size | 1.9 by 1.5 m | 8 by 8 m, up to 2 m high |
| Triangles near, middle, far | 502, 402, 116 at most | 1,380, 536, 170 |
| Files | 4, 258 KB together | 2, 120 KB together |
| Collision | One flat box | The trunk and a row of boxes along each root |
| Second map, a proposal | Step Temple | Jungle Steps |

Own drawings, made by the kit tools, nothing from outside. Both take a tint.
The panel's back is flat. Its origin is at the foot in the middle, 8 cm in front of the back, as all pieces of the kit have it: a hanging tool finds the back from the piece's size.

**For the pack:** [rainforest.patch](rainforest.patch) goes onto bfe1c6d889 (`wip/pieces-20261230`): sources, budgets, the id list of the test, one line each for the changelog and the content page. No generated tables, no pictures.
To read: [rainforest.mjs](rainforest.mjs) and [rainforest.json](rainforest.json).

**Mended after the first look:** the root ended in a hard level ring round the trunk. Now its bark runs out in uneven tongues against the tree, with darker furrows.
The pictures of the maps below still show the first root.

**Weak:** the bark of the root is smoother than the tree's. Alone, the root is hollow and shows its inside from above. The sun's face looks friendlier than a temple's should.

## The maps

![Before and next](next.jpg)

- **Light:** 07:45 without clouds. The hours 08:00 to 10:00 hardly differ: the brightness comes from the sky, and the grey skies take the sun away. At 07:45 the sky is paler and the sun reaches walls and cloths, with tree shadows on the paving. The red is one step lighter. The walk gains clearly, the arena less: its tree crowns stay dark, and no setting of a map makes the general light brighter.
- **The band on the arena's house** ends between the corner stones and lies flatter.
- **Sand:** low flat mounds with uneven edges, their ends under stones and plants. The straight piece beside the boat is gone. No large rock moved or changed its size.
- **Pyramid:** two paler ledges and some green.
- **Water on High stays grey-white.** Tried: a jade bottom. It shows only on dry ground, because High draws the sky on the water. Only the river's own colour can change that.
- **Roots:** arena, two round trees and one as a stump; walk, two round trees and one as a stump. They stand at the water, not in a crossing. In the arena the western one is about 9 m from the nearest start. They are new cover.

**Arena, High, draws:** bank 220, landing 232, east 227, from the steps 240. The reeds went out for it. The new list without the two pieces was at 243.

**Not tested yet:** bots, sight lines and MapMaker's import with this version, and the walk's draws. That comes with the play files.

The lists [arena-steps.json](arena-steps.json) and [walk-steps.json](walk-steps.json) build with `../make.ts`, `HOUR=7.75 CLOUDS=0` and the setups one folder up. The two pieces aren't in them yet.
