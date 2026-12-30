# The far planet (`kit.planet.far`), 30 December 2026

Branch `wip/planet`, from main 7c69a818db. One blue planet for maps in space; Void Decks is its first map, in a second file once an update holds the piece.

- **Shadows: nothing new needed.** Where it stands (370 m off) it is drawn into no shadow picture. It does join the list of casters: the farthest of
  High's three shadow maps then spans 397 m of depth instead of 291 m; the two near ones hardly change (32 and 92 m). Put between the sun and the map
  it still casts nothing on the decks. So no word `shadow: "none"` and no change in `view.ts`.
- **Look:** lit from the upper right, dark at the lower left, a thin bright edge. The first version's edge could not be seen: from so near, a ball hides
  its own rim. The piece now ends where the map sees its edge.
- **Size:** 199,568 bytes (the kit's limit is 200,000), 8,700 triangles, one draw call.
- **Tests:** its own six, the kit's, the collision boxes' and the coverage map's; type check and content check clean. No check run, no flicker flow
  (it doesn't move or light up).
- **Low's triangles on Void Decks:** the pads. All pads of a map are one mesh, `pad_rings`, 6,724 triangles a pad, in one draw call, never dropped with
  distance: 26 pads are 174,824 of about 218,000 (Grid Rings 16 pads, 107,584; Void Yard 10, 67,240). Everything else is about 31,000 on each of those two and
  about 43,000 here with the planet. Measured, not cured.

`planet.jpg`: cameras 1 and 3 of the board, High and Low.
