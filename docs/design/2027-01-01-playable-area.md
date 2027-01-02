# PLAYABLE-AREA: draw where the match is played

Owner approved, 2027-01-01 (GPT's list 15:21 UTC, anchor `playable-area`). Lane B's lead owns it; core-feel builds it. The Annex first, as a copy.
Speed comes first: nothing of it may be searched edge by edge for each player in each tick.

## What is there today

- `bounds` is one rectangle: `min`, `max`, `style` (invisible, wall, fence), `height` (`map/schema.ts` `MapBounds`).
- It becomes at most four unseen `barrier` boxes from 20 m under the lowest floor to 60 m above it, plus the drawn wall or fence
  (`map/geometry.ts` `boundaryBoxes`). They stop players, bots, shots and grenades.
- `Match.insideBounds` asks the rectangle; `inPlay` and `standsInPlay` add the bots' routes; the out-of-play watch already warns somebody outside
  and brings them back. So "warning and safe return" exists and only needs to know the new shape.
- The rectangle is also read by the border, the ground, the plan, the camera for spectators, aeroplanes, Fort Wars, race tracks and the editor's zones.

## The field (map format 84)

`playArea`, absent on every map there is:

- `outline`: 3 to 64 points (world X, Z), closed, never crossing itself.
- `edge`: nothing (hard: an unseen wall for bodies) or `soft` (nothing in the way; warned, then brought back after 6 seconds). A drawn `wall` or `fence` is
  the boundary's own style, and follows the outline.
- `shots: 'stop'`: a hard edge stops shots and grenades too. Without it they pass.
- `closed`: up to 16 closed-off areas inside it, each with its own points, a height from and to (at least 2 m, so that a floor under or over it stays open),
  a name, an edge and shots of its own.

`bounds` stays and is always the outline's enclosing rectangle, kept by the editor and checked by the validator: everything that reads it goes on unchanged,
and its walls still stop everything (12 m further out round a soft outline).
A map without `playArea` builds exactly the boxes it built before (compared for all 90 maps).
A hard closed area has a lid: somebody who gets on top of it stands there in mid-air. Draw it as high as the room it closes.

## In the match

- One turned box per side, worked out at load with the map's other boxes, corners closed on the outside. No new kind of collision.
- "Is this place inside?" becomes one look into a grid prepared at load (2 m cells: in, out, or "an edge runs here", with that cell's few edges). Without a `playArea` today's four comparisons stay.
- Bots: hard sides are boxes the routes already go round. Ground in a soft closed-off area is taken out of the routes at load.
- Starts, squad starts, waves, pickups that come back and the out-of-play watch all ask the same `inPlay`.

## In MapMaker (plan view, K)

- Start from today's rectangle; "Fit round buildings"; or draw a closed line. Points are added, moved and taken out with the gestures of the path tool, each one undo.
- Snaps to the grid, building edges, fences. The outside is shaded; in 3D the sides are see-through walls. Editor only.
- While drawing it names what is wrong: sides that cross, a start, flag, hill or pickup outside, ground that can no longer be reached.

## Steps

1. Without the format, so nothing waits: `map/playArea.ts` (shape, grid, sides to boxes, checks) with its tests, and a tool that looks for ways out of any map,
   from the campus session's finder for The Annex (a body with the game's own movement sets off from every start, sprinting, jumping and sliding).
2. The editor's drawing on a copy in memory, behind `?playarea=1`. Open to everyone since the round of 2 January that brought format 84.
3. The format, the match and the validator. The number only in landing order (below).
4. A copy of The Annex: closed by a height-limited area at the opening over the red doors, compared with the built repair; lower doors and galleries in both directions, jumps, drops,
   bots, starts, objectives.
5. Measured before and after with the same routes, bots and views on Low, Medium, High, phone and split screen: frame rate, slowest frames in twenty, the match's own cost, draws, load time, how fast a drag in
   the editor answers; the map saved, closed and opened again. Then the owner sees it.

No other map is changed. No map loses its rectangle.

## The Annex's copy (step 4) and what it costs (step 5, the match's part)

Revision 4 of The Annex, the one the owner found the way out of, with the zone over the red doors closed by a drawn area (X -26 to 26, Z -26.5 to -12.6,
Y 9.2 to 15.4); beside it the same map without it and the built repair, revision 6.

- A player sent at the zone from 155 places round it, running, jumping and sliding (465 tries): 26 got in without the area, none with it, and nobody came to stand on its lid.
- `tools/maps/ways-out.ts`, 500 seconds: 11,502 places reached, none outside. Left as in the map itself: two ledges that send back and one cut-off corner (20 and 5 squares).
- The validator has no fault to report, and no start, flag or hill is outside.
- Team Deathmatch with the same bots, one tick of the match in ms (software, other work beside it; the order of the maps turns by nothing, so read only the size):

| | 6 against 6, mean / p95 | 16 against 16, mean / p95 | kills (6, 16) |
|---|---|---|---|
| revision 4 | 1.00 / 1.75 | 2.26 / 3.51 (two runs each) | 52, 111 |
| with the area, hard | 0.82 / 1.34 | 2.42 / 3.83 | 52, 127 |
| with the area, soft | 0.78 / 1.32 | 2.14 / 3.25 | 55, 132 |
| revision 6, built | 0.76 / 1.28 | 2.14 / 3.32 | 48, 118 |

  No cost that can be told from the noise. The match draws nothing for an area (ten unseen boxes more), so the picture's cost is the map's own.
- Checked again on 2 January, on the joined tree (54e3723723; the copy saved, reopened and saved the same): every route between the starts, the hills and the pickups stands in both
  directions (3,900 of 3,900, as without the area, none over a tenth longer); nobody got into the zone in 495 tries (28 did without it). A simple walker sent from every start
  to a hill and back arrived 67 times of 72, with the area and without it, and was held up at the same five places (on stairs).
- A closed area that begins in the air could be hung from: its floor lay flush with its walls' faces, and a body falling past with forward held took the edge for a step (found by the
  campus session on The Canyon's copy). Lid and floor keep 0.2 m behind the line since then. An ordinary wall with a thin slab flush behind its face does the same; that is the game's movement and stays.
- Recommendation: The Annex keeps its built repair. A wall one sees is better than one that isn't there; the area is for what nobody can wall up: roofs, tree lines, ledges.

Open: a phone and two players on real hardware, and the drawing tool tried by the owner.

## The format number

84, agreed with lane A (18:13 UTC 01-01). Rivers take the next free one when the owner approves them.

## Files

New: `packages/shared/src/map/playArea.ts`, its tests, `packages/client/src/editor/playAreaTool.ts`, `tools/maps/ways-out.ts`.
Named places in lane A's files, asked for in HANDOFF: `map/schema.ts`, `map/migrate.ts`, `map/mapKeys.ts`, `map/validate.ts`, `map/geometry.ts` (beside `boundaryBoxes`), `editor/buildArea.ts`, `editor/ghostWhy.ts`,
client `editor/mapProperties.ts` (Boundary), `editor/planView.ts`, `editor/editorInput.ts`. Ours: `sim/match.ts` `insideBounds`, `nav/index.ts` one call.
