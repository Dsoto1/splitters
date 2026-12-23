# VEHICLES-STEP: the buggy's drive no longer hangs on the runner's speed (12-23, split-screen session)

`wip/fix-vehicles-step` 62c1ef317 on `wip/fix-splitpose-time` 27bea8b87; `e2e/run.mjs` only; not checked. Cause: docs/perf/2026-12-22-veh-pred/.
The drive is stepped at 20 frames a second of the page's time: 8 m, 5 s straight at 18 m/s, a second to the right (it turned 0.9 rad). The limit of 1.5 m is unchanged. Every correction counts now; `worstCorrection` leaves out those over 6 m.

| This machine, software drawing | Largest correction | Check |
|---|---|---|
| Before, in real time | 5.96 m | red |
| Stepped, three runs (one of the drive alone, two whole, 58 of 58 each) | 0.01 m each | green |
| Stepped, 30 inputs lost on purpose at full speed | 8.17 m | red |

A real-time drive of 3 s stays beside it: predicted and corrected, its size printed, not judged (0.06 to 0.24 m here; 6.75 m in the draft's run).
Time: 613 and 639 s here with other work beside it, 506 s before (that run was red). GitHub's time isn't known yet; `e2e/timings.json` isn't touched.
