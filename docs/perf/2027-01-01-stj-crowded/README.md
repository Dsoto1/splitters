# STJ-CROWDED: St. Jasper's in a crowded fight

Owner's recording, 2027-01-01 17:21 UTC (Military TDM, 32 v 32, High, M1 Pro): 41.1 FPS. Seconds under 400 draws ran at 47.5 FPS, seconds at 500
and more at 34.7. One draw costs about 0.025 ms there. Everything measured below is the software renderer: counts and pixels, no
frame rates.

## 1. What a crowded view draws and nobody sees

32 v 32, High, 1200 × 675, 47 views turned to where most fighters stand. Each thing drawn was asked again against the finished
depth, in a frozen moment; then all unseen ones were left out together and the picture compared: the same to the pixel.

- In the first 18 views 145 of 230 draws of the main picture show nothing (shadow maps, depth passes and the mirror are apart).
- From the third of the views with the fewest draws to the third with the most (186 to 312): level 57 to 102, fighters 18 to 53,
  foliage 56 to 65, effects 26 to 34, glass 8 to 15, vehicles 4 to 12.

## 2. Leaving out what stands behind walls: built, measured, not kept

Prototype: commit 767971904a on this branch (reverted after it), `?perfoff=behindwalls`. The level's largest walls are drawn into a
depth picture of 128 × 64 points on the page's side, and everything but fighters and what is always drawn is asked by its box.

| | |
|---|---|
| Six crowded views, whole picture | 310 to 283 draws (9 %) |
| Finding it, in the game on this machine | 2.9 ms a picture |
| Finding it, alone in Node | 0.8 ms |
| Pixels changed | none in four views; 9 and 58 in two (below) |

At 500 draws that is about 44 draws, 1.1 ms of the owner's picture, less the finding: well under 1 ms gained. Offline the
same check found 95 draws of 230; 14 of those were fighters, which have a rule of their own, and a batch in the game stays as long as
any copy, or any of the last eight pictures, shows. What is left unseen (mean of four views, 90 draws):

- 45 are asked and do reach past the walls by their boxes: merged pieces of level, paths, fixtures and plants 50 to 200 m wide.
- 23 are effects that say they must always be drawn.
- 9 fighters, 6 windows, 6 doors' fittings and dropped guns, 3 held for a few pictures.

A finer depth picture doesn't help the first group; only smaller pieces would, and those are more draws wherever they do show.

The 9 and 58 pixels are fittings on doors: leaving out either of two straps 1.8 m apart changes the same pixels, so two
surfaces most likely lie on one another there and the order of drawing decides. Not followed up.

A fault to remember: in our render path Babylon places a mesh only while it walks the meshes picked for a camera. Whatever a
pick leaves out keeps the place it was last drawn at, so its box must be worked out by whoever leaves it out (the prototype's
first build lost a walker for good).
