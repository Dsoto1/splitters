# WS01 fix: water at High in split screen (2026-12-20)

Saltmarsh Harbour at High, bots on, seats placed with `PERF_AT` (tools/perf/client-perf.mjs), `PERF_SHOTS=1`. Before: main 0336accaa; after: `wip/fix-split-water-depth`.

- `K-2views-small.jpg`: two views, seat 1 facing the basin, then turned away. Before, seat 2's basin reads white when seat 1 turns away (seat 1's depth); after, it reads as at Medium.
- `L-4views-small.jpg`: four views, facing and turned away. Before, seats 2–4 white even when facing; after, all four read right.
- `M-1view-small.jpg`: one view at High, before and after: the same (mirror and scene depth still on; animated waves and moving bots rule out a pixel diff, the shader's sums are the same with `oneEye` 1, and `test/splitWater.test.ts` pins that one view keeps both).
- `N-fog-small.jpg`: Ironhold Prison at night, mist 0.6, two views: High's height fog is folded into the scene's fog in split, the same before and after; no seat-1 depth error.

Counters (`PERF_MIRROR=1`): after, two and four views draw 0 mirror passes and 0 scene-depth passes a frame (before: 1 and 1, from seat 1's camera); one view draws 1 and 1, as before.

The e2e flow `splitwater` (2 views at High on Saltmarsh Harbour, ~90 s): the mirror and the water's depth are off, and Player 2's basin stays water with Player 1 turned away (share of pale grey-white in the basin: main 0.19 facing, 0.76 away; the fix 0.002 and 0.001).
