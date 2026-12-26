# Iron Coast: the dark tip is gone, and a pale sea beside a dark one

Core-feel session, 26 December 2026, on main bc4ad22f4 (with `wip/ladder-foot` and `wip/tower-braces` on it, which touch neither). Software drawing. No product code is changed.

## The dark tip on Medium: nothing left to build

It was the end of the dark band behind the border's trees. That band was taken out of green forests on 25 December. I looked from the three places the tip was ever pictured from (the cliff by the east side, the east and the west beach), on Medium in a running match, at the same evening hour as then: no tip, no slab. A page of 24 December still shows the band's dark hill from the west headland; today's doesn't.

![Today, and one view of 24 December](today.jpg)

## New: SEA-MEETS-SEA

From the headlands, Iron Coast's own sea lies as a pale, almost white sheet with a hard straight edge beside the dark ocean outside. Medium and High; on Low the two match. It is not new: pages of 24 and 25 December show the same.

![Low, Medium, High, and Medium without the reflection](sea.jpg)

**Cause:** the map's water reflects the sky, strongly when it is seen flat (`waterVisuals.ts`, the Fresnel blend). The sea outside is a plain blue material that reflects nothing (`border_sea` in `borderVisuals.ts`, `border_coast_sea` in `borderCoast.ts`). On either side of the line, Medium, seen from 17.8 m up:

| | colour (red, green, blue) |
|---|---|
| ocean outside, 285 m away | 35, 51, 60 |
| the map's water, 233 m away | 155, 161, 163 |
| the map's water with its reflection off | 68, 87, 95 |

So the reflection makes most of the step and the water's own colour the rest.

**Where:** four shipped maps have water of their own that reaches a sea side: `iron_coast`, `norman_shores`, `saltmarsh_harbor`, `shingle_point`. I have only looked at `iron_coast`.

**Two ways to mend it, neither tried:**

1. **The sea outside reflects the same sky** on Medium and High, by the same rule. It is the true look: an evening sea is pale towards the horizon. It touches only the two border files, and costs one more texture read per pixel of outside sea. It changes how every map with a sea outside looks, so the owner sees pictures first. My advice.
2. **The map's water reflects less far away.** Smaller, but it takes the shine off the maps' lakes too, and `waterVisuals.ts` is on hold for the perf session.
