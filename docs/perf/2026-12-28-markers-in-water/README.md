# MARKERS-IN-WATER: the markers over heads stay out of the water's depth map

2026-12-28, weapons session, `wip/markers-in-water` off main 8a0574038. High's water reads how deep it is behind each point from a
depth map; the markers over heads (discs, rank badges, the leader's star) were drawn into it for nothing. Now they carry a mark
(`metadata.marker`, `game/view.ts` tagDisc and createCrown) and the map's filter leaves them out (`game/waterVisuals.ts`
depthNearWater). Where the height fog reads the same map it stays whole, as before.

Measured at Pharaoh's Reach with fighters put in the shallows (`markers.mjs.txt`): one moment drawn eight times in turn, with the
markers left out and in, in software.

| View | Markers in the map before | Draws a picture | Pictures against each other |
|---|---|---|---|
| High, 16 bots, one view | 5 | 326 before, 321 now | the same, to the pixel |
| High, 48 bots, one view | 0 | 448 both | differ no more than two drawings of the same kind |
| Medium | no depth map | no change from this | the same |
| High, two views | the depth map is off | 666 both | the same |

- **What it saves:** a draw for each marker over or in the water, up to 24 characters. In bigger matches all markers of a colour are
  one draw whose bounds lie at the map's origin, so there it saves one or two draws, and only on maps with water at the origin.
- At Saltmarsh Harbor nothing changes: its quay is so high over the water that no marker there reached the map.
- The markers themselves are still drawn: `high-one-view.jpg`, `high-two-views.jpg`.
- In the pictures with 48 bots, on Medium and with two views, 230 to 4,522 pixels differ between any two drawings, of the same kind
  or not: small effects that move on with every picture drawn.
