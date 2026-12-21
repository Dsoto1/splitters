# LAGCOMP-ROUND: matched shot traces on a shared screen (2026-12-21)

Report-only (GPT MASTER, "LAGCOMP-ROUND": shared hit rules unchanged; this gates nothing and never runs in CI). Script:
`trace.mjs` (how to run it is at its top). Build: `wip/diag-lagcomp` = the split batch 5eba709df (SP01, WX-SHELTER,
SS-SEAT2-SHADOW, SS-BEDS on main 7fc1e5053). Iron Compound, deathmatch, the match on the page, the page's clock
frozen and stepped. One player runs along +x at a run (about 5.2 m/s), first person; the other shoots from 9 m to the
side. Six rounds a condition, alternating the aim: **last drawn** (at the target as the shooter's view last displayed it,
what a player sees) and **led a frame** (the compensated splitpose check). Every row: `trace-2026-12-21.json`.

Columns, along the run, in metres:
- **Frame lag:** the target's drawn movement between the displayed frame and the frame the input was read on.
- **Extrapolation:** drawn at that frame vs the match's history at the frame's fractional render tick.
- **Rounding:** history at the fractional render tick vs at the whole tick the input carried.
- **Aim off judged:** where the round was aimed vs where the match judged the target (negative: behind it).

Late snapshot: one snapshot in 15 held back 120 ms, with those behind it. Phase: the frozen clock stepped 0 or 11 ms
before the run, so frames fall at different points between ticks.

| Shooter | fps | Late snapshot | Phase | Aim | Heads | Frame lag | Extrapolation | Rounding | Aim off judged |
|---|---|---|---|---|---|---|---|---|---|
| P2 → P1 | 30 | none | 0 ms | last drawn | 3/3 | 0.174 | 0.0 | 0.0 | -0.174 |
| P2 → P1 | 30 | none | 0 ms | led a frame | 3/3 | 0.174 | 0.0 | 0.0 | 0.0 |
| P2 → P1 | 30 | none | 11 ms | last drawn | 3/3 | 0.174 | 0.079 | 0.016 | -0.079 |
| P2 → P1 | 30 | none | 11 ms | led a frame | 3/3 | 0.174 | 0.079 | 0.016 | 0.086 |
| P2 → P1 | 30 | 120 ms | 0 ms | last drawn | 3/3 | 0.178 | 0.069 | 0.036 | -0.073 |
| P2 → P1 | 30 | 120 ms | 0 ms | led a frame | 3/3 | 0.174 | 0.076 | 0.045 | 0.114 |
| P2 → P1 | 30 | 120 ms | 11 ms | last drawn | 0/3 | 0.177 | -0.01 | 0.02 | -0.167 |
| P2 → P1 | 30 | 120 ms | 11 ms | led a frame | 3/3 | 0.164 | 0.065 | 0.0 | 0.056 |
| P2 → P1 | 60 | none | 0 ms | last drawn | 3/3 | 0.087 | 0.0 | 0.0 | -0.087 |
| P2 → P1 | 60 | none | 0 ms | led a frame | 3/3 | 0.082 | 0.005 | 0.0 | 0.005 |
| P2 → P1 | 60 | none | 11 ms | last drawn | 3/3 | 0.087 | 0.0 | 0.025 | -0.062 |
| P2 → P1 | 60 | none | 11 ms | led a frame | 3/3 | 0.083 | 0.0 | 0.025 | 0.024 |
| P2 → P1 | 60 | 120 ms | 0 ms | last drawn | 3/3 | 0.091 | 0.0 | 0.019 | -0.072 |
| P2 → P1 | 60 | 120 ms | 0 ms | led a frame | 3/3 | 0.082 | 0.002 | 0.03 | 0.032 |
| P2 → P1 | 60 | 120 ms | 11 ms | last drawn | 3/3 | 0.09 | 0.0 | -0.006 | -0.096 |
| P2 → P1 | 60 | 120 ms | 11 ms | led a frame | 3/3 | 0.082 | 0.005 | 0.009 | 0.013 |
| P1 → P2 | 30 | none | 0 ms | last drawn | 3/3 | 0.174 | 0.0 | 0.0 | -0.174 |
| P1 → P2 | 30 | none | 0 ms | led a frame | 3/3 | 0.174 | 0.0 | 0.0 | 0.0 |
| P1 → P2 | 30 | none | 11 ms | last drawn | 2/3 | 0.174 | -0.058 | -0.059 | -0.291 |
| P1 → P2 | 30 | none | 11 ms | led a frame | 3/3 | 0.174 | -0.058 | -0.059 | -0.13 |
| P1 → P2 | 30 | 120 ms | 0 ms | last drawn | 3/3 | 0.178 | 0.069 | 0.036 | -0.073 |
| P1 → P2 | 30 | 120 ms | 0 ms | led a frame | 3/3 | 0.174 | 0.076 | 0.045 | 0.114 |
| P1 → P2 | 30 | 120 ms | 11 ms | last drawn | 0/3 | 0.177 | -0.01 | 0.02 | -0.167 |
| P1 → P2 | 30 | 120 ms | 11 ms | led a frame | 3/3 | 0.164 | 0.065 | 0.0 | 0.056 |
| P1 → P2 | 60 | none | 0 ms | last drawn | 3/3 | 0.087 | 0.0 | 0.0 | -0.087 |
| P1 → P2 | 60 | none | 0 ms | led a frame | 3/3 | 0.082 | 0.005 | 0.0 | 0.005 |
| P1 → P2 | 60 | none | 11 ms | last drawn | 3/3 | 0.087 | 0.0 | -0.03 | -0.117 |
| P1 → P2 | 60 | none | 11 ms | led a frame | 3/3 | 0.082 | 0.002 | -0.03 | -0.028 |
| P1 → P2 | 60 | 120 ms | 0 ms | last drawn | 3/3 | 0.09 | 0.0 | -0.022 | -0.112 |
| P1 → P2 | 60 | 120 ms | 0 ms | led a frame | 3/3 | 0.082 | 0.005 | -0.001 | 0.006 |
| P1 → P2 | 60 | 120 ms | 11 ms | last drawn | 3/3 | 0.09 | 0.0 | -0.006 | -0.096 |
| P1 → P2 | 60 | 120 ms | 11 ms | led a frame | 3/3 | 0.082 | 0.005 | 0.009 | 0.013 |

