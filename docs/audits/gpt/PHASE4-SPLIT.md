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

### Full-render solo A · 19 December 2026

**One human and 62 bots · [main d6d5677b5](https://github.com/Dsoto1/splitters/commit/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4).** Same Jasper worker, seed 42, Low, Sharp, 480 × 270 and SwiftShader as above. The host and recorder agreed on the roster. All six N03/N04 archives passed before launch. Prewarm finished with 32 characters, 135 guns, 69 effects and 180 shaders. The two windows used the same session, with position and heading reset separately. Horizontal eye drift stayed below 0.001 m in ordinary play and 0.085 m with injected input. Yaw held at zero. No hidden page, missing resource or observed connection change.

| Window, UTC | T01 intervals | Median / p95 / max ms | Median draws / meshes | Body box tests / outside / meshes skipped |
|---|---:|---:|---:|---:|
| Ordinary 19:49:33–19:51:05 | 21 | 4006.4 / 4698.0 / 4984.7 | 291 / 304 | 395 / 0 / 0 |
| Separate holds 19:52:08–20:00:47 | 121 | 4137.7 / 5404.0 / 6804.3 | 299 / 316 | 2654 / 5 / 10 |

Every interval matched its own prior scene, including camera counts, and exceeded 50 ms. The ordinary window lasted 91.519 s. Time from frame end to the next start accounted for 90.2% of the summed ordinary intervals. That gap includes other work and waiting. It cannot identify the bottleneck. No ordinary intervals remain after the 50 ms exclusion. These results cannot estimate Mac frame rate or physical latency.

**Synthetic input · 20 repetitions per hold.** All 60 requests had a sample, post, cumulative acknowledgment and later scene. Each acknowledgment advanced 14 sequences beyond the requested input. This does not prove each command was applied. At least 200 ms separated completion from the next marker. Times below are nearest-rank median / p95 / maximum in ms from the software request. The renderer’s multi-second variation obscures differences between holds.

| Site · hold ms | Sample | Posted | First scene | Acknowledged | Later scene |
|---|---:|---:|---:|---:|---:|
| A · 0 | 3623.9 / 4261.6 / 4313.2 | 3625.1 / 4267.2 / 4314.6 | 3788.1 / 4497.3 / 4603.2 | 3969.7 / 4977.8 / 5037.6 | 7947.2 / 10765.9 / 10889.7 |
| A · 100 | 3835.9 / 4555.4 / 5646.6 | 3836.7 / 4556.7 / 5647.9 | 4100.4 / 4697.6 / 5894.4 | 4304 / 5328.3 / 6535 | 8183.8 / 9404.3 / 10489.1 |
| A · 250 | 3723.5 / 5481.5 / 5898.5 | 3726 / 5484.4 / 5899.7 | 3905.1 / 5589 / 6055.1 | 4139.7 / 6151.8 / 6486.5 | 7957.4 / 9932.6 / 10236.9 |

**Controls and exclusions.** Three earlier attempts were excluded for 3.85 m movement before entry, a probe conflict with the [WebGL state cache](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/glStateCache.ts#L198-L202), and missing evidence to validate zero exclusions. The observer installs before the cache binds the native methods and forwards every call. A synthetic two-camera control reproduced the old rejection, counted 2 and 3 draws, and detected a changed method. The full captures counted 7,217 and 37,600 native calls including drain. Instrumentation adds work and cannot verify pixels.

[All-view filtering](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/view.ts#L4815-L4829) runs before [per-camera selection](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/meshSelection.ts#L61-L74). A solo camera can keep every remaining box. The revised test requires a disposable in/out control and populated live checks for each measured frame. Independent eight-corner tests agreed on all 3,049 box decisions. Split views still require actual omissions on each camera.

### Command and reconciliation intervals · 19 December 2026

Triples are nearest-rank median / p95 / maximum. Each row uses the full scored cohort for its window, including scene ends during initial synchronization for the reconciliation counts. A near-zero median command gap can occur alongside long gaps when the client sends a batch. Peak pending counts are sampled at input.

| Order · window | Site · slot | Input gap ms | Reconciliation gap ms | Reconciliations per scene | Peak pending |
|---|---|---:|---:|---:|---:|
| A · ordinary | A · 0 | 0.1 / 3762 / 5132.5 | 995.5 / 1047.9 / 3667.8 | 5 / 6 / 6 | 15 |
| A · holds | A · 0 | 0 / 3909 / 6859.1 | 995.3 / 1049 / 1230.5 | 5 / 6 / 8 | 15 |
| AB · ordinary | A · 0 | 0 / 8217.2 / 11684.6 | 26 / 66.5 / 871.1 | 271 / 328 / 348 | 15 |
| AB · ordinary | B · 62 | 0.1 / 8242.6 / 11624.9 | 9151.3 / 11010.6 / 11663.8 | 1 / 1 / 1 | 15 |

### Full-render AB · first attempt excluded · 19 December 2026

**20:04:43–20:46:12 UTC · Same pinned build and settings as A.** The two-seat run passed the loading checks with 60 registered body candidates and zero pending scene resources. The worker confirmed slots 0 and 62 and 61 bots at tick 133,532. Both players were alive. Prewarm recorded 32 characters, 69 effects, 135 guns and 180 shaders. No denied origin, missing resource or page error was recorded.

Neither player lacked headroom. A stayed in place. **B missed the entry limits on all four attempts** after six scene ends per placement. At attempts 1 and 4, the host position moved 9.060 and 10.435 m from the requested navigation point. At 2 and 3 it stayed within 0.001 m but the heading error reached 0.08374 and 0.06422 rad. The limits are under 1 m and under 0.05 rad. No recorder window opened. This supplies no split timing and no proof of the cause of the movement.

**Control.** The [extra seat](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/seatPlayer.ts#L228-L238) uses a controller profile. Its [Auto setting](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/aimAssist.ts#L36-L40) can permit [automatic turns](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/session.ts#L1761-L1797).

### N01 / N02 · Full-render AB retry · 19 December 2026

**21:32:18–21:39:51 UTC including setup and drain.** On the same d6d5677b5 worker build at Low, Sharp, 480 × 270, seed 42, Jasper TDM ran with humans in slots 0 and 62 and 61 bots. The primary used Auto and the controller-only seat used Off for aim assist, verified after warm-up and at capture end. Entry passed on attempt three. Both players stayed alive and all 330 inputs per seat had zero forward and lateral movement. No induced holds ran in this window.

**The primary reconciled on every delivered snapshot.** In 209.8995 s all 6,221 public snapshots and 6,221 companion seat messages reached delivery in intake order. In every pair the next recorded reconciliation was for slot 0 at that tick and public ACK. The 6,221 calls carried only 100 distinct cumulative ACK values. Slot 62 reconciled 22 times across the 22 observed scene ends, including initial synchronization. Solo A recorded 111 calls for 2,495 delivered snapshots from 2,724 at intake. These counts measure prediction updates. Repeated ACK values cannot establish unique applied commands or physical response times.

The [coalescer](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/snapshotMerge.ts#L134-L150) flushes a pending snapshot before a different message. The [primary handler](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/session.ts#L3044-L3056) drains the correction before processing that message. The [extra player](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/seatPlayer.ts#L435-L450) can wait until [its frame](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/seatPlayer.ts#L743-L754). Check BA for the same pattern by slot. For any future batching change, preserve tick agreement and immediate life, vehicle and round transitions. Dispatch order explains the call pattern. The capture does not isolate its time cost.

| Camera | Draws median / p95 / max | Meshes median / p95 / max | Boxes tested / outside | Omitted meshes | Native calls including drain |
|---|---:|---:|---:|---:|---:|
| A · slot 0 | 320 / 360 / 363 | 342 / 380 / 380 | 965 / 484 | 944 | 8,338 |
| B · slot 62 | 259 / 430 / 431 | 263 / 457 / 460 | 965 / 441 | 846 | 8,105 |

All 21 complete T01 intervals matched their prior scene and exceeded 50 ms. Median / p95 / maximum were 9,224.2 / 11,014.7 / 11,706.7 ms on SwiftShader. **Exclude this run from fixed-view ratios.** A stayed in place. B exceeded 1 m on 11/21 views and reached 84.07 m displacement without a life change. Both yaw errors stayed below 0.002 rad. [Blast movement](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/src/sim/match.ts#L7982-L7989) can precede damage checks. The trace did not identify the cause of this displacement.

**Induced window excluded before capture · 21:43:20 UTC.** A moved 5.71 m on the first placement. B moved 30.98, 23.23 and 20.68 m on the remaining attempts.

**Induced retry · 19 Dec 2026, 23:29:13–23:51:30 UTC including drain.** The first placement passed after six settling scenes and three recorder scenes. On the same d6d5677b5 build, both seats completed 60 simultaneous synthetic trials, 20 each with 0, 100 and 250 ms holds. The 121 paired T01 intervals measured 10,797.4 / 12,537 / 13,354.8 ms (median / p95 / maximum). Of 5,925 boxes per camera, A excluded 2,342 and B excluded 3,185, skipping 4,570 and 6,192 meshes respectively. A stayed within 0.084 m. B moved at least 1 m in 81/121 frames and as far as 85.80 m. Exclude fixed-view ratios. Keep these trials separate from ordinary play.

**N01 / N02.** All 37,822 public snapshots and 37,822 extra-seat messages reached delivery in order. Every primary reconciliation matched the ordered public tick and ACK, with 552 distinct ACKs. In 37,814 cases the companion message immediately preceded the primary reconciliation. In eight, both seats reconciled between snapshot and companion. The extra seat reconciled 122 times with 122 distinct ACKs. Each seat posted 1,830 inputs including 60 nonneutral ones. Reconciliation counts measure calls, not commands applied.

| Hold (ms) | Median primary ACK (ms) | Median extra ACK (ms) | Median absolute ACK gap (ms) | Shared later scene median / p95 (ms) |
|---|---:|---:|---:|---:|
| 0 | 10,200.2 | 20,677.4 | 10,477.2 | 20,886.4 / 23,978.5 |
| 100 | 10,637.2 | 21,233.6 | 10,647.1 | 21,418.6 / 24,064.6 |
| 250 | 10,301.8 | 20,763 | 10,284.4 | 20,942.3 / 24,712 |

Times start at the software request. The recorded later scene matched across seats in all 60 trials. A shared scene boundary cannot establish when either seat saw a response. SwiftShader frame variation exceeds the holds. These results cannot estimate physical latency or Mac performance.

**20 Dec · 00:37:49 UTC.** BA started after the Phase 3 review at audit 4804c36f6. [Current main ee2c2e276](https://github.com/Dsoto1/splitters/commit/ee2c2e276a1b57125e1dccb4865dcae915a88f92) descends from the retained test pin. Rechecked 1,886 source files, 4,753 assets and the served bundle. Compare by slot and site before attributing the imbalance. Solo B follows BA. Three and four seats remain projections.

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
