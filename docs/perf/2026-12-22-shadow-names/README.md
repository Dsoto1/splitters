# What the still-shadow cache refuses, by name (perf session, 2026-12-22)

Merged tree f4a4d820e with the sun strips off (`?perfoff=sunskirts`), day cycle on, one bot. 10 s standing, then 30 s walking
and turning, at a made 60 frames a second. **Software rendering: triangle and draw counts only, no times.** Tool:
`shadow-names.mjs.txt`; every group by name, clause and count in the `names-*.json` files.

## Average per frame while walking (thousand triangles; draws)
| | Market Town High, 1 player | High, 2: first / second map | Medium, 1 | Medium, 2 (one shared map) | St. Jasper's High, 2: first / second map | St. Jasper's Medium, 2 |
|---|---|---|---|---|---|---|
| Forest border | **918 (66 %); 157** | 921 (65 %); 159 / 984 (52 %); 197 | 189 (53 %); 57 | 190 (48 %); 59 | none | none |
| Backdrop trees | none | none | none | none | 230 (35 %); 72 / 250 (6 %); 96 | 51 (20 %); 25 |
| Pickups | **448 (32 %); 30** | 449 (32 %); 31 / 464 (24 %); 34 | 154 (43 %); 11 | 155 (39 %); 11 | 269 (41 %); 15 / 371 (9 %); 23 | 118 (46 %); 7 |
| Characters, held guns | 13 | 47 / 140 | 13 | 47 | 31 / 135 | 43 |
| Window bars (`glass_bars_`) | none | none | none | none | 97 (15 %) / 99 (2 %) | 33 (13 %) |
| Kept by the cache | 4 | 4 / 321 (17 %) | under 3 | under 3 | 16 / 3,331 (77 %) | 10 |
| Typical frame, both maps | 1,359 | 3,321 | 359 | 391 | 4,899 | 245 |
| Heaviest frame | 1,531 | 3,534 | 465 | 505 | 5,873 | 774 |

With the two players' routes swapped, Market Town's shares are the same within 2 points.

## Why each is refused
- **Forest border** (`borderVisuals.ts` through `environment/envScatter.ts`) and **backdrop trees** (`backdrop.ts`, the same
  way): "copies without a version". They never changed while standing. Walking, the border's 77 batches changed 973 times in
  30 s (sampled ten times a second), as trees change level of detail. The backdrop's trees do cast, though a comment in
  backdrop.ts says the backdrop casts nothing; that holds for its props only.
- **Pickups** (`pickupBatch_`): the same clause, but **they really move**: every sample, standing or walking, because they
  turn. No cache can keep them. One batch holds every
  copy of a kind on the map, near or far, and draws them all with the same detail in each cascade: Market Town's five Repeating
  Arbalests (12,020 triangles each) are 60,100 triangles, three times a frame on High. They are marked as small casters
  (`game/pickupBatch.ts:75`: only near the camera), but the batch is drawn whole.
- **Window bars**: the same clause; they never changed in the run.

## Does it reach the map?
The boxes round the trees overlap both maps' bounds (Market Town's border runs from 135 m west to 134 m east of a map that
ends at 52), and the sun is always to the south, so southern trees can cast into the map. What share of the trees does was
not worked out; it bounds what may be left out.

## Not covered
A prop broken in play; three and four players; memory; other forest maps; any time on real hardware.
