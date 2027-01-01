# STJ-LASTING: what makes lasting garbage late in a match, St. Jasper's, 64 fighters, Chaos CTF

2026-12-28, weapons session, `wip/stj-lasting`. Software drawing in a container several times slower than the owner's Mac:
counts and megabytes carry over, times do not. One seed (1), one run a figure unless said.

## Result in short

- Bodies built a minute once the match is under way: **39 before, 6 to 8 now** on a computer.
- **The full memory clean-ups did not become fewer and no gain in long pictures is claimed**: 240 s runs had 3 and 3 with
  neither mend, 4, 5, 4 and 3 with 32 spares, 3, 5, 3 and 3 with 48. The owner's recording on the new build decides.

## 1. Bodies (`?perfoff=bodyspare`: the old order, and 32 everywhere)

Not new looks: 0 of some 600 respawns asked for another one; 63 looks all match. The full pool of 32 threw out its
longest-kept body, often a look's only spare, and that look was built again at its next respawn.

| Pool | Built a minute, minutes 2 on |
|---|---|
| 32, the longest-kept goes (before) | 45, 39, 41, 30 |
| 32, a look's second goes first | 36, 33, 19, 24 |
| 48, a look's second goes first | 4, 8, 7, 7 |
| the rule as it stands, no measuring hook | 7, 8 |

48 beside 32, the game's own part of a picture (mean, first minute left out). The first two pairs ran 32 then 48, the last
two 48 then 32:

| Pair | 32 | 48 |
|---|---|---|
| 1 (my type checks and tests ran on the machine during part of the 48) | 18.5 ms | 21.3 ms |
| 2 | 16.0 ms | 18.1 ms |
| 3 | 15.0 ms | 13.9 ms |
| 4 | 14.6 ms | 15.2 ms |

The extra time in pairs 1 and 2 lay evenly over every part of the picture, so the cost was then measured directly
(`kept.mjs.txt`): in one frozen moment, the scene's two walks with the 40 to 43 kept bodies on its lists and taken off, four
times. Over the meshes 1.06/1.06, 1.30/1.28, 1.36/1.36, 0.88/0.88 ms; over the running clips 0.42/0.38, 0.54/0.50, 0.70/0.70,
0.30/0.26 ms. So all of them together cost 0 to 0.06 ms a picture here. Their paused shot and hit clips do stay on that list
(570 to 990 of 3,700 to 10,300 entries).

Memory: letting 45, 39 and 40 bodies go freed 3.6, 3.6 and 3.6 MB, about 0.09 MB each: 16 more are about 1.5 MB. This is the
page's heap; what they hold on the graphics card was not measured.

Roulette, where every life has another look, minutes 2 and 3: with 32, 21 and 22 respawns took a body back and 147 and 130
were built; with 48, 40 and 27 taken back, 124 and 117 built. The pool was full all the time at both sizes. It keeps 32.

## 2. Copies of still models (`?perfoff=copybounds`, `content/pointCache.ts` withSourceBounds)

Every copy of a gun or vehicle had all its points read again for its bounds, up to 87,064 in one picture. A copy now takes
the original's, the same numbers. In 120 s: 38 copies and 781,668 points before (4 to 14 ms for each of the large ones here),
none now. All 506 originals loaded in the match were compared with their own points: every bound right. A model with a
skeleton, morphs or several parts is measured as before.

## 3. Shapes for every shot (`?perfoff=shotshapes`, `game/arsenalVisuals.ts` keptShape)

Every nail, arrow, bolt or flare computed its spheres and cylinders anew. Now each part draws with one kept shape, made for the
first shot of its look, hidden, and gone with the match. Each part stays a mesh of its own, so the shader is the same.
Lasting garbage under the projectiles: 0.47 MB/s before, 0.32 now. The total did not move (5.57 and 5.58 MB/s): the runs
differ by more than this elsewhere. Not covered: the EMP's orb (`empFx.ts`).

## Left

Clips started again (`characterAnimator.ts`, after LADDER-CLIPS). Nothing else before the owner's recording.

## Files

`bodies.mjs.txt` (bodies built, and why; `MODE`, `POOL`), `kept.mjs.txt` (what kept bodies cost), `copies.mjs.txt` (points
read, and the check of the 506), `longs.py.txt` (long pictures). The clean-up and garbage scripts are in
`docs/perf/2026-12-28-stj-peaks`.
