# Split-screen visual effects under load

[Audit status](STATUS.md) · [Pacing and effects together](FRAME-GOVERNOR.md) · [Inspected main 3a2b25e9](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1) · [Split-screen design](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/docs/SPLIT_SCREEN.md#L277-L285)

**Player 2’s nearby effects can be delayed, dropped or simplified because two separate decisions use only Player 1’s camera.** Swapping camera positions moved the advantage to the other side of the scene. Reversing arrival order left it with Player 1. These are shared world effects. A delayed callback affects everyone who could see it. The design says distance rules should use the nearest view.

## FX01 · The first camera determines which effects can wait

**P1 priority · High confidence in scheduling · Medium implementation effort.** A burst can separate the immediate reaction from its visual cue. The [session](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L5195-L5209) drains once with the current camera. [Seat processing ends on Player 1](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L5550-L5557). The [queue](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/eventFx.ts#L139-L184) runs every nearby job first, then at least one remaining job even when over budget.

**Reproduction.** Place stationary cameras at x = 0 and 80 m. Alternate six [crash events](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L3661-L3687) per side at x = 2 and 78 m, y = 0 and z = 0 through 0.5 m in 0.1 m steps. Repeat with [arcs](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L3631-L3642) starting at x = 40 m and ending at those points. Queue at time zero. Advance a mock clock only when a visual callback runs. Drain at 16 ms and again at 32, 400 or 401 ms in separate runs. Cross both camera assignments and both starting sides. Five cost and governor combinations gave 120 cases.

| Scripted cost per callback | Governor level | Budget | First drain near Player 1 | First drain near Player 2 |
|---|---|---|---|---|
| 0.125 ms | 0 or 1 | 4 or 2 ms | 6 of 6 | 6 of 6 |
| 0.5 ms | 0 | 4 ms | 6 of 6 | 2 of 6 |
| 0.5 ms | 0.25 | 3.5 ms | 6 of 6 | 1 of 6 |
| 0.5 ms | 1 | 2 ms | 6 of 6 | 1 of 6 |

At level 1 with 0.5 ms callbacks, the remaining five ran by 48 ms with regular drains. At exactly 400 ms none expired during that drain. Four of the five ran and the last expired at 416 ms. Waiting until 401 ms for the second drain expired all five. A separate control put an older distant job ahead of the burst and a vehicle explosion on each side at the end. All six nearby Player 2 sparks then expired at 401 ms while a lasting vehicle explosion ran late. [Both seats received all six shake requests immediately](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/seatPlayer.ts#L572-L615) in the crash matrix. [Sound dispatch and visual scheduling are distinct](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L3454-L3459).

**Sustained stress.** Send 32 identical 12-crash batches 16 ms apart, drain 8 ms after each batch at level 1, then every 16 ms until empty. Of 192 requests near each player, Player 1 had 192 on time. Player 2 had 1 on time, 127 late and 64 dropped. All four orderings agreed. This deliberately overloaded input establishes a failure mode. Its frequency in play is unknown.

## FX02 · Effect quality and update cadence have a second camera dependency

**P2 priority · High confidence in the decisions · Medium implementation effort.** [The scene resets its active camera](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L7634-L7638) to Player 1. Even with no queue, the following checks read that camera alone.

For independent Medium trials, face the cameras outward along opposite x directions and place an effect 2 m ahead of each in turn. Reverse seats and repeat. Assume successful pack loading and empty pools. The table shows governor level 1.

| Policy probe | Near Player 1 | Near Player 2 |
|---|---:|---:|
| [Ordinary / minor admission ceilings](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/godotVfx.ts#L2703-L2718), separate runs from empty | 12 / 7 | 7 / 3 |
| [Updates](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/godotVfx.ts#L2946-L2983) in twelve 16 ms frames, stationary unit scale | 12 | 4 |
| [Particle count](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/godotVfx.ts#L2812-L2818) for a 20-particle blast emitter | 20 | 10 |
| [Impact sparks](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/impactVisuals.ts#L406-L422) requested at 10, regular / Reduce flashing | 10 / 3 | 4 / 1 |

Skipped updates carried elapsed time forward. At level zero both sides matched. At level 0.25 the two update counts were already 12 and 6. Other layers of a composite effect can still draw. No pixel, visibility or accessibility conclusion follows from these counts.

## Four-camera stress control

This is a hypothetical extension of the isolated queue test. It does not verify four-player gameplay. Use x = 0, 80, 160 and 240 m, six crash requests 2 m to the right of each camera, 0.5 ms per callback, level 1, a first drain at 16 ms and the next at 401 ms. Try all 24 seat assignments, increasing and decreasing camera position in each round of four requests and two proximity policies. All 96 combinations repeated identically.

With the current rule the primary position got all six. The other three positions shared a single immediate callback, given to the first one encountered. Seventeen expired at the delayed drain. An isolated any-camera test ran all 24 immediately, increasing peak scripted work from 3.5 to 12 ms. Counting every nearby effect as mandatory scales badly with simultaneous bursts.

## Engineering handoff

1. Reuse the [seat positions](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L1727-L1749). Protect a job once if any point is strictly within 15 m of any seat. Keep one queue, distant FIFO progress and expiry. In the two-seat fixture, checking both cameras in the proximity test delivered all 384 stress callbacks on time. Peak scripted work rose from 3.5 to 6 ms per drain. Check actual costs before widening protection.
2. Pass nearest distance and visibility in any seat to the downstream policies. Preserve overall caps and Reduce flashing. Measure the cost of extra frustum checks and avoid rebuilding a frustum per effect. Require equal decisions after swapping seats, a single callback for overlapping views and unchanged solo and distant controls. Run the repository’s split-screen flicker checks before landing a visual change.
3. Repeat on an integrated build with per-seat counts and measured frame costs. Set `?fxbudget=auto&govern=1` for forced pressure. [Automation defaults to unlimited queue time](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L594-L598). Setting the governor alone ran all 12. With the ordinary split defaults, 33 warm-up frames of 16 ms let the governor reach 0.25 and reproduced 6 versus 1.

**Limits.** Two identical runs on Node 24.22.3 with TypeScript 5.9.3 exercised the real TypeScript queue and governor, extracted event and camera methods, Babylon frustum math and isolated effect policies. Draw calls, asset creation, clock and feedback sinks were simulated. Hidden visual events were skipped before queueing and disabling the queue ran callbacks immediately. No browser, match, GPU or hardware timing was involved.
