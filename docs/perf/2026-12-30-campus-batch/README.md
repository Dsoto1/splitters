# What the campus batch costs (30 December 2026)

St. Jasper's on `main` 0e76a781f7 (before the batch) against 6161c9ee03 (the batch; the landed 3b20afefd2 is the same code, only docs differ).
The batch holds more than the campus: also the menu's characters and the seams.

**In short: no place got more than 5 % dearer, and nothing needs mending.** Draws are the same (mean 166 and 166 on High, 146 and 146 on Low), triangles 1 to 5 % up. In the 32 v 32
Chaos CTF match a picture costs the page the same: on High 21.1 before and 20.6 ms after, on Low 19.3 and 19.4 ms (eight matches each). **Not measured: a real graphics card.** All
times are this machine's, without one.

## 1. Still pictures: exact

18 places, four directions each, nobody else on the map, main → batch, the mean of the four. The first 12 places are those of docs/perf/2026-12-27-stj-choppy.

| Place | High: draws | triangles, thousand | Low: draws | triangles, thousand |
|---|--:|--:|--:|--:|
| place 1 | 152 → 151 | 864 → 877 | 129 → 129 | 562 → 575 |
| place 2 | 171 → 170 | 1100 → 1116 | 138 → 138 | 586 → 598 |
| place 3 | 160 → 158 | 992 → 1009 | 147 → 147 | 654 → 673 |
| place 4 | 164 → 163 | 1018 → 1034 | 148 → 148 | 774 → 789 |
| place 5 | 181 → 180 | 1180 → 1199 | 140 → 140 | 580 → 590 |
| place 6 | 162 → 160 | 1107 → 1136 | 144 → 144 | 788 → 817 |
| place 7 | 166 → 164 | 1015 → 1032 | 138 → 138 | 695 → 713 |
| place 8 | 177 → 176 | 1379 → 1416 | 154 → 153 | 840 → 866 |
| place 9 | 168 → 170 | 1233 → 1260 | 147 → 147 | 885 → 913 |
| place 10 | 160 → 158 | 1112 → 1131 | 145 → 145 | 767 → 784 |
| place 11 | 151 → 149 | 781 → 794 | 143 → 143 | 564 → 581 |
| place 12 | 142 → 141 | 814 → 830 | 132 → 132 | 599 → 616 |
| Aldergrove, front | 186 → 186 | 1474 → 1525 | 159 → 160 | 892 → 926 |
| Aldergrove, lobby | 185 → 187 | 1520 → 1571 | 160 → 164 | 934 → 967 |
| mess hall kitchen | 163 → 162 | 1342 → 1381 | 145 → 146 | 923 → 957 |
| Heritage Court | 163 → 167 | 1148 → 1193 | 148 → 148 | 824 → 858 |
| roof by DeVarne | 179 → 178 | 1379 → 1416 | 158 → 159 | 907 → 939 |
| brick walk | 164 → 167 | 1188 → 1225 | 148 → 148 | 887 → 928 |
| **mean** | 166 → 166 | 1147 → 1175 | 146 → 146 | 759 → 783 |

- Most draws up: Heritage Court on High, 163 → 167 (+2.5 %): the honors wall, its guns and the memorials. Then the brick walk (+1.7 %).
- Time of a picture drawn in software, mean: High 670 → 684 ms, Low 370 → 378 ms, +2 %. The batch was always measured second.
- Five places first read more than 5 % slower. Measured again the other way round (batch first): place 5 +0.3 %, place 9 +1.5 %, place 11 -1.8 %, on Low Aldergrove's front +0.1 %
  and the mess hall kitchen +3.5 %. So the first readings were mostly the order, not the batch. The kitchen's +3.5 % goes with its triangles
  there (+3.7 %): freezers, hood, boxes.

## 2. The match: 32 v 32, Chaos, CTF

Seed 1, the player set down at the same 18 places in turn, 9 s each, turning once round; two matches a build, in the order main, batch, batch, main. Draw calls are
counted, not made; "ms" is the page's own work from the beginning to the end of a picture. Middle picture per place, the two matches side by side.

The page's work per picture in ms, middle / slowest twentieth (p95), mean of the 18 places, a match per entry:

| | main 0e76a781f7 | the batch's code with main's old map | the batch |
|---|---|---|---|
| High, two matches each | 20.8 / 41.8, 21.5 / 39.8 | | 20.3 / 40.2, 20.9 / 38.3 |
| Low, first series | 15.6 / 31.0, 15.8 / 31.6 | | 16.4 / 30.6, 16.7 / 32.0 |
| Low, second series | 20.1 / 38.9, 19.1 / 37.8 | | 22.0 / 42.3, 21.4 / 42.4 |
| Low, third series, four each, evenly mixed, nothing else running | 22.1 / 42.0, 21.3 / 40.9, 20.1 / 36.9, 20.3 / 38.7 | 22.2 / 40.9, 20.7 / 38.1, 19.4 / 37.0, 19.5 / 36.5 | 20.1 / 36.2, 20.3 / 37.6, 18.2 / 36.1, 20.0 / 38.4 |
| **Low, third series, mean** | **21.0 / 39.6** | **20.4 / 38.1** | **19.7 / 37.1** |

