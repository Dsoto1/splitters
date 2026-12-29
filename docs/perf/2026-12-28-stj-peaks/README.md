# STJ-PEAKS: long single pictures outside the drawing, St. Jasper's, 64 fighters, Chaos CTF

2026-12-28, weapons session. Measured on `wip/stj-peaks` with main 2e6b0943f in, unless said otherwise. All of it is
software drawing in a container several times slower than the owner's Mac: counts and megabytes carry over, times do not.

## Result in short

- Two sources of garbage are mended. **The number of full memory clean-ups did not move**: 4 and 3 in 240 s with both
  mends, 4 and 3 without. No gain in long pictures is claimed.
- What outlives the small clean-ups is now spread over many places; the largest is 18% of it.

## Causes found

- The game's own part: the mark cut under each new oil or fire patch (perf session, STJ-FIGHT), and the browser's clean-up.
- The messages' part: the clean-up; the death recap's drawing (3 to 7 ms here), the first kill feed row, an effect's first use.

## Mends

1. **Sharp character maps** (`?perfoff=sharpread`, `content/characterTextures.ts`). A character coming near had its whole
   file (2 to 3 MB) read into the page for its one sharp picture, again on every return. Whole files read before the mend,
   minute by minute: 96, 109, 126 MB. Now the browser holds the file (a Blob) and only the picture's bytes come in: the same
   download, the same picture. Kept: two numbers a picture, with the match. These buffers lie outside the page's heap, so the
   heap figures below cannot show this mend.
2. **The Exploding Sheep** (`?perfoff=skinbounds`, `content/models.ts`, `content/pointCache.ts`). Its 21,165 points were
   unpacked and skinned twice for every one thrown; now none after the first (24 sheep: 0 unpackings; off, 23 sheep: 46,
   392 ms). The hidden original no longer plays its clip, so all copies start alike.
   **What a player can see:** the first sheep of a match was 0.42 to 0.44 m tall and the later ones about 0.72 to 0.74; now
   all are the usual size (0.69 to 0.76 through the trot). `sheep.jpg`: above without the mend, below with it. The hit and
   the blast are the simulation's own (`content/throwables.json` `projectile`), so play is unchanged.

## Full clean-ups, 240 s each, same seed (`gc.mjs`, `gcsum.py`)

| run | heap freed, MB/s | of it by full clean-ups | full clean-ups (ms) | small ones |
|---|---|---|---|---|
| mends on, 1 | 74.3 | 6.1 | 4 (89, 173, 42, 44) | 608, 3,676 ms, longest 22.6 |
| mends off, 1 | 74.6 | 7.1 | 4 (122, 42, 174, 39) | 604, 3,946 ms, longest 27.0 |
| mends on, 2 | 71.4 | 5.1 | 3 (89, 72, 47) | 566, 3,597 ms, longest 28.7 |
| mends off, 2 | 73.6 | 7.1 | 3 (153, 69, 50) | 577, 3,893 ms, longest 24.3 |

What the full clean-ups free is lower with the mends in both pairs (5.1 and 6.1 against 7.1 and 7.1 MB/s). Two pairs of a
match that doesn't repeat exactly are too few to call that more than a sign.

## What outlives the small clean-ups now: 6.3 MB/s (`alloc.mjs`, `incl.py`, 150 s)

| share | MB/s | what | where |
|---|---|---|---|
| 18% | 1.14 | bodies updated; mostly clips started again (1.13 in all, wherever started) | `characterAnimator.ts` (lane A) |
| 16% | 1.02 | new bodies made | `characters.ts`, `view.ts` |
| 9% | 0.59 | models copied (guns, throwables) | `models.ts` |
| 8% | 0.51 | projectiles' shapes made for every shot | `view.ts`, `arsenalVisuals.ts` (perf session) |
| 8% | 0.48 | the engine asking whether materials are ready | Babylon |
| 41% | 2.56 | twelve smaller ones, 7% at most each | |

Models copied (`getdata.mjs`, 120 s): 62 copies of still models measured point by point, up to 87,064 points each, though a
copy has its original's bounds (93 ms in all). A small mend in `pointCache.ts`; not built.

Number arrays (`arrays.mjs`), third minute, before the merge: each new body's hand frame 0.6 to 0.8 MB/s (perf session has it),
the props' index lists about 0.7 (`propBatches.ts`, lane A).

Looked into and cleared: the hip cache of the characters' clips stops growing at 2,394 entries; hand marks are measured once
a model.

## Checks

- The 36 test files that name the changed files: 342 passed, 1 skipped, after the merge. `sheepSize.test.ts` shows the
  first and later sheep alike, and unlike each other with `?perfoff=skinbounds`.
- Flows `arsenal` and `characters` on the merged branch: all 42 checks passed.
- Sharp maps (`near.mjs`, canyon): 2048 near and 1024 away, before and after two lost contexts; no load failed.

The scripts lie here as `.txt`; they expect a readable build (`npx vite build --minify false --outDir dist-prof`).
