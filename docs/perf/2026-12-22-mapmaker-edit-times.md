# MapMaker's edit times on St. Jasper's, cold and warmed (MM-EDIT-WARM)

Lane A's lead, 2026-12-22, for information. **The gate stays as it is** (owner, 14:50 UTC: "keep the existing CI threshold calculation and five counted edits. Retain 210 ms as the comparison reference. Do not change the gate."). Nothing in `tools/perf/mapmaker-times.mjs` or package.json changed. The owner asked for matched cold and warmed runs, apart from each other, with every number, and for proof that each edit is really drawn.

## In short

- **On a quiet machine all of it is far under the limit.** Cold, the median of the five edits was 58 to 83 ms over five runs; warmed, 55 to 69 ms. The limit there was 200 ms (scale 1.00), the reference 210 ms.
- **The first of the five is not the slow one.** Cold, by position: 69, 71, 75, 74, 53 ms. Only the fifth, a window like the first, is quicker. (By then the page has made twelve other edits, as in the gate. The page's very first edit of all, walls made breakable, does take longer: 146 ms against 87 for the four after it, over the ten runs. The gate times that kind apart, and its median of five was 90 and 85 ms.)
- **A warm-up edit saves little:** 73 against 62 ms for the median run, a difference smaller than the one between runs of the same kind.
- **Every one of the 50 edits was drawn** (below).
- **One edit of 50 paused:** 419 ms (warmed run 3, the arched door), 395 ms of it inside the drawing step. What paused wasn't measured; a clean-up of the page's memory is the likely cause. One slow edit doesn't move a median of five. A miss needs three, and in CI's misses they stood anywhere among the five (below), so a warm-up edit is no cure for them.
- **This machine can't show CI's rare miss.** CI's machines take a little over twice as long for the same edits (median 154 ms).

## How it was measured

- MapMaker with St. Jasper's Military Academy opened from the list, a one-bay room built on open lawn, then five openings on its south wall, 3 s apart: window, door, arched window, arched door, window. That is the gate's own step, on the gate's own build of the page (853afde93, the round that lands tonight as it was built for its pictures). The time is `EditorApp.refresh`: the map worked out again with the edit in it, the ground under it too, and the changed parts handed to the graphics.
- **Cold:** a new browser and page for each run, with the gate's other edits before (five breakable walls, six moves, the room); the first of the five is the first opening made in it, and that is the "first use" below. **Warmed:** the same, with one more opening first, taken back with undo; then the five. After the undo the wall was as before in all five runs.
- One after the other on an otherwise idle machine (98 to 99 % idle before each start; helpers' work held back): gate, cold 1, warmed 1 and 2, cold 2 and 3, warmed 3 and 4, cold 4 and 5, warmed 5, gate. 15:40 to 16:32 UTC.
- **Scale and limit** are the gate's own: a fixed calculation is timed three times before and three times after; its median over 1,800 ms, between 1 and 1.5, times 200 ms. This machine is faster than the usual one, so the scale is 1.00.
- Four processors, no graphics card (software drawing). The numbers are this machine's, not a player's.

## Cold: the five edits as the gate makes them

| Run | UTC | 1 window | 2 door | 3 arched window | 4 arched door | 5 window | Median of the five | First use (= edit 1) | Speed test, median of six | Scale | Limit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cold-1 | 15:49 | 63 | 69 | 91 | 62 | 62 | **63 ms** | 63 ms | 1264 ms | 1.00 | 200 ms |
| cold-2 | 16:01 | 50 | 58 | 69 | 71 | 51 | **58 ms** | 50 ms | 1327 ms | 1.00 | 200 ms |
| cold-3 | 16:05 | 101 | 71 | 92 | 83 | 53 | **83 ms** | 101 ms | 1410 ms | 1.00 | 200 ms |
| cold-4 | 16:18 | 88 | 85 | 75 | 74 | 62 | **75 ms** | 88 ms | 1356 ms | 1.00 | 200 ms |
| cold-5 | 16:22 | 69 | 74 | 73 | 77 | 47 | **73 ms** | 69 ms | 1362 ms | 1.00 | 200 ms |
| **median of the runs** |  | **69** | **71** | **75** | **74** | **53** | **73 ms** | **69 ms** | 1356 ms |  |  |

## Warmed: one more opening first, undone, then the same five

| Run | UTC | 1 window | 2 door | 3 arched window | 4 arched door | 5 window | Median of the five | Warm-up: the edit (first use) | Warm-up: its undo | Warm-up in all, waits included | Speed test, median of six | Scale | Limit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| warm-1 | 15:53 | 51 | 58 | 64 | 62 | 88 | **62 ms** | 66 ms | 62 ms | 5.4 s | 1292 ms | 1.00 | 200 ms |
| warm-2 | 15:58 | 64 | 69 | 62 | 55 | 60 | **62 ms** | 58 ms | 65 ms | 5.5 s | 1279 ms | 1.00 | 200 ms |
| warm-3 | 16:10 | 62 | 65 | 77 | 419 | 67 | **67 ms** | 94 ms | 70 ms | 6.1 s | 1359 ms | 1.00 | 200 ms |
| warm-4 | 16:14 | 51 | 56 | 69 | 70 | 102 | **69 ms** | 60 ms | 82 ms | 6.6 s | 1390 ms | 1.00 | 200 ms |
| warm-5 | 16:26 | 55 | 47 | 62 | 64 | 51 | **55 ms** | 77 ms | 58 ms | 6.3 s | 1377 ms | 1.00 | 200 ms |
| **median of the runs** |  | **55** | **58** | **64** | **64** | **67** | **62 ms** | **66 ms** | 65 ms | 6.1 s | 1359 ms |  |  |

## The gate itself, unchanged, before and after the ten runs

| Gate run | 1 window | 2 door | 3 arched window | 4 arched door | 5 window | Median | Speed test (ms) | Scale | Limit | Result |
|---|---|---|---|---|---|---|---|---|---|---|
| 15:40, before the ten | 60 | 65 | 62 | 68 | 51 | **62 ms** | 1551, 1242, 1471, 1250, 1237, 1231 | 1.00 | 200 ms | passed, first attempt |
| 16:26, after them | 60 | 50 | 76 | 79 | 64 | **64 ms** | 1275, 1392, 1463, 1880, 1249, 1299 | 1.00 | 200 ms | passed, first attempt |

## Each edit was drawn

Two checks. **By the page's own count:** after each edit the revision drawn was the revision edited, 50 of 50. **By eye:** a picture after every step, from the same place, 70 in all; I looked at each. Every opening stands in the wall it was made in, the same in all ten runs, and after the warm-up's undo the wall is closed again. (Over the doors the pictures show a gap, and of the arched door's arch only two stones: MapMaker hides them with the storey above, LINTEL-LEVEL in docs/QUEUE.md. In a match they are there.)

## What CI's own logs say

197 measurements of the gate since 18 December (read from the logs of its performance jobs at 14:20 UTC; 26 more were the same ones again, carried along in the log of a re-run, and are left out):

| | 1 window | 2 door | 3 arched window | 4 arched door | 5 window |
|---|---|---|---|---|---|
| Median by position | 153 | 168 | 160 | 151 | 118 ms |
| Slowest of its five | 41 times | 61 | 45 | 39 | 11 |

A measurement's median is 154 ms with all five edits and with the last four. **Over the limit: 3 of 197.** The slow edits stood at places 2, 3 and 4 (337, 318, 282 ms; limit 244), at 1, 2 and 4 (245, 262, 232; limit 224) and at 3, 4 and 5 (257, 221, 258; limit 210). Without its first edit one of the three would have passed (211 against 224), the other two not. The scale was 1.00 in 82 of them and 1.50, its most, in one.

## The Save's limit, a separate matter

The same gate times the Structure Designer's Save of a structure with ten copies on the map: 163 and 156 ms here, against 600 ms. In CI 19 of the 22 limits missed since 18 December were this one, the last on 21 December at 22:50 UTC, before MM-SAVE came to main (22 December, 08:46 UTC). Its before-and-after comparison gets a page of its own.

## Open

Nothing for the gate. If a miss comes again, its log has all five times: look first at how busy the machine was and at the page's memory, not at the first edit.
