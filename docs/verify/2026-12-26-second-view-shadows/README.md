# Two players on High: what the second view's shadows are made of (26 Dec 2026)

Counted for SEAT-SHADOW-CACHE, "Second half". Software (a container without a graphics card), 640 x 360, two shadow maps of 2048. Counts are real graphics calls, taken as they are made. No game code changed; the trials below swap the list of casters in the running page.

**Correction.** The 866 and 1,032 shadow draws a picture on [the slots page](../2026-12-26-slots/README.md) were too high: that script counted what is offered to the three cascades, before the rule that leaves out what lies outside a cascade's square. The numbers here replace them.

## The count

Second view, a picture, mean of four places. Draws / thousand triangles.

| | Sunstone Crag | `step_temple` replacement | `jungle_steps` replacement | `step_temple` today | `jungle_steps` today |
|---|---|---|---|---|---|
| **Kept still today for the first view (all)** | 263 / 472 | 142 / 511 | 149 / 645 | 216 / 1,053 | 179 / 319 |
| of it plants, full shape (cascades 1, 2) | 59 / 178 | 66 / 241 | 55 / 161 | 116 / 244 | 74 / 190 |
| of it plants, light shape (cascade 3) | 26 / 35 | 9 / 20 | 9 / 11 | 10 / 36 | 8 / 13 |
| of it walls and floors | 151 / 185 | 58 / 239 | 67 / 451 | 84 / 761 | 89 / 109 |
| of it rocks | 29 / 76 | 10 / 10 | 19 / 21 | 6 / 11 | 10 / 9 |
| **Drawn anew each picture (all)** | 195 / 881 | 278 / 2,128 | 293 / 2,285 | 113 / 459 | 85 / 329 |
| of it trees as they are drawn (nearly all the border's) | 9 / 5 | 224 / 1,845 | 234 / 1,993 | 54 / 60 | 36 / 77 |
| of it pickups, people, vehicles, small props | the rest | the rest | the rest | the rest | the rest |

On the replacements the trees' share by cascade is about equal: 69, 79 and 76 draws (`step_temple`), 60, 80 and 94 (`jungle_steps`).

## Which detail casts, and is there a simpler one?

- The map's own plants already do it well: full shape in the two near cascades, the light one in the far one.
- The **border's trees** do not, in the second view. The first view casts them from fixed sets: the front row in full near by, all behind it from the lightest shape (190 to 290 triangles a tree). The second view takes the trees as they are drawn at that moment, 128 to 2,998 triangles each, in all three cascades (`environmentVisuals.ts`, `shadowSets: 'first'`; `shadowCasters.ts`, `byView`). So a simpler shape exists.

## What a picture costs

Seconds a picture, software, middle values, both views together. Two places, but the second table one place.

| | `step_temple` replacement | `jungle_steps` replacement | Sunstone Crag |
|---|---|---|---|
| as it is (first run) | 5.4 and 7.2 | 5.2 and 3.9 | 0.9 |
| without any plant's shadow | 1.05 | 1.07 | 0.85 |
| without everything still | 4.6 and 6.4 | 4.5 and 3.6 | 0.84 |

Leaving out everything still changes little, within the noise (runs of the same thing differ by up to a third). The border's trees are the cost. Split on `step_temple`, one place:

| The second view's border trees | seconds | plants and rocks, draws / thousand triangles |
|---|---|---|
| as it is, before and after | 5.2 and 5.2 | 276 / 1,751 |
| none | 1.8 and 1.9 | 80 / 272 |
| the first view's fixed sets, all | 4.9 | 374 / 1,284 |
| of them the front row only | 2.3 | 147 / 639 |
| of them only what stands behind the front row | 4.1 | 307 / 917 |
| of them trunks only | 1.8 | 220 / 656 |
| of them leaves only | 4.6 | 234 / 900 |

**So it is neither draws nor triangles, but the leaves of the trees behind the front row:** a quarter of the triangles less gave hardly any time back. Leaves are pictures with holes, looked up point by point, many layers over one another.

## What I recommend

1. **First the cheap rule: the second view casts only the border's front row**, from the first view's fixed sets. No memory. In software 5.2 to 2.3 s a picture there. Its price: trees behind the front row throw no shadow in the second view, while the first still shows them. Most of those shadows should fall outside the ground one can walk on; this has to be looked at with a low sun.
2. **The kept map of about 50 MB alone does next to nothing here:** the border's trees aren't among the still things for the second view. It would help only together with the fixed sets, and would then take the leaves away as well without any visible change. Worth building only if the rule in 1 is seen, or if a graphics card says so.
3. On Sunstone Crag there is little to win in software by either.

## Not proven

- Any time on a graphics card. Leaves weigh far more in software than there, so the order of the causes can be another; the counts hold.
- How the rule in 1 looks: no pictures taken.
- The split was measured at one place of one map; `jungle_steps` got the first four trials only (as it is 5.2, no border trees 1.8, all fixed sets 4.3, without everything still 4.2 s).

Scripts: `scripts/seat.mjs <address> <map>` (the count), `seat2.mjs` (fixed sets in the trees' place), `seat3.mjs` (front row, behind, trunks, leaves; `VIEWS=1`).
