# Sunstone Crag before the in-house rocks and debris

Perf session, 23 Dec 2026, 03:35 UTC. Main 0405fcfc8. **Counts only, software drawing**: nothing here says how fast the map runs.

The "before" for lane A's families: run the same command after each one and lay the two files side by side.

## To repeat

From a worktree with a build (`dist` or another folder), about 50 minutes for everything here:

    node docs/perf/2026-12-23-sunstone-baseline/measure.mjs <site dir, absolute> <out.json> [pictures dir]

`QUALITIES=low SEATS=1` does a part of it. `CHROMIUM=<path>` picks the browser. The numbers of this run: `before-0405fcfc8.json`.

- Six fixed views, named by where they stand (x, z): five at eye height, one from 55 m up at (-60, 20), looking 50 degrees down.
- The eye is pinned; every row says whether it was in place before and after the count (`inPlace`; all 36 were).
- Characters are hidden; your own gun is in the picture. 24 frames are averaged.
- With two views the second player stands at the next view of the list, so a row holds both.
- Low was counted twice, in two runs: draw calls, triangles, materials and programs came out the same in all 12 rows. Medium and High once.

## Main view: draw calls, and millions of triangles

**One player**

| View | Low | Medium | High |
|---|---:|---:|---:|
| -36, 42 | 93 · 0.42 | 105 · 0.55 | 188 · 1.02 |
| -66, 90 | 257 · 0.84 | 262 · 0.96 | 463 · 1.82 |
| -90, 36 | 124 · 0.48 | 138 · 0.61 | 271 · 1.11 |
| -24, 84 | 157 · 0.68 | 166 · 0.82 | 271 · 1.37 |
| 102, 48 | 274 · 0.82 | 290 · 0.95 | 482 · 1.53 |
| from above | 130 · 0.57 | 161 · 0.69 | 279 · 1.25 |

**Two views**

| View | Low | Medium | High |
|---|---:|---:|---:|
| -36, 42 | 390 · 1.46 | 413 · 1.72 | 426 · 1.74 |
| -66, 90 | 422 · 1.48 | 457 · 1.75 | 467 · 1.77 |
| -90, 36 | 348 · 1.30 | 371 · 1.59 | 389 · 1.63 |
| -24, 84 | 496 · 1.62 | 523 · 1.91 | 540 · 1.96 |
| 102, 48 | 434 · 1.36 | 456 · 1.61 | 526 · 1.65 |
| from above | 239 · 1.00 | 269 · 1.26 | 278 · 1.28 |

## Shadows: draw calls, and millions of triangles

Low draws none.

| View | Medium, one | Medium, two | High, one | High, two |
|---|---:|---:|---:|---:|
| -36, 42 | 7 · 0.02 | 6 · 0.02 | 53 · 0.12 | 1171 · 2.69 |
| -66, 90 | 6 · 0.00 | 7 · 0.00 | 14 · 0.01 | 1009 · 2.19 |
| -90, 36 | 5 · 0.00 | 5 · 0.00 | 15 · 0.01 | 1124 · 2.57 |
| -24, 84 | 6 · 0.00 | 10 · 0.00 | 20 · 0.02 | 1157 · 2.55 |
| 102, 48 | 9 · 0.01 | 9 · 0.01 | 29 · 0.02 | 1233 · 2.67 |
| from above | 21 · 0.05 | 6 · 0.02 | 12 · 0.01 | 1142 · 2.62 |

**On High a second view brings about 1,000 to 1,230 shadow draw calls and 2.2 to 2.7 million triangles a frame, against 12 to 53 and at most 0.12 million alone.**
The still shadows are kept from frame to frame for one view only. That is SEAT-SHADOW-CACHE, already on the list; until it is built, whatever a new rock costs in triangles is paid there again every frame.

## Materials in view, and programs used

| View | Low, one / two | Medium, one / two | High, one / two |
|---|---:|---:|---:|
| -36, 42 | 55 · 32 / 99 · 40 | 64 · 37 / 110 · 46 | 63 · 64 / 110 · 55 |
| -66, 90 | 88 · 39 / 98 · 39 | 95 · 47 / 108 · 47 | 96 · 78 / 108 · 55 |
| -90, 36 | 57 · 27 / 81 · 35 | 64 · 32 / 88 · 40 | 65 · 59 / 90 · 49 |
| -24, 84 | 68 · 37 / 94 · 40 | 75 · 43 / 103 · 47 | 77 · 67 / 103 · 55 |
| 102, 48 | 89 · 38 / 93 · 39 | 96 · 46 / 102 · 46 | 99 · 72 / 103 · 55 |
| from above | 60 · 27 / 70 · 34 | 68 · 35 / 77 · 38 | 66 · 58 / 75 · 47 |

## On the card, the whole map

| | Low | Medium | High |
|---|---:|---:|---:|
| One player: pictures, MiB | 303, 233 | 323, 291.5 | 350, 414.9 |
| One player: programs built | 160 | 242 | 283 |
| Two views: pictures, MiB | 309, 245 | 329, 303.5 | 340, 501.4 |
| Two views: programs built | 167 | 197 | 269 |

MiB is width x height x 4 bytes, without smaller copies or compression: good for comparing, not the card's real use. The number
of programs built moves a little from load to load (Low, one player: 160 to 169).
