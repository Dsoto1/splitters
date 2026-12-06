# St. Jasper's slower than on 12-03: the regression (2026-12-05)

QUEUE Bugs "St. Jasper's slower than on 12-03" (owner's recording 2026-12-05, M1 Pro, Chrome, High, CTF, 57 players,
build 6c72411): ~26 fps (40 ms a frame) against ~38 fps (26.6 ms) in the recording Performance round 5 started from;
render 14.9 ms (was 10.8), **effects 5.9 ms a frame (spikes 11)**, characters 4.4. Suspects landed since: wrapped splats
(a mesh per splat), the smooth day cycle (static shadows once a second), shields' debris. Fix batch
`wip/fixes-20261205h`.

## How it was measured

This container: 4 shared cores, SwiftShader (no GPU), so a frame here is about a second and frame rates say nothing;
the script's own parts (the game's probe, a CPU profile) and counts do. Every run the same: `tools/perf/match-profile.mjs`,
`PROF_MAP=st_johns PROF_MODE=core.ctf PROF_BOTS=57 PROF_GRAPHICS=high PROF_WARM=40 PROF_SECONDS=30 PROF_STEPS=split,cpu`,
480 x 270, the same build for the bisect runs (only the URL changes). The split step now also reports the splats built
over the measure (`Splats.stats`: how many, their build time, the optional ones skipped).

## Bisect

| Run (same build) | js ms/frame | render ms/frame | effects ms/frame | splats built in 30 s (build ms) |
|---|---|---|---|---|
| main (two runs) | 47.5 / 38.8 | 40.1 / 40.3 | 6.1 / 11.0 | 89 (657) / 71 (447) |
| `?daycycle=0` (no day cycle) | 40.1 | 34.9 | 9.8 | 87 (749) |
| `?perfoff=skyenv` (no sky reflections) | 32.3 | 33.8 | 7.3 | 95 (588) |

The day cycle and the reflections move render within this machine's noise (shadows 6.7-7.6 ms either way); shields'
debris showed nowhere in the profile (0.1 ms/s: a shield breaks a few times a match). **The splats are the one that
shows**: in the CPU profile (an unminified build), `Splats.land` is 11.9 ms of every second here, its triangle gathering
9.4 of them, for about 3 splats a second; one splat costs 6-7 ms here (a desktop several times less).

Why the owner's machine pays far more: optional splats (a hit's splash on the wall behind, a spray's specks where they
land) were capped at **three a frame**. Here, at a frame a second, that is three a second. At the owner's 26 fps it is
up to 78 a second, and a 57-player fight asks for more than that: 29-47 asks a second measured here (built + skipped).
At ~1.5-2 ms a splat on an M1 that is 45-90 ms of every second, 2-4 ms a frame, more in a burst: the effects time of
the recording. Before wrapped splats a splat was an instanced disc and cost next to nothing.

## Fix: a budget that doesn't grow with the frame rate

`game/splatPlace.ts` `SplatBudget`, used by `Splats.land` (`game/splatDecals.ts`): optional splats come from a bucket of
**8 a second** (at most 3 at once), none once this frame's splat building took **1.5 ms**, and none farther than
**30 m** from the camera (a speck there is a pixel or two). A kill's pool always lands (it counts toward the frame's
time). Tests: `packages/client/test/splats.test.ts` (as many a second at 26 fps as at 120; the frame's time; the reach;
pools).

## After (same setup)

| | js ms/frame | effects ms/frame | splats built in 30 s (build ms) |
|---|---|---|---|
| before (main, two runs) | 47.5 / 38.8 | 6.1 / 11.0 | 89 (657) / 71 (447) |
| after | 24.6 | 3.2 | 25 (196) |

At the owner's frame rate the change is larger than here: 8 optional splats a second at most instead of up to 78
(4-10x fewer builds in a big fight), about 12-16 ms of every second at ~1.5-2 ms a splat, half a millisecond a frame at
26 fps. Fewer splats also means fewer splat meshes churning through the cull and mesh evaluation (render's +1.5 ms in
the recording: mesh evaluation 3.3 → 4.2, cull 3.3 → 3.9).

Still open: a recording from the owner's Mac on this build decides the fps. The other render growth (mesh evaluation,
cull; ~4,400 meshes) and the characters' body builds (bounds refresh in `instantiateModelsToScene`, Performance round
5's "Next") are not splats and are left for the next round.
