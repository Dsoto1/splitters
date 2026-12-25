# The dark band behind the forest border is gone

Core-feel session, 25 Dec 2026. `wip/belt-band` ceb769dc7: two commits on top of drawing round 4 (`wip/draw-round-4` 5bcc5b037). It belongs to BELT-ALL-ROUND and FOREST-FEET.

**What it was.** A forest border hid a strip of plain dark green, 9 to 15 m high, among its trees, so that no daylight would show through. Now that the trees stand on the land outside, uphill too (FOREST-FEET), the strip showed between their crowns: flat black patches at Norman Shores and Iron Coast, a dark stripe across the wood at Market Town, Fernwood Moon, Cedar Lane and Verdant Ziggurat.

**What the trees do without it.** They close the view by themselves. All nine shipped maps with a forest border were looked at with and without the band, from just inside the border and from above. What got lighter are bits of sky between the topmost crowns; lower down no daylight comes through on any map.

![The nine maps, with the band and without](forest.jpg)

(Drawn on round 4's page with the band shown and hidden, the same moment twice.)

| nearly black pixels, 1280 × 720 | with | without |
|---|---|---|
| Norman Shores E, from above, High | 36,682 | 19,059 |
| Norman Shores E, from above, Low | 30,040 | 12,416 |
| Iron Coast N, from above | 4,570 | 3,538 |
| Verdant Ziggurat N, near | 13,158 | 10,563 |

**Sand and snow.** No shipped map has a forest on either; a player's map can. Looked at by giving Fernwood Moon's land the other kinds. Snow closes without the band. Sand doesn't: palms stand on bare trunks, and the pale land showed between them. So a wood on sand keeps a low band, 3 to 7 m high, under the crowns (second commit).

![On sand and on snow](sand.jpg)

**What else changed.** Nothing stands elsewhere: the band used none of the trees' random numbers. A border's wood is one mesh fewer to draw, except on sand.

**Tests.** New: from inside the border, out at every angle, at least five trees stand within half a crown's width of the line of sight, on grass and on snow, and a forest border there draws nothing but its trees; on sand the band stands on the land and stays under 7.6 m, and comes down to the ground where a coast's wood ends at the shore. The coast's test also holds the wood's trees to their own land. `borderForest`, `borderSculpt`, `coastEdge`, `forestShadows` and `skylineSides` pass; the client's types are clean. MapMaker's coast check in `e2e/run.mjs` looks for the forest's trees instead of the band; played here on the page of ceb769dc7 (`editortools`, 28 s): every check in it passes.
