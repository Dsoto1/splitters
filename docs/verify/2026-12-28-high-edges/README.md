# HIGH-EDGES: High on a computer draws without edge smoothing (28 December 2026)

**In short:** on High a computer's picture has no edge smoothing at all, on Medium it has. With the corner shading on, the scene is drawn
into a target of one sample, and the cheap smoothing pass (FXAA) is off because the setting counts on that target's samples. Switching the
pass on makes edges visibly calmer for a cost too small to measure here. **Not changed yet:** the 45 FPS work comes first; then the owner
sees these pictures.

`edges.jpg`: five views of St. Jasper's, 1600 × 900, each cut out where the two pictures differ most, three times enlarged. Left High as it
is, right with the pass. Lost with it: a little sharpness in fine brick and grass.

**How much edges crawl.** The same view, then turned by a tenth of a degree: share of all colour values that change by more than a little.
The clock and the wind stood still; nothing moved but the view.

| View | Today | With the pass | Time of a picture (software), today / with |
|---|---:|---:|---:|
| Avenue | 3.9 % | 2.2 % | 2,708 / 2,669 ms |
| West road | 2.3 % | 1.2 % | 2,293 / 2,454 ms |
| Hall, near | 2.2 % | 1.6 % | 2,933 / 3,060 ms |
| North | 3.8 % | 2.6 % | 2,371 / 2,288 ms |
| From above | 1.9 % | 1.2 % | 2,244 / 2,190 ms |

(A sixth view, the plaza, was dropped: its two pictures weren't taken from the same angle.)

The times differ by −3 to +7 %, both ways: that is the noise of this measurement. On a real graphics card the pass is one full-screen step
with about ten reads a pixel; lane B's "Compare graphics passes" would show its cost once it is on.

**The other ways.** Four samples in the corner shading's target: about 600 MB at 2400 × 1197, too dear. Leaving it: costs nothing, and
edges go on crawling.
