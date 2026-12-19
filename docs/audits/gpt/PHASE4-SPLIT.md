# Split-screen stress fixture

[Phase 4](PHASE4.md) · [Earlier investigation](ARCH-SPLIT.md) · [Source inspected at 6842bdc8](https://github.com/Dsoto1/splitters/tree/6842bdc8ba80bcee9e5d90aa4a61658d440963ad)

**Correctness checks pending · 19 December 2026.** [Main d6d5677b5](https://github.com/Dsoto1/splitters/commit/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4) has [primary life facing](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/session.ts#L3450-L3456), [additional seat facing](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/seatPlayer.ts#L425-L430) and [all-seat intermission handling](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/session.ts#L3324-L3329). Their presence does not establish the runtime result.

**Excluded setup · 11:49:37–11:57:44 UTC.** Solo A, Jasper TDM, seed 42, 63 requested total, governor off, Medium and Sharp requested, 480 × 270 viewport at DPR 1, Chromium 156.0.8078.79 headless with SwiftShader on a Linux VM limited to two CPUs and 8 GiB. The real worker progressed into intermission before the collector set unlimited play. At the last sample (468 s), 121 scene resources were pending, 15 body candidates were registered and prewarm was incomplete. The eight-minute readiness deadline expired. This is a setup failure. It yields no timing, confirmed roster or N03/N04 verdict.

**Next check.** Apply the same unlimited settings at the first available host state. For the fully drawn Low series, confirm the human and bot counts on the host before accepting any sample. Run all controls on both solo and split, then collect ordinary pacing separately from induced stalls. Exclude this Medium attempt from all pairs.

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
