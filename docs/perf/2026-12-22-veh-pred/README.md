# VEH-PRED: `vehicles` fails on the driver's predicted buggy (measurement only)

Main 20dff45d2, `vehicles` alone, 1x throttle, CI=1, software rendering, about 300 ms a frame (3 a second). The match
runs on the page in this flow. No fix was made and the 1.5 m bound is unchanged. `logger.diff` is the passive logger
(not in the flow); the JSON files are its rows (positions in metres, `ms` from before boarding).

| Run | Result | Corrections over 1.5 m | Largest | Over 6 m (snapped, not counted in `worst`) | `worst` in the check |
|---|---|---|---|---|---|
| 1 | FAIL | 13 | 6.52 m | 2 | 5.85 |
| 2 | FAIL | 13 | 6.65 m | 3 | 5.78 |
| 3 | FAIL | 11 | 6.65 m | 3 | 6 |

Only this check failed in each run (55 others passed). Run 4 is the same flow with the match's input counts logged
too; it failed the same way (largest 6.65 m).

**When.** From the first metres of the drive, straight ahead with the throttle held, at every snapshot the driver gets
(about every 0.6 s). The correction grows with speed: 3.6 m at 2 m/s, 6.65 m at 15 m/s. It is always backwards.

**What happens to the inputs (run 4, every interval after the first).** Vehicle: prediction and match both mount 72.
Between two snapshots the match got 30 new inputs, took 8 (4 ticks, 2 inputs a tick at most) and dropped 22 (its queue
holds 32: `MAX_QUEUED_INPUTS`, match.ts). `ack` moves on by 30, so the page removes the dropped ones as if they had been
driven; its prediction had driven them, the match never does. The buggy is pulled back by those ticks. Above 10 m/s,
22 ticks at the match's speed is 4.0-6.1 m against the 5.7-6.7 m measured; the page's prediction is further ahead,
so faster, while accelerating.

**What it means, as far as measured.** The match on the page fell far behind real time (about 6 ticks a second here).
The sum says inputs are dropped steadily once a match runs below about 30 ticks a second, half speed.

**Not measured.** A normal game, where the match has its own worker and doesn't wait for the drawing; a slow host with
guests; the frame rate at which it starts; the CI failure, which has no such log.
