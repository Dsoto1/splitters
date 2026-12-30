# The Dyers' Landing, next step: a carved panel, a buttressed root, warmer light

30 December 2026. **Two new play files, for the owner's version once it holds the pieces.** The earlier two play files one folder up are unchanged.

- **[dyers-landing-walk-2.json](dyers-landing-walk-2.json)**: "The Dyers’ Landing, walk 2 (private preview)", for Team Deathmatch and Deathmatch.
- **[dyers-landing-arena-2.json](dyers-landing-arena-2.json)**: "The Dyers’ Landing, arena 2 (private preview)", for Team Deathmatch, Deathmatch and Capture the Flag.

**Needs:** the kit pieces Temple Panel and Buttressed Root with the corrected boxes, both on `main` since 30 December, 13:32 UTC, and map format 83. An older version refuses the files.
**To play:** in MapMaker choose File, "Import file…", then ▶ PLAY TEST (its ▾ sets the number of bots; 11 make 6 against 6).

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
- **Roots:** arena, two round trees and one as a stump; walk, two round trees and one as a stump. They stand at the water. They are new cover; how they were tested is below.

**Arena, High, draws:** bank 220, landing 232, east 227, from the steps 240. The reeds went out for it. The new list without the two pieces was at 243.

## The roots tested, 30 December, on 664682df5 with the corrected boxes

![Arena's west end, before and with root and sand bank; the root further east; the bank from the other side](roots.jpg)

*High, software. Above: the arena's west end before and now. Below: the other western root (taken before the bank was added), and the bank from the other side.*

Changed after the test:
- **Arena, west (-26, -30.5):** at full size the root closed the only gap between the shallows and the bank, at (-23, -30). A way of 13 m became 78 m. At 0.8 and turned by 22 degrees the gap stays open.
- **Arena, far west (-39.5, -31):** the water ended in the air, about 45 cm above the sand, for some six metres. That was there before the root. A sand bank now meets the water's edge, with a slope of two metres under water, and a stone stands at the cliff. The river's own depth and current are untouched; only that strip at the shore is shallower. A thin tip of water still shows in front of the stone.
- **The reed boat at (-38, -28.6) is left out:** it lay buried with one tip showing. On top of the new bank it closed the way out of the shallows (10 m became 81 m).
- **Walk, stump:** left out. It stood in the jetty first and looked like thorns.

| With against without | Arena | Walk |
|---|---|---|
| Starts that see a start of the other side | 2 of 128, the same without | 0 of 72, the same |
| Root's edge to the nearest start | 5.2, 11.8 and 14.2 m | 14.3 and 16.3 m |
| Open lines between points on the bank | 1.7 % fewer, most of it the new stone | six lines of 13,566 fewer |
| Ways round a root | at most 1.5 m longer | the same |
| Places to stand between the roots | all have a way out | all but 13 on a rock island that was cut off before |
| Draws, High, four places | 220, 232, 227, 239 | 214, 234, 183, 236 |
| Draws, Low, four places | not measured again | 101, 125, 103, 117 |

Bots, 6 against 6, 3 minutes, seeds 1, 2 and 3, on the two play files. In brackets the same seeds without the changes, where that was run. No bot was without a way.

| | Downs | First hit after |
|---|---|---|
| Arena, Team Deathmatch | 63, 63, 61 (54, 61, 65) | 5.8, 5.2, 4.2 s |
| Arena, Deathmatch | 79, 90, 87 | 0.4, 0.6, 1.2 s |
| Arena, Capture the Flag | 45, 78, 51 (40, 79, 50) | 6.9, 5.3, 6.2 s |
| Walk, Team Deathmatch | 94, 105, 78 (94, 105, 78) | 3, 4.4, 4.3 s |
| Walk, Deathmatch | 139, 156, 148 | 0.5, 0.5, 0.5 s |

Bots spend 2 % of their time or less at any of the arena's roots, so the matches say little about them as cover.

**Import, in MapMaker in one browser:** both earlier play files and both new ones imported and saved without a question, the page loaded again, all four in the list, both new ones opened with the same id and the same things, then a play test with bots began on each.

**Not tested yet:** a real player, a real graphics card, and split screen.

The lists [arena-steps.json](arena-steps.json) and [walk-steps.json](walk-steps.json) build with `../make.ts`, `HOUR=7.75 CLOUDS=0` and the setups here (`arena-setup.json`, `walk-setup.json`: new name, new id, the rest as one folder up). The two pieces aren't in them: `node with-pieces.mjs arena out.json` (or `walk`) puts them in from [pieces.json](pieces.json), with the trees that stand in the roots. That works only where the pieces are.