**The rise on Low that wasn't one.** In the first two series the batch read 5 and 10 % dearer on Low, in every match. The third series was made to find out whether the map or the code
does it: neither. There the batch is the cheapest of the three, and all eight matches a build give 19.3 and 19.4 ms. This machine itself drifts more (the same build and settings: 15.6 to 22.1 ms
within three hours; other work ran beside the second series). So a difference under about 10 % can't be told from four matches here.

Draws in the match: High 249.6, 260.8 (main) and 246.9, 260.9 (batch); Low, third series, 190.6, 192.9 and 193.8.

The first two matches a build, place by place, middle picture:

| Place | High: draws, main | batch | ms, main | batch | Low: draws, main | batch | ms, main | batch |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| place 1 | 142 / 144 | 156 / 139 | 13 / 12 | 12 / 11 | 113 / 113 | 108 / 109 | 10 / 9 | 10 / 10 |
| place 2 | 177 / 173 | 150 / 165 | 18 / 15 | 15 / 15 | 119 / 130 | 118 / 133 | 12 / 14 | 12 / 13 |
| place 3 | 226 / 213 | 193 / 200 | 22 / 19 | 19 / 17 | 164 / 151 | 143 / 149 | 16 / 15 | 16 / 14 |
| place 4 | 190 / 197 | 189 / 215 | 18 / 16 | 15 / 19 | 150 / 146 | 146 / 157 | 12 / 12 | 15 / 16 |
| place 5 | 158 / 180 | 168 / 181 | 14 / 14 | 15 / 16 | 130 / 124 | 119 / 133 | 15 / 13 | 12 / 15 |
| place 6 | 183 / 214 | 213 / 202 | 16 / 18 | 18 / 16 | 173 / 152 | 184 / 166 | 14 / 14 | 16 / 14 |
| place 7 | 226 / 201 | 207 / 255 | 19 / 18 | 17 / 21 | 170 / 153 | 193 / 173 | 18 / 14 | 19 / 16 |
| place 8 | 265 / 486 | 305 / 272 | 22 / 37 | 25 / 22 | 233 / 179 | 250 / 215 | 21 / 17 | 21 / 20 |
| place 9 | 249 / 289 | 299 / 258 | 19 / 24 | 22 / 19 | 268 / 217 | 258 / 215 | 19 / 20 | 20 / 18 |
| place 10 | 204 / 196 | 206 / 196 | 17 / 18 | 19 / 17 | 159 / 138 | 155 / 197 | 12 / 14 | 16 / 15 |
| place 11 | 186 / 161 | 195 / 214 | 15 / 14 | 19 / 18 | 118 / 148 | 135 / 119 | 12 / 16 | 14 / 14 |
| place 12 | 131 / 152 | 153 / 169 | 14 / 16 | 14 / 17 | 106 / 107 | 111 / 117 | 12 / 13 | 12 / 16 |
| Aldergrove, front | 391 / 287 | 396 / 386 | 32 / 20 | 29 / 30 | 215 / 262 | 236 / 282 | 16 / 21 | 18 / 23 |
| Aldergrove, lobby | 366 / 334 | 396 / 452 | 28 / 25 | 31 / 32 | 215 / 284 | 240 / 268 | 14 / 18 | 16 / 22 |
| mess hall kitchen | 308 / 270 | 321 / 264 | 22 / 19 | 24 / 20 | 185 / 217 | 183 / 241 | 12 / 15 | 14 / 19 |
| Heritage Court | 315 / 403 | 314 / 374 | 24 / 36 | 24 / 29 | 273 / 261 | 286 / 204 | 21 / 18 | 21 / 17 |
| roof by DeVarne | 383 / 432 | 305 / 317 | 30 / 36 | 24 / 25 | 287 / 278 | 239 / 268 | 22 / 19 | 19 / 20 |
| brick walk | 392 / 363 | 278 / 437 | 30 / 30 | 25 / 32 | 265 / 300 | 275 / 225 | 22 / 21 | 21 / 18 |

The same seed doesn't give the same fight: one place differs by up to 80 % between two matches of the same build (place 8 on main: 265 and 486 draws). So single
places can't be judged from the match, only the mean; for places use the first table.

Scripts: `cost.mjs.txt` (the match), `split.sh.txt` (the third series), `spots.json`. Both builds were served from their checkouts, not minified.
