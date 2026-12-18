# A bot driver's route refresh: the vehicle fit check is a real hitch (2026-12-18)

Asked by lane B's lead from GPT's review (MASTER.md, Lane coordination, "Group 1 · wip/bot-inverter"): a bot at a
vehicle's wheel refreshes its route (`brain.ts`, the driver branch of the mounted think: on a new goal, or every 2 s)
with `nav.findPath` and then `vehicleRouteFits(physics, m, path, FIT_AHEAD)`, both in the same tick. Measured on main
31240c415 (the same code as on `wip/bot-inverter`, l.5633 there).

## How

Temporary timers around the two calls (not committed), and a headless harness like `pnpm bench`: the map, 16 bots
(normal), 5 s warm-up, then 120 s at 60 Hz, each `match.step()` timed. The same block also re-ran the check as a
`FitCheck` (vehicles.ts) to count its physics calls. A 4-core cloud box, quiet (load ≈ 1). The other maps with
vehicles were tried; Cedar Lane (one mount) had no driver in 60 s.

## What

| Map, mode, bots | Refreshes | findPath ms (avg / max) | Fit check ms (avg / p95 / max) | Worst tick ms (and the check in it) | Tick avg / p99 ms |
|---|---|---|---|---|---|
| Iron Maw, CTF, 16 | 22 (0.18/s) | 0.18 / 0.39 | 8.1 / 15.8 / 16.3 | **20.5** (16.6) | 2.18 / 4.38 |
| Iron Maw, TDM, 16 | 4 (0.03/s) | 0.13 / 0.16 | 5.6 / 7.8 / 7.8 | 11.0 (6.9) | 1.65 / 3.49 |
| Capitol Mall, TDM, 16 | 83 (0.69/s) | 0.15 / 0.68 | 2.2 / 7.2–7.6 / 9.1–12.6 | 15.8–16.3 (9.2–12.9) | 2.2–2.3 / 5.3 |
| Capitol Mall, TDM, 32 | 80 (0.67/s) | 0.13 / 0.46 | 1.7 / 6.4 / 9.7 | 14.3 (10.0) | 3.30 / 6.24 |
| Capitol Mall, CTF, 16 | 19 (0.16/s) | 0.12 / 0.37 | 0.02 / 0.14 / 0.14 | 10.3 (none) | 1.88 / 3.66 |
| Iron Tide, TDM, 16 | 21 (0.17/s) | 0.10 / 0.23 | 0.9 / 4.9 / 5.1 | 9.5 (none; 6.96 with 5.2) | 1.64 / 3.56 |

- **It is the fit check, not the search.** findPath is under 1 ms every time. The check is 1,000–4,800 physics calls
  (rays and box sweeps; avg 3,276 on Iron Maw CTF, 1,009 on Capitol Mall TDM), about 2 µs each here.
- **It makes the worst ticks.** On Iron Maw CTF and Capitol Mall TDM, 5–7 of the 8 worst ticks are ticks with a refresh.
  A tick with one averages 9–11 ms on Iron Maw CTF against 2 ms without. On Iron Maw CTF one tick went to 20.5 ms, past
  the 16.7 ms a 60 Hz tick has, on a desktop-class core. A slower machine hosting (a laptop, a phone, the browser's
  worker) scales those milliseconds up.
- **It is rare and small on average:** at most about 1.2 % of all tick time, one refresh in a tick at most, 0.03–0.7 a
  second. A hitch, not a load problem.
- **A cache by route doesn't help.** The route starts at the vehicle, so it is almost never the same twice: the same
  vehicle with the same route came up 1 time in 22 (Iron Maw CTF) and 22 in 83 (Capitol Mall TDM), and those repeats
  were the cheap ones (0.04 of 187 ms). The answer never changed on a repeat. Only 33–39 % of the checked length lies on
  a segment the vehicle's last check also had, so even a cache of exact samples would cut about a third.

## What would fix it

The game already has the fix for the other fit check. Since the bot review's fix 8 (2026-12-11), `considerMount`'s check
runs as a `FitCheck` against the tick's shared allowance (`FIT_BUDGET` = 400 physics calls, `NavWorld.beginTick`), and
goes on next tick when that runs out. The driver's refresh is the one place still calling `vehicleRouteFits` all at once.
Running it the same way would take at most 13 ticks (about 0.2 s) at 400 calls a tick. Meanwhile the driver keeps the
route it has, which the code already does when a new route doesn't fit.

**That is not byte-identical:** the driver takes a new route a few ticks later than now, so sims after the first refresh
differ. The lead's condition was "bot behaviour must not change (sims byte-identical)", so this is a decision for the
lead. Options:

1. Spread it (FitCheck against FIT_BUDGET), and accept the timing change. Show with `pnpm bot-report` that the driving
   measures (stuck, wedged, bailing) don't get worse. A failing test first: one refresh with a long route stays under
   the allowance in a tick (as `botHeavyBudget.test.ts` does for considerMount).
2. Keep sims identical: a cache of exact fit samples (static geometry only, cleared when the world changes: doors,
   breakables). It cuts about a third and still leaves 10+ ms ticks. Not recommended.
3. Leave it: about 1 % of tick time, with rare 10–20 ms ticks on vehicle maps.

Recommended: 1, on a branch off main after `wip/bot-inverter` lands (same file).
