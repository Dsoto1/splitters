# The graphics lost while a match loads, and walls that break (1 January 2027)

Helper 3, lane A. Everything here in software drawing, headless Chromium; no real graphics card, phone or Safari was tried.

## The graphics context lost while a match loads

`before-after.jpg`, St. Jasper's on High, Test from MapMaker. Babylon makes again what was there as the context went; what was still on its
way it got wrong in six ways, each named in `packages/client/src/loadingAtLoss.ts` and with a unit test of its own (7, red without it).

| | Without | With |
|---|---|---|
| St. Jasper's, High, loss at seven moments between 0 and 3 s after the match has its picture | things missing in most starts | 12 of 12 right: no draw refused, roof, tree and path in the healthy start's colours |
| Canyon, High: draws refused of about 600 (two runs each) | 69, 72 | 0, 0 |
| Maple Court, High: draws refused of 542 to 644 (three runs each) | 410, 410, 123 | 0, 0, 0 |

The flow `arsenal` holds the Canyon case from now on.

**An ordinary start** (no loss; St. Jasper's from MapMaker, until the loading screen is gone, in turn on the same machine):

| | Without, s | With, s | Textures |
|---|---|---|---|
| High, six each | 41.4, 42.4, 43.6, 44.0, 44.5, 45.0 | 44.3, 44.8, 44.9, 44.9, 46.3, 46.9 | 787 MB in all twelve |
| Low, three each | 35.1, 40.7, 42.5 | 34.1, 34.8, 35.4 | 586 MB in all six |

The middle ones are 1.1 s apart on High one way and 5.9 s on Low the other way. So the mend's own work was timed inside one start on High: 544
calls, 0.2 ms in all. The differences are the machine's. Time a picture, High: 871 to 946 ms without, 875 to 930 with.

## Walls that break

`walls-high.jpg` and `walls-medium.jpg`: the coverage map, a room's wall and one behind a stone front, whole, broken and back in the next round,
each from the side and from above; left before, right after. The pairs differ by 2 % of the points at most, and where that was looked up it is
swaying grass and the sky. No shadow is missing or there twice.

| Slowest picture after the first break (one run each) | Before | After |
|---|---|---|
| High (usual: 774 and 914 ms) | 1,984 ms | 1,305 ms |
| Medium (usual: 499 and 493 ms) | 1,792 ms | 529 ms |
| The map's merged casters made again over two breaks and the return | 8 and 9 times | never |

The walls have a mark of their own (`castsAlone`), not the props' `breakable`, which also keeps blood and soot off.
