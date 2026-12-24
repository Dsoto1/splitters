# Bullet holes in roads and walks, today and repaired (lane B's lead, 23 Dec 2026)

![Four kinds of ground, today above, repaired below](pair.jpg)

Real pages, software drawing on Medium, St. Jasper's: a road off its lines, its middle line, a paved walk and a concrete
walk. Five short bursts on each from standing height, then the same spot looked at from 2, 4, 8, 18, 33 and 65 m through a
narrower view, so the holes stay as large in the picture. **Today** is the mode batch's a1f6f1b50; every file that draws roads,
walks and holes is the same in it as on main 2e7eb438f. **Repaired** is `wip/lane-b-next-6` 1b3f454b5, where HOLE-UNDER-ROAD and WALK-UNDER-FLOOR are together.

- **Today** no hole shows on any of the four at any distance: 36 to 38 are made at each spot, 1 cm over the ground, and the
  road lies 3 to 4 cm over it.
- **Repaired** they lie 1 cm over the road, its line or the walk, and show on all four from 2 to 33 m.
- **At 65 m** the paved walk still shows them all, the concrete walk and the road's line some, the bare road none: the last
  centimetre is less than the depth buffer tells apart there. Without a scope a hole that far off is a pixel or two.
- Where a shot hits is unchanged (the ground under the road, as before): only the picture of the hole moves up.

Scripts: `scripts/road-hole.mjs` (it stops if the camera looks past the spot or no hole is made), `scripts/sheet.py`.
