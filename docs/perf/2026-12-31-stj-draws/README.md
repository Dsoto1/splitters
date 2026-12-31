# ST-JASPERS-DRAWS: what St. Jasper's draws more than in the recording (31 December 2026, counting only)

Main 5f1a81c531 (with steps 173 to 176) against ca3576203, the build of the owner's recording of 29 December, 16:27 UTC.
St. Jasper's, alone in the match, no fight, 1200 x 675. Eight places: the recording's four slow ones, three doors of core-feel's
page, the start; four directions each on High, two on Medium. Standing and walking give the same.

**In short:** 14.5 draws a picture more on High (202.9 to 217.4, 7 %), 12.2 on Medium (163.5 to 175.7, 7 %). About half is new kinds
of trees and plants, the other half the doors. **Taking the doors back is worth about 0.2 ms of the owner's 24 ms picture, no more.**

| Draws a picture | High: then, now | Medium: then, now |
|---|---|---|
| door leaves, with the numbers' one draw | 0 to 9.3 | 0 to 8.6 |
| door handles and straps | 0 to 6.0 | 0 to 6.2 |
| the old doors' parts and other single props | 16.2 to 9.5 | 17.1 to 9.8 |
| furniture drawn together | 13.1 to 10.5 | 13.3 to 10.6 |
| **doors and furniture together** | **29.3 to 35.3: +6.0** | **30.4 to 35.2: +4.8** |
| **trees, shrubs, tall grass, ferns** | **30.1 to 37.8: +7.8** | **33.5 to 40.3: +6.8** |
| grass and flowers on the ground | 17.1 to 18.1 | 15.1 to 15.9 |
| shadow passes | 17.5 to 17.1 | not told apart, passes together +0.2 |
| frames, lamps, walls, paths, glass, vehicles, sky | the same within 0.2 | the same within 0.3 |

(Then and now by place, High: hall 208 to 226, entrance 210 to 223, court 194 to 208, lawn 178 to 185, chapel door 222 to 244,
dormitory doors 210 to 230 and 194 to 209, start 206 to 214.)

- **Doors:** leaves of one kind are one draw already, wherever they hang. What costs is the number of kinds: 21 leaf and hardware
  models were seen, some drawn at two levels of detail; up to 23 draws in one view, for 6,000 triangles.
- **Trees:** each kind costs a draw for its bark, one for its leaves and one for its far picture. Birches went from 4 to 39;
  tall grass (62) and bracken (60) are new; pines from 1 to 15. Of today's 37.8 draws 15 are leaves, 10 bark, 8 far pictures.
- **Shadows** cost no more than before.

**How sure:** the old build counted twice (separate loads): the same in 17 of 32 views, within 8 in the rest, mean 0.2 apart.
Today's build once on High. No people, effects or marks in it; in the owner's fight they come on top (441 draws there).

## What it is worth

**Corrected 13:27 UTC 12-31:** by the recording of 16:27 UTC 12-29 a draw costs about 0.025 ms, not 0.012. So read 0.4 ms for the 14.5 draws, and about
0.3 for the door cure (docs/perf/2026-12-31-page-parts on `wip/lights-once`). The text below and the short version above have the older price.

In the owner's recording of 29 December, 02:59 UTC, drawing took 6.4 ms for 514 draws: 0.012 ms each. So 14.5 draws are about 0.2 ms, and all
door draws together the same. That is under 1 % of a picture at 38.7 FPS. A guess from a mean, not a measurement of these draws.

## What could be built

1. **Resting doors drawn together.** The merged furniture already lets single pieces out and takes them back (`propBatches.ts`,
   breakable copies), and our own kit shares one material there. A leaf at rest, shut or open, with its handles would be in one mesh
   of the doors' own; one that starts to swing leaves it and is drawn as today until it rests. Expected: 15 draws to 2 to 4 with
   nothing moving, more in a fight where doors of several kinds swing at once. Files: `madeDoorVisuals.ts` (lane A's), perhaps a new one.
   Its own mesh, so that a door moving doesn't make a square's furniture be listed again.
2. **Far pictures of trees on one sheet:** 8 draws to about 2. Lane A's files (`envScatter.ts`, `environmentVisuals.ts`). Not looked into.
3. **Fewer kinds in one view** is the map's: a content choice, not mine.

`zz-count.mjs` (the counter; needs this session's page library) and `cnt.py` (the table) are here for the record.
