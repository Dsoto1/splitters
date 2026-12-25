# FRONT-BANDS: doors and windows to be seen on two more fronts

25 December 2026, the architecture session, asked for by lane B's lead. **A patch for lane A, not applied anywhere:**
`patches/front-bands.patch`, on top of `patches/arch-ring.patch` ([ARCH-HOOD.md](ARCH-HOOD.md)). The two apply one after the other to main
(`98d6afb43`), to the next landing (`623eda7dc`), to `wip/path-junctions` (`35b377278`) and to lane A's newest fix batch (`f8427a06c`), as checked at
16:12 UTC. Pictures from this container's software renderer.

![Doorways of Sunken Kingdom and a half-timbered house on High, before and after](108-front-bands-high.jpg)

## What one saw

- **The half-timbered front** (MapMaker's Medieval Village pack) lays a stone panel over its ground storey, in one piece. It covered every door
  and window there: one walked through a stone wall. No map of ours has the front; whoever builds with the pack gets it.
- **The Egyptian front's painted band** runs along the wall from 2.5 to 3.55 m. A doorway is 3 to 3.5 m high, so the band hung into it like a
  board: in all 26 doorways of `sunken_kingdom.json`, and across the holes of its ten broken walls.

## What the patch does

The panel and the band go where the wall goes: beside, over and under an opening, and along the steps of a broken wall. A wall without an
opening keeps its one long board. The helper `belt` from the first patch does that already at an arch; these two fronts now ask it to do so at
every opening (one new parameter, `low`). One file of the game, `map/geometry.ts`; the test and one line of a fixture.

| Asked | Result |
|---|---|
| Nothing that collides changes | **The same to the last number** on all 94 maps, on the two next maps of St. Jasper's and in 3,720 rooms (every front with every edge style, one and two storeys, alone and beside an open yard) |
| No other front changes | What is drawn differs in 100 of those rooms: 58 half-timbered, 42 Egyptian, all with an opening or a broken wall |
| Which maps | One: `sunken_kingdom.json` |
| No two drawn faces in one plane | None, on a two-storey house of each front with each of the 18 kinds of straight edge |
| `tiles-resolved` | one line differs, the `decor` of its map of every edge style. It is in the patch |
| `paintLooks` | one line more than with the first patch: `faces` of `sunken_kingdom`. Not in the patch: `node --experimental-transform-types --no-warnings tools/maps/paint-looks.ts --write` after both |

**The test** (80 more cases in `facadeArches.test.ts`) asks at every 6 cm of the wall whether the dressing stands exactly where the wall
stands, for both fronts and all 22 edge styles a front dresses. Without the patch 24 of them fail, one for each style with an opening; with it
all 343 of the file pass. On lane A's batch with both patches and the looks written anew, all 72 test files that draw or dress walls pass, 2,323
cases. Types: clean in all four packages.

## How many boxes

| | Drawn only | Polygons |
|---|---|---|
| Sunken Kingdom | 2,041 → 2,123 | 32,470 → 32,456 |
| the half-timbered house of the pictures (16 × 16 m, two storeys, 2 doors, a room door and 7 windows below) | 27 more | 3,001 → 3,146 |

One side has so many boxes more: a doorway 2; on the half-timbered front each window 3 and a broken wall 4; on the Egyptian front each sash
window 2 and a broken wall 3 (its other windows end below the band). No new material.

## Pictures

[108](108-front-bands-high.jpg) on High, [109](109-front-bands-low.jpg) on Low, main today and with both patches, from the same eye, all looked at: a door,
an archway from inside and a wide opening on Sunken Kingdom; one of its broken walls; a door from close below; a half-timbered house made for
the picture, from afar and at its door.

**Flaws I see:**

- The painted signs are cut through where the door's frame meets them, as on a wall into which a door was cut later.
- In a half-timbered doorway the wall's own plaster and oak show in the side of the opening, behind 4 cm of stone. A stone reveal would suit it
  better. As on every other front, whose doorways show the wall too.
- On the half-timbered front a strip of plaster, 10 cm wide, runs down both sides of the ground storey's corners: the panel ends at the corner
  post. It was there before.

## Seen beside it, not touched

- **The temple's base and frieze** stay across its doorways (`step_temple.json`, 8 and 4). They are solid: taking them out would change play, and
  that map waits for its own rework.
- Roof beams on the adobe front reach into the top of a wide opening: two on `dustwater.json`.
- On no map of ours, only for whoever builds it: the same beams at a shutter door and an archway, and on desert plaster; the tile band of the ashlar front over
  a wide opening; the string course of the gothic and collegiate fronts over the top 12 cm of a wide opening, and their plinth over the lowest 15 cm of a
  shop window; shutters before the next pane of the school windows on the clapboard, suburban brick and village fronts.

## Not proven

- Nothing was timed; no real graphics card has drawn it; nobody has played with it. Movement and shots can't change, since no box that collides
  does.

**A line for the changelog:** "Half-timbered houses show the doors and windows of their ground floor, and the painted band on Egyptian walls
stops at doorways."
