# STJ-GARBAGE: what a fight throws away, St. Jasper's, 64 fighters, Chaos CTF, High

2026-12-28, weapons session, `wip/stj-garbage`: main 9345604f3 with `wip/stj-lasting` and `wip/markers-in-water` in. Software drawing in
a container several times slower than the owner's Mac, 19 to 22 pictures a second: kilobytes a picture carry over, times do not. One seed.

## Result in short

- Garbage comes in two kinds. **Most is gone at the next quick clean-up** (about 44 MB a second here in all). **About 5 MB a second
  outlives those** and fills the memory until a big clean-up, the kind a long picture falls on. This page goes for the second kind.
- Four things are used again instead of built anew. The first three, measured at their own places: **0.52 to 0.19 MB a second**, about 7 % of what lasts.
- **No fewer long pictures and no higher frame rate are claimed.** The whole varies between 190 and 310 KB a picture from one 50 s to the
  next, more than these save, so it shows only at their own places. Most of the rest lies in files of other sessions (below).

## What was done

| Step | `?perfoff=` | Lasting garbage without | with |
|---|---|---|---|
| A shot's body goes out again as the next of its look (nails, darts, swarm rockets, rockets, plasma…; `game/spentShots.ts`) | `spentshots` | 0.29 MB/s | 0.14 MB/s |
| A sheep that has gone goes out again, skeleton and clips and all (same file) | `spentshots` | 0.14 MB/s | 0.01 MB/s |
| One capsule shape a match stands in for bodies, not one worked out at every return (`game/bodyCapsule.ts`) | `onecapsule` | 0.09 MB/s | 0.03 MB/s |
| A sheep walks on in the playback it stopped in, not in a new one (`game/arsenalVisuals.ts`) | `sheepwalk` | about 0.06 MB/s | not measured again |

The first three rows: means of four stretches of 50 s each, with and without in turns within one page load (`ab.mjs.txt`, `part.mjs.txt`); in every step
the worst stretch with it is below the best without. At most 24 bodies a look are kept. `test/spentShots.test.ts` compares a shot sent
out again with one just built, picture for picture, for every look `arsenalVisuals.ts` draws; the rest were looked at in the match (below); `test/bodyCapsule.test.ts` the capsule corner for corner.

**Looked at in the match** (`seen.mjs.txt`, 160 s, reuse on and off in turns, every picture of a shot that has flown 0.4 s): the same parts are
drawn on a shot sent out again as on a new one for all 16 looks that flew in both halves, none missing: 1,206 of 1,259 nails were sent
out again, 140 of 152 swarm rockets, 43 of 58 sheep, 32 of 38 rockets. Flares show nothing for a while at their end with and without.

**Unit tests** of the client: all 5,855 pass (one, `inverterLook`, builds a view by hand and had to be given the pool). **Flows:** `arsenal`, `tracers`, `coverage`, `sceneretention`, `warmvariants`, `flashing` pass; `physicsfx` passes with CI's waits. With this
machine's own waits it stops at its first step, the 60 s for the match to start, on this branch and on main 0.13.0 alike.

## Where the rest is

What lasts, without our steps, four stretches (mean 258 KB a picture), by file:

| Place | Share | Whose |
|---|---|---|
| `characterAnimator.ts`: clips started again on bodies (`driveClipGait`, `play`, `revive`, `holdDeathPose`) | 26 to 28 % | lane A's, waits for the ladder |
| Marks on the ground: `splatDecals.ts` (`cut`, `receivers`) | 7 to 8 % | perf session |
| Shader settings worked out in full for every new mesh with a plain material, most of them marks | about 8 % | follows the marks |
| `godotVfx.ts` (`pieceOf` most) | 8 to 9 % | perf session |
| Moving the clips themselves, inside the engine | 4 % | follows the clips |
| Copies of guns in hands and dropped: 690 and 136 a minute | 3 % | left: fighters really change guns that often, and taking one out of a hand is lane A's file |

**A mark that spreads costs a full set of shader settings a picture:** `Splats.spread` writes its texture coordinates through
`updateVerticesData`, which flags the whole mesh. Counted: 0.94 a picture over 40 s. Writing into the vertex buffer itself would flag nothing.

What goes at the next quick clean-up (2,340 KB a picture): the drawing inside the engine 22 %, `characterAnimator.ts` 23 %,
`godotVfx.ts` with its curves 7 %, marks 6 %, the shadow squares 3 %, `patchFire.ts` 3 %. The rest is spread over a hundred places
under 2 % each.

In the first minute of play the scene is asked 57 times whether all is ready while files still come in, 54 ms each here. It ends by itself
and is not garbage of the fight; noted, not touched.
