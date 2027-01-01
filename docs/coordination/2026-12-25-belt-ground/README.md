# What stands past a map's border stands on the ground (BELT-GROUND)

Core-feel session, 2026-12-25. In drawing round 3 (`wip/draw-round-3`), on main since 06:44 UTC 12-25 (c986655dc).

**In one sentence:** houses, rocks, trees and props past the border took their height from a smooth curve and not from the
ground as it is drawn, so they hung in the air: on 35 of the 50 shipped maps with drawn land outside something near the
border stood more than a metre too high, worst at Serpent Gorge, Cinder Foundry, Eagle Spires and Jungle Steps.

![Blackout and Cinder Foundry, today and new](pair.jpg)

Both pairs are taken from the same place, 16 and 24 m from the skip and the tank wagon, at a player's eye height.

- Today the skip at Blackout hangs 1.3 m over the road and the brick house beside it shows its underside; the tank wagon at
  Cinder Foundry hangs 5.5 m in the air.
- New: each thing's foot is in the ground all round. A long thing lies along a hillside from 8 degrees of slope on, within
  14 degrees either way, so it doesn't sink on the uphill side: of 5,843 props on 26 shipped maps more than half deep 30
  with everything left as it was turned, now none.
- The same things in the same places and sizes; nothing is added.
- Test: `packages/client/test/beltGround.test.ts`.
