# The ground beyond the map's edge: the fix, ready to take (request 24)

For the owner of `packages/client/src/backdrop.ts` (lane B's lead names them), from the campus session, 2026-12-22. Tried on
a throwaway copy of main; **no game code is changed on this branch.** Beside this page: `map-edge.patch`.

## What is wrong

`buildGround` starts the land outside at the map's edge. It takes the height every 4 m, from the **nearest** point of the
ground's grid, and draws straight lines between. The map's own edge bends at every grid point, 2 to 3 m apart. Where the
line outside runs above the edge inside, a player looks under it at the sky: a thin bright line in the grass.

`pictures/map-edge.jpg` shows it, today and with the fix. How many metres on which maps: MAPMAKER_REQUESTS.md, section 4.

## Take it

```bash
git apply docs/map-briefs/st_johns/patches/map-edge.patch
```

- **The land outside starts at the ground's own edge points,** so both bend in the same places, and it takes the ground's
  height there instead of the nearest point's.
- **Where the play area reaches a little past the ground** (walls or bounds, up to 12 m), a level strip fills what lies
  between. Two maps have that: St. Jasper's, 4.7 m under two houses in the south, and Shingle Point, 10 m of sea.
- **Where it reaches farther, all stays as it was.** Only the coverage map does (364 m).
- **Trees, rocks and the far scenery keep their places.** They still use the old line.
- **What it costs:** more triangles in one mesh, no draw more. St. Jasper's 9,856 to 16,800; the most is Iron Coast's,
  9,800 to 31,360.

## Checked on that copy (main f0229e517's code, the same file as on ab42c360f)

- **A new test,** `packages/client/test/backdropEdge.test.ts`: on bumpy ground the land outside never stands over the map's own
  edge and leaves no hole; points 2 m and 2.5 m apart, and walls that reach 4 m past the ground. All three fail without the
  fix (it stands up to 1.22 m over the edge) and pass with it.
- `pnpm typecheck` passes, and so do the ten client test files that touch the outside ground or the scenery (60 tests).
- **Pictures of five maps, today and with the fix, looked at one by one** (main's build and the patched build, same seed,
  same cameras). St. Jasper's (four views), Iron Maw (two) and Step Temple (one): every gap closed, the land behind joins
  without a step. The Spillway: no difference to see, its gaps lie behind cliffs. Shingle Point: the same above the water;
  under it, the open strip along the south edge is filled. Houses, trees and the far land stand where they stood.
- **Not run:** the browser flows, and nothing on a real graphics card.

## In the same function

Lane A's notes have a small fault beside this one: in MapMaker the land outside keeps the edge's old heights after the edge
is sculpted, until the map is opened again (QUEUE on `wip/notes-lead`: `Backdrop.build`'s key leaves the terrain out). One
writer could take both.
