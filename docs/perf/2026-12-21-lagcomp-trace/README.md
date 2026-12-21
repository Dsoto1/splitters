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

## The other axes, the shooter's side, a jumping target (2026-12-21, second run)

`trace.mjs` now records every part of the gap in 3D (`frameLag3`, `extrap3`, `rounding3`, `total3`, as [x, y, z]), the
camera the aim was set from against the eye the match fires from (`eyeOff`), the look the match used against the one
set (`lookOff`), the gun's kick, and `missBy`: how far the match's own aim line (before spread) passes from the judged
target's aim point (its position at the shot's view tick, 1.65 m up). `RUN=hop` makes the target jump every 0.6 s as it
runs. Matrix: both seat orders × 30, 60 fps × on time, 120 ms late × run, hop; phase 0; 6 shots each, 96 shots
(`trace-2026-12-21-3d.json`).

- **The shooter's side adds nothing:** `eyeOff` 0, `lookOff` 0 and the kick 0 on every shot (first person; the kick
  is back to rest by the next shot, 0.25 s on). The aim leaves from exactly where the camera stood.
- **Running straight, the gap is only along the run:** y and z are 0 on every shot. **`missBy` sorts the hits:** every
  shot whose aim line passed within 0.11 m of the aim point struck the head (43 of 48 straight-run shots struck it).
  Between 0.11 and 0.17 m it depends on where the line meets the head's shape (5 heads, 5 not). This answers the open
  question above as far as it goes: `missBy` is the distance in 3D, the x gap only its run-direction part, and the angle
  between the line of fire and the run changes as the target crosses in front of the shooter.
- **Jumping adds a vertical gap** of up to 0.18 m between the drawn and the judged target (a frame of a jump's rise or
  fall), and 38 of 48 heads. Three shots missed the head with `missBy` under 0.05 m (0.022–0.038), all `led` aims at
  a jumping target with a y gap of 0.14–0.18 m. There the trace's aim
  point (1.65 m up) isn't where the head was: the head in a jump sits lower than standing. Shown, not explained: the trace
  doesn't record the judged pose's stance and height (the history's `h` and `stance`), which would tell.
- **The frame of aim lag is the same with a jump:** 0.174 m at 30 fps and 0.087 m at 60 along the run.

## The remote client (two machines, 2026-12-21)

`trace-remote.mjs`: a host page holds the match, as a player's machine does, and a friend joins it through a local hub
in its own browser context. The friend shoots the host's player. In real time the two software-drawn pages managed
about a frame a second, and a shot was judged 500 ticks late, nothing like a player. So both pages are frozen on the
e2e frame clock and stepped in turn, a frame each, with a 40 ms real pause after each step for the link. The link
itself is then about instant, and the wire is laid on the friend's snapshots in page time: `LINK` ms on every snapshot,
plus `DELAY` on one in 15.

First result, 30 fps, no wire: **the same one frame of aim lag as on the shared screen**, 0.17–0.18 m along the run. The
friend's shot was judged 2 ticks after its view's render tick at the shot and fired 5 ticks after that. Aimed at the
last drawn frame, the line passed 0.16–0.18 m from the aim point and missed 3 of 3. Led a frame, it passed within
0.01 m and struck 3 of 3 heads.

The matrix (`trace-remote-2026-12-21.json`, 48 shots, every one judged): 30 and 60 fps × a wire of 0 or 50 ms × on time
or one snapshot in 15 held 120 ms more; 6 shots each, the aim alternating.

| fps | wire | late | aim | heads | along the run | missBy | behind |
|---|---|---|---|---|---|---|---|
| 30 | 0 | – | last drawn | 0/3 | −0.174 | 0.166 | 5 |
| 30 | 0 | – | led a frame | 3/3 | −0.173 | 0.007 | 5 |
| 30 | 0 | 120 | last drawn | 0/3 | −0.174 | 0.166 | 5 |
| 30 | 0 | 120 | led a frame | 3/3 | −0.173 | 0.007 | 5 |
| 30 | 50 | – | last drawn | 0/3 | −0.174 | 0.166 | 5 |
| 30 | 50 | – | led a frame | 3/3 | −0.173 | 0.007 | 5 |
| 30 | 50 | 120 | last drawn | 3/3 | −0.175 | 0.167 | 6 |
| 30 | 50 | 120 | led a frame | 3/3 | −0.174 | 0.007 | 6 |
| 60 | 0 | – | last drawn | 3/3 | −0.085 | 0.081 | 6 |
| 60 | 0 | – | led a frame | 3/3 | −0.084 | 0.001 | 6 |
| 60 | 0 | 120 | last drawn | 3/3 | −0.085 | 0.081 | 6 |
| 60 | 0 | 120 | led a frame | 3/3 | −0.084 | 0.001 | 6 |
| 60 | 50 | – | last drawn | 3/3 | −0.085 | 0.081 | 6 |
| 60 | 50 | – | led a frame | 3/3 | −0.084 | 0.001 | 6 |
| 60 | 50 | 120 | last drawn | 3/3 | −0.104 | 0.099 | 6.3 |
| 60 | 50 | 120 | led a frame | 3/3 | −0.088 | 0.024 | 6.3 |

(Along the run and missBy in metres, means of 3; behind: ticks from the shot's view tick to the tick it was fired on.)

- **A remote client has the same one frame of aim lag, and only that:** 0.174 m at 30 fps and 0.085 m at 60, with
  the wire or without it. The 50 ms wire doesn't move the judged target: the shot carries its view tick and is judged
  there, and the view keeps its 6-tick delay ahead of the wire.
- **Late snapshots barely show here:** one in 15 held 120 ms changed a result only at 60 fps with the wire (0.104 m
  against 0.085). The view's 6-tick delay (100 ms) covers most of a 120 ms hold, so it rarely extrapolates.
- **At 30 fps the drawn aim sits on the head's edge:** misses at `missBy` 0.156-0.177 m, hits at 0.156-0.173 m
  (the 50 ms wire with a late snapshot hit 3/3 at 0.167). Led a frame, every shot passed within 0.03 m and struck the head.
- So on two machines, as on one screen, the gap a player can feel is the frame between seeing and the input being
  read, not the wire, interpolation or rounding. That is LAGCOMP-ROUND's question for GPT: stamp the input with the
  view tick of the frame the player saw (the frame before it's read), or leave it.


## Not covered yet (GPT's list)

- **A real network:** the two-machine trace steps its pages, so jitter is only what DELAY lays on; a dedicated server
  (`pnpm --filter @tiletrigger/server start`) isn't traced (its match isn't on a page the script can read).
- **The judged pose in a jump:** the history's height and stance at the view tick, for the low-`missBy` misses above.
- The headless numbers are on software rendering. Frame timing on real hardware varies more than a stepped clock.
