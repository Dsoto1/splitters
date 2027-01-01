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

## The new field (format 85, not started)

`playArea`, null on every map there is:

- `outline`: 3 to 64 points (world X, Z), closed, never crossing itself.
- `edge`: `hard` (an unseen wall, as today), `soft` (nothing in the way; warned, then brought back), `wall` or `fence` (drawn, with `height`).
- `closed`: up to 16 closed-off areas inside it, each with a name, its own points, a height from and to (so that a floor under or over it stays open),
  an edge of its own and whether shots pass it.

`bounds` stays and is always the outline's enclosing rectangle, kept by the editor and checked by the validator: everything that reads it today goes on unchanged.
A map without `playArea` builds exactly the boxes it builds today (a test compares every map's).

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
2. The editor's drawing on a copy in memory, behind `?playarea=1`.
3. The format, the match and the validator. The number only in landing order (below).
4. A copy of The Annex: closed by a height-limited area at the opening over the red doors, compared with the built repair; lower doors and galleries in both directions, jumps, drops,
   bots, starts, objectives.
5. Measured before and after with the same routes, bots and views on Low, Medium, High, phone and split screen: frame rate, slowest frames in twenty, the match's own cost, draws, load time, how fast a drag in
   the editor answers; the map saved, closed and opened again. Then the owner sees it.

No other map is changed. No map loses its rectangle.

## The format number

84 is asked for by lane A's rivers and not approved yet. This takes **85**. If it is ready while 84 is still waiting, GPT and lane A are asked in the notes before any format code whether the two swap.

## Files

New: `packages/shared/src/map/playArea.ts`, its tests, `packages/client/src/editor/playAreaTool.ts`, `tools/maps/ways-out.ts`.
Named places in lane A's files, asked for in HANDOFF: `map/schema.ts`, `map/migrate.ts`, `map/mapKeys.ts`, `map/validate.ts`, `map/geometry.ts` (beside `boundaryBoxes`), `editor/buildArea.ts`, `editor/ghostWhy.ts`,
client `editor/mapProperties.ts` (Boundary), `editor/planView.ts`, `editor/editorInput.ts`. Ours: `sim/match.ts` `insideBounds`, `nav/index.ts` one call.
