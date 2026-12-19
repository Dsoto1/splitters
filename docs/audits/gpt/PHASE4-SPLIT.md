# Split-screen stress fixture

[Phase 4](PHASE4.md) · [Earlier investigation](ARCH-SPLIT.md) · [Source inspected at 6842bdc8](https://github.com/Dsoto1/splitters/tree/6842bdc8ba80bcee9e5d90aa4a61658d440963ad)

**Roster confirmed · N03 and N04 logic controls passed · Timing open · 19 December 2026.** [Main d6d5677b5](https://github.com/Dsoto1/splitters/commit/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4) has [primary life facing](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/session.ts#L3450-L3456), [additional seat facing](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/seatPlayer.ts#L425-L430) and [all-seat intermission handling](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/session.ts#L3324-L3329). Their presence does not establish the runtime result.

**Excluded setup · 11:49:37–11:57:44 UTC.** Solo A, Jasper TDM, seed 42, 63 requested total, governor off, Medium and Sharp requested, 480 × 270 viewport at DPR 1, Chromium 156.0.8078.79 headless with SwiftShader on a Linux VM limited to two CPUs and 8 GiB. The real worker progressed into intermission before the collector set unlimited play. At the last sample (468 s), 121 scene resources were pending, 15 body candidates were registered and prewarm was incomplete. The eight-minute readiness deadline expired. This is a setup failure. It yields no timing, confirmed roster or N03/N04 verdict.

### Jasper roster and correctness · 19 December 2026

**Full rendering · 12:43:37–13:13:53 UTC.** The original pinned build was retained for the series. The new Low runs kept Sharp at 480 × 270, DPR 1, seed 42, test mode, governor off, unlimited TDM and invulnerable human seats. The host confirmed **one human and 62 bots** in A and **two humans (slots 0 and 62) and 61 bots** in AB. Both remained in play. All material below uses the same 63-combatant settings. Latest checked [main 51e6ad355](https://github.com/Dsoto1/splitters/commit/51e6ad355f953da28697a30749398a1f389efc87) descends from the tested build and includes later bot and ballistics changes. No data from that newer revision were pooled here.

Neither fully rendered case passed the 15-minute readiness check. At the last solo sample (889 s), prewarm reported 32 characters, 69 effects and 135 guns, with 52 scene resources still pending. Split had 132 resources pending and no completed prewarm at 894 s. The worker delivered 25,881 and 26,006 binary messages respectively. This establishes the roster and a renderer limitation. It offers no matched performance result.

**Isolated logic controls · 13:13:57–13:18:04 UTC.** A separate Chromium harness suppressed WebGL draw calls for these controls only. The local production client, simulation worker, messages, input handling, scene callbacks and recorder remained active. The collector counted skipped calls and required completed prewarm, zero pending scene resources, active culling candidates and per-camera recorder counts. These synthetic controls cannot verify pixels, GPU costs or pacing.

| N03 ordinary respawn | Raw dead tick | New life ID | Scene ends across death | Old facing delta | First input yaw error |
|---|---:|---:|---:|---:|---:|
| Solo A | 4470 | 4618 | 19 | 2.356 rad | 0 |
| Split A | 5560 | 5709 | 58 | 2.356 rad | 0 |
| Split B | 5560 | 5709 | 58 | 2.339 rad | 0 |

All three seats delivered the dead state. Each recorded exactly one spawn before and after merging. The first posted command after reconciliation echoed the new life and heading under neutral look. N04 also passed in the same sessions. The solo predictor stopped at tick 5196 and resumed at 5396. Both split predictors stopped at 6380 and resumed at 6582. Queues stayed empty for three intermission scene ends and 17 solo or 19 inputs per split seat. After restart, pending counts reached seven solo and 12 on each split seat.

**N03 induced bursts · 13:25:16–13:28:39 UTC.** The first A and AB captures each completed a scene between the end of the page stall and the first dead message. Both were excluded from the strict burst test. Only those two cases were repeated. The second probe aligned the trigger with a scene boundary and independently timestamped worker death and revival against the page’s 2.2 s hold. It used a 110 ms delayed kill and an 18-tick respawn.

- Solo died 111.6 ms into the hold at tick 3949 and was alive by 414.8 ms at tick 3967.
- Both split seats died 114.4 ms in at tick 5433 and were alive by 416.0 ms at tick 5451.

The corresponding raw death and spawn messages arrived after release with no scene end between them. Each seat had one raw and one delivered spawn, the right life ID and zero heading error. All three accepted cases delivered the dead state. They do not certify a transition where the dead state disappears entirely during merging.

**Full-render timing · 19 December 2026 · 17:57:32 UTC.** Solo A started on the same Low build after rechecking all six N03 and N04 control archives. The readiness allowance rose from 15 minutes to 30 for solo and 50 for split. The observer counts native WebGL submissions per camera and forwards each call. This adds overhead and cannot confirm displayed pixels. Timing is pending.

**Next checks.** Run A, AB, BA and B serially. Require the exact live roster, culling, complete prewarm and recorder fields for each. Restore the seat positions and headings for separate windows. Collect at least 20 complete T01 intervals spanning at least 20 seconds of ordinary pacing before cycling 0/100/250 ms holds 20 times. Require cumulative acknowledgment and a later scene for each seat, then allow at least 200 ms before another request. Keep the same seed and document bot-state differences. No three- or four-seat measurements.

### Original offline controls · 15 December

**Offline controls passed.** The collector and analyzer passed 12 scripted controls and rejected 36 invalid uses or traces. These results test the instruments. The original offline results do not measure browser or device latency.

## What to check first

1. **Respawn facing (N03).** Compare the first living body at worker-message intake with the first input after the predictor adopts that life. Require an actual dead interval, one spawn per slot before and after merging, a new life identifier and a pre-existing yaw at least 0.25 radians away. With neutral look, reject a wrong life echo or a wrapped error above 0.01 radians. Record whether the dead body ever reached the session. [Primary reset](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/session.ts#L3359-L3377) · [Extra seat pairing](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/seatPlayer.ts#L377-L415)
2. **Intermission (N04).** Within one session, observe active play, intermission, then play again. Require every predictor stopped with zero queued inputs through intermission, including at least two scene ends and a neutral input tick. Require live input queueing again after play resumes. Session replacement leaves this specific transition unverified. [Phase handler](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/session.ts#L3237-L3247) · [Queue clearing](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/prediction.ts#L1117-L1129)
3. **Responsiveness under stalls (N01 and N02).** Mark simultaneous movement requests, deliberately hold the page thread for 0, 100 or 250 ms, then inject one alternating forward or backward sample per seat. Track elapsed time from the marker to sampling, send return, first scene end, first reconciliation covering the sequence and next scene end. Report per-seat median, nearest-rank p95 and maximum by hold duration, plus simultaneous seat spread, input and reconciliation intervals, reconciles per scene and peak pending inputs. [Host messages](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/matchHost.ts#L411-L418) · [Worker delivery](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/localTransport.ts#L299-L309) · [Scene rendering](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/view.ts#L7571)

## Dry controls

The inert host runs all three cases with one through four seats. [The game caps local seats at two](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/couchSeats.ts#L7-L15). Three and four are protocol projections only. The analyzer refuses all 12 synthetic traces as live evidence. Another 24 checks reject missing, reordered or corrupted evidence, including a lost spawn, old facing with the correct new life, a running second predictor at intermission and a missing resume.

| Scripted case | Expected and recovered |
|---|---|
| 20 repetitions per hold, bursts of 1, 4 and 8 | Maximum reconciles per scene of 2 solo, 8 for the split primary and 1 per extra seat |
| Fixed 20 ms scene period plus holds | Median gap 20 ms and p95 gap 270 ms. Sampling at hold plus 2 ms for seat one and 2.5 ms for seat two. Both reach the scripted acknowledgement at hold plus 20 ms and scene end at hold plus 25 ms |
| Dead from ticks 6–184, spawn at 186 | Zero yaw error with the scripted correct predictor, even with all dead deliveries removed in solo. Replacing the echoed facing with the old yaw fails |
| Two intermission scenes | Two stopped observations per seat, empty queues and resumed prediction |

These numbers were programmed into a fake clock and message stream. They establish that the analyzer can recover known differences. Real-world performance and the status of the earlier findings remain open.

## Reproduction and handoff

The executable probes stay in local audit scratch. From the workspace root load `work/env`, enter `work/p4/seats` and run `node selftest.mjs` offline. Two runs on Node 24.22.3 produced identical output ending in 12 accepted and 36 refused. The harness installs the same collector against inert dependencies, copies scalar fields at intake and delivery, joins public and private state by tick, seat and slot, validates reconciliation against those pairs, then checks hook removal.

For the future test, run the [Phase 4](PHASE4.md) main preflight before launching. Record the actual build SHA, map, seed, seat order, renderer, recorder evidence and culling state. Use matched warmed local worker scenes with binary snapshots, first solo and then split in both seat orders. Keep controls neutral and players alive on foot during pacing. Exclude external input, distractions and unplanned life changes.

Pass the prepared page and options `sha`, `run`, `count` and `scenario` to `collect` in `attached.mjs`. Use a separate capture for each of `pace`, `life` and `round`. Pacing cycles 0, 100 and 250 ms twenty times, waiting for acknowledgement, a scene end and another 200 ms between requests. For life and round, provide a third argument that drives the transition on the page and returns after fresh inputs and renders. Keep neutral look across respawn and retain both uninterrupted and burst-spanning transitions in separate runs. Confirm the burst actually covered the life edge in the raw trace before claiming regression coverage. The driver seals the cohort and waits one second for late messages.

Save each returned trace as JSON and use `node score.mjs <full-main-sha> <trace.json>` per capture. Preserve rejected traces separately. A missing hook, slot change, hidden frame, unmatched state, stale acknowledgement or incomplete drain requires investigation. The SHA is supplied by the runner and requires independent build provenance. Cumulative acknowledgement can skip commands, so retain sequence overshoot. Scene completion is a shared CPU-side timing proxy. Physical input delay, authoritative movement and pixel presentation need separate evidence.