## What it shows

- **Frame lag is most of the gap, and it's one frame of the target's movement:** 0.174 m at 30 fps, 0.087 m at 60, in
  every condition and both seat orders. The input is stamped with the view tick of the frame it's read on, one frame
  after the frame the player aimed at.
- **Heads:** aimed at the last drawn frame, 17 of 24 heads at 30 fps and 24 of 24 at 60. Led a frame, 24 of 24 at both.
  **The run-direction gap alone does not explain the 30 fps misses.** Both orders with a late snapshot at the 11 ms
  phase missed 0 of 3 with the aim 0.167 m behind, while on-time snapshots at the 0 ms phase hit 3 of 3 with it 0.174 m
  behind. Misses: P2 → P1 and P1 → P2 with a late snapshot at 11 ms (0/3 each), and P1 → P2 on time at 11 ms (2/3). The
  trace records only the run direction (x). Next: record the vertical and sideways parts, and the shooter's own camera,
  at the read frame. A late snapshot also moves the shooter's own view (both players are on this page's one interpolator).
- **Extrapolation and rounding are smaller here:** at most 0.158 m and 0.069 m for any shot, means within ±0.08 m. Both
  change sign with phase and order. With the match on the same page, snapshots are rarely late enough for the view to
  extrapolate far: the "extrapolated frames" count stays low even with the late snapshot.
- **Seat order:** the same frame lag either way. With a late snapshot the two orders gave identical numbers. On time at the 11 ms phase they differed: P1 → P2 −0.291 m against P2 → P1 −0.079 m.

## Not covered yet (GPT's list)

- **A remote client (two machines):** network jitter, where late snapshots and so extrapolation are far more common
  (the unit case on `proto/lagcomp-round` gives 0.24 m with a 120 ms late snapshot). The next step: the same trace
  through the hub's online flow with two pages.
- The headless numbers are on software rendering. Frame timing on real hardware varies more than a stepped clock.
