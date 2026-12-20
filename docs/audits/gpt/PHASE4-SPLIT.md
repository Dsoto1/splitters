# Split-screen stress fixture

[Phase 4](PHASE4.md) · [Earlier investigation](ARCH-SPLIT.md) · [Source inspected at 6842bdc8](https://github.com/Dsoto1/splitters/tree/6842bdc8ba80bcee9e5d90aa4a61658d440963ad)

**Split-screen closeout · 20 December 2026, 03:14 UTC.** [Main d6d5677b5](https://github.com/Dsoto1/splitters/commit/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4) has [primary life facing](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/session.ts#L3450-L3456), [additional seat facing](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/seatPlayer.ts#L425-L430) and [all-seat intermission handling](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/session.ts#L3324-L3329). N03/N04 passed logic controls. All four full-render orders completed. The high reconciliation count followed the primary seat, with most of the time difference arising after message delivery. Camera drift prevents a fixed-view performance comparison.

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

### Command and reconciliation intervals · 19–20 December 2026

Triples are nearest-rank median / p95 / maximum. Each row uses the full scored cohort for its window, including scene ends during initial synchronization for the reconciliation counts. A near-zero median command gap can occur alongside long gaps when the client sends a batch. Peak pending counts are sampled at input.

| Order · window | Site · slot | Input gap ms | Reconciliation gap ms | Reconciliations per scene | Peak pending |
| --- | ---: | ---: | ---: | ---: | ---: |
| A · ordinary | A · 0 | 0.1 / 3,762 / 5,132.5 | 995.5 / 1,047.9 / 3,667.8 | 5 / 6 / 6 | 15 |
| AB · ordinary | A · 0 | 0 / 8,217.2 / 11,684.6 | 26 / 66.5 / 871.1 | 271 / 328 / 348 | 15 |
| AB · ordinary | B · 62 | 0.1 / 8,242.6 / 11,624.9 | 9,151.3 / 11,010.6 / 11,663.8 | 1 / 1 / 1 | 15 |
| BA · ordinary | B · 0 | 0.1 / 9,830.1 / 12,937 | 24.4 / 67 / 10,018.1 | 295 / 359 / 602 | 15 |
| BA · ordinary | A · 62 | 0.1 / 9,872.7 / 12,926.5 | 10,254.8 / 11,933.5 / 12,927.2 | 1 / 1 / 1 | 15 |
| B · ordinary | B · 0 | 0.1 / 4,220.7 / 4,981.9 | 1,000.2 / 1,048 / 1,103.5 | 5 / 6 / 6 | 15 |
| A · holds | A · 0 | 0 / 3,909 / 6,859.1 | 995.3 / 1,049 / 1,230.5 | 5 / 6 / 8 | 15 |
| AB · holds | A · 0 | 0.1 / 8,988.7 / 13,897.3 | 27.2 / 66.3 / 1,296.7 | 318 / 367 / 399 | 15 |
| AB · holds | B · 62 | 0.1 / 8,981.7 / 13,917 | 10,730.9 / 12,701.7 / 13,951.4 | 1 / 1 / 1 | 15 |
| BA · holds | B · 0 | 0.1 / 9,157.3 / 13,316.1 | 26.4 / 66.1 / 814.5 | 281 / 313 / 390 | 15 |
| BA · holds | A · 62 | 0.1 / 9,152.4 / 13,345.7 | 9,486.8 / 10,697.3 / 13,347.2 | 1 / 1 / 1 | 15 |
| B · holds | B · 0 | 0.1 / 4,975.1 / 9,079.9 | 999.1 / 1,067.1 / 5,903.3 | 7 / 8 / 10 | 15 |

### Full-render AB · first attempt excluded · 19 December 2026

**20:04:43–20:46:12 UTC · Same pinned build and settings as A.** The two-seat run passed the loading checks with 60 registered body candidates and zero pending scene resources. The worker confirmed slots 0 and 62 and 61 bots at tick 133,532. Both players were alive. Prewarm recorded 32 characters, 69 effects, 135 guns and 180 shaders. No denied origin, missing resource or page error was recorded.

Neither player lacked headroom. A stayed in place. **B missed the entry limits on all four attempts** after six scene ends per placement. At attempts 1 and 4, the host position moved 9.060 and 10.435 m from the requested navigation point. At 2 and 3 it stayed within 0.001 m but the heading error reached 0.08374 and 0.06422 rad. The limits are under 1 m and under 0.05 rad. No recorder window opened. This supplies no split timing and no proof of the cause of the movement.

**Control.** The [extra seat](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/seatPlayer.ts#L228-L238) uses a controller profile. Its [Auto setting](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/aimAssist.ts#L36-L40) can permit [automatic turns](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/session.ts#L1761-L1797).

### N01 / N02 · Full-render AB retry · 19 December 2026

**21:32:18–21:39:51 UTC including setup and drain.** On the same d6d5677b5 worker build at Low, Sharp, 480 × 270, seed 42, Jasper TDM ran with humans in slots 0 and 62 and 61 bots. The primary used Auto and the controller-only seat used Off for aim assist, verified after warm-up and at capture end. Entry passed on attempt three. Both players stayed alive and all 330 inputs per seat had zero forward and lateral movement. No induced holds ran in this window.

**The primary reconciled on every delivered snapshot.** In 209.8995 s all 6,221 public snapshots and 6,221 companion seat messages reached delivery in intake order. In every pair the next recorded reconciliation was for slot 0 at that tick and public ACK. The 6,221 calls carried only 100 distinct cumulative ACK values. Slot 62 reconciled 22 times across the 22 observed scene ends, including initial synchronization. Solo A recorded 111 calls for 2,495 delivered snapshots from 2,724 at intake. These counts measure prediction updates. Repeated ACK values cannot establish unique applied commands or physical response times.

The [coalescer](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/snapshotMerge.ts#L134-L150) flushes a pending snapshot before a different message. The [primary handler](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/session.ts#L3044-L3056) drains the correction before processing that message. The [extra player](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/seatPlayer.ts#L435-L450) can wait until [its frame](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/seatPlayer.ts#L743-L754). For any future batching change, preserve tick agreement and immediate life, vehicle and round transitions. Dispatch order explains the call pattern. The capture does not isolate its time cost.

| Camera | Draws median / p95 / max | Meshes median / p95 / max | Boxes tested / outside | Omitted meshes | Native calls including drain |
|---|---:|---:|---:|---:|---:|
| A · slot 0 | 320 / 360 / 363 | 342 / 380 / 380 | 965 / 484 | 944 | 8,338 |
| B · slot 62 | 259 / 430 / 431 | 263 / 457 / 460 | 965 / 441 | 846 | 8,105 |

All 21 complete T01 intervals matched their prior scene and exceeded 50 ms. Median / p95 / maximum were 9,224.2 / 11,014.7 / 11,706.7 ms on SwiftShader. **Exclude this run from fixed-view ratios.** A stayed in place. B exceeded 1 m on 11/21 views and reached 84.07 m displacement without a life change. Both yaw errors stayed below 0.002 rad. [Blast movement](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/src/sim/match.ts#L7982-L7989) can precede damage checks. The trace did not identify the cause of this displacement.

**Induced window excluded before capture · 21:43:20 UTC.** A moved 5.71 m on the first placement. B moved 30.98, 23.23 and 20.68 m on the remaining attempts.

**Induced retry · 19 Dec 2026, 23:29:13–23:51:30 UTC including drain.** The first placement passed after six settling scenes and three recorder scenes. On the same d6d5677b5 build, both seats completed 60 simultaneous synthetic trials, 20 each with 0, 100 and 250 ms holds. The 121 paired T01 intervals measured 10,797.4 / 12,537 / 13,354.8 ms (median / p95 / maximum). Of 5,925 boxes per camera, A excluded 2,342 and B excluded 3,185, skipping 4,570 and 6,192 meshes respectively. A stayed within 0.084 m. B moved at least 1 m in 81/121 frames and as far as 85.80 m. Exclude fixed-view ratios. Keep these trials separate from ordinary play.

**N01 / N02.** All 37,822 public snapshots and 37,822 extra-seat messages reached delivery in order. Every primary reconciliation matched the ordered public tick and ACK, with 552 distinct ACKs. In 37,814 cases the companion message immediately preceded the primary reconciliation. In eight, both seats reconciled between snapshot and companion. The extra seat reconciled 122 times with 122 distinct ACKs. Each seat posted 1,830 inputs including 60 nonneutral ones. Reconciliation counts measure calls, not commands applied.

### N01 / N02 · Seat reversal and solo B · 20 December 2026

**The imbalance followed the seat role at both locations.** In ordinary play the primary reconciled 6,221 times at A and 6,724 at B. Its partner reconciled 22 times in each run, once per observed scene end including synchronization. Solo, the same two sites produced 111 and 115 calls. Each seat posted 330 inputs per ordinary window, all neutral on both movement axes. This measures how often the client runs prediction correction. It does not measure the size of an error.

**Build and controls.** A → AB → BA → B used the same [main d6d5677b5](https://github.com/Dsoto1/splitters/commit/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4) with the worker, map, seed, quality, resolution and machine above. Before B, [audit 56982b10c](https://github.com/Dsoto1/splitters/tree/56982b10cbaa7007cf5eddf95d1dcdaf695660b8) still showed four completed Phase 3 checks. [Main b841b5e3c](https://github.com/Dsoto1/splitters/commit/b841b5e3c5bc97839da43dedd16acf80c2ea0926) descended from the test pin. All 1,886 checked-out files, 4,753 public assets, served HTML and entry bundle matched. The six logic controls passed readback. We kept the original revision throughout.

| Window | Capture start through drain, UTC | Host and recorder | Entry attempt |
|---|---|---|---:|
| BA ordinary | 01:14:18–01:19:13 | 2 humans, 61 bots | 1 |
| BA holds | 01:24:52–01:45:01 | 2 humans, 61 bots | 5 |
| B ordinary | 02:57:03–02:59:01 | 1 human, 62 bots | 1 |
| B holds | 02:59:42–03:12:02 | 1 human, 62 bots | 1 |

BA launched at 00:37:49 UTC after [audit 4804c36f6](https://github.com/Dsoto1/splitters/tree/4804c36f68e32cfa6df3cd79ff9d8e877f18ed54) and [main ee2c2e276](https://github.com/Dsoto1/splitters/commit/ee2c2e276a1b57125e1dccb4865dcae915a88f92) checks. Solo B launched at 02:38:02 UTC. Each session completed prewarm with no pending scene resources before measurement. Primary aim assist was Auto, extra Off, as in the AB retry. BA reversed sites and headings, keeping slots 0 and 62. Four BA placements before the induced trace missed the entry criteria. No mid-window seat, life or vehicle changes, hidden pages, page errors, denied origins or HTTP errors. Each session logged one catch-up warning (BA 10.6 s, B 11.1 s). The host continued to advance.

| Window | T01 intervals | Median / p95 / max ms | Elapsed s | Snapshot intake / delivery |
| --- | ---: | ---: | ---: | ---: |
| BA · ordinary | 21 | 10,184 / 11,975.1 / 12,905.9 | 231.852 | 6,724 / 6,724 |
| B · ordinary | 21 | 4,488.2 / 4,791.1 / 4,969.3 | 97.530 | 2,904 / 2,787 |
| BA · holds | 121 | 9,463.6 / 10,694.5 / 13,087.4 | 1171.110 | 34,804 / 34,804 |
| B · holds | 122 | 5,979 / 7,482.2 / 9,085.6 | 719.996 | 21,352 / 20,405 |

**No fixed-view ratio.** All 84 ordinary intervals across the four orders exceeded 50 ms, leaving nothing for the exclusion analysis. Each solo ordinary eye stayed within 0.001 m. Both split orders had substantial drift. Even solo B moved during the induced run. These are active combat observations. Do not pool windows or infer a split-screen multiplier, cost per correction, Mac FPS or physical latency. Three and four seats remain projections.

Draws and meshes are median / p95 / maximum on matched T01 intervals. Native WebGL totals include drain. Eight-corner checks agreed with the culling results, including the solo zeros. Drift uses the horizontal distance from the intended navigation point for the prior scene.

| Order · window | Site · slot | Draws | Meshes | Tests / outside / omitted meshes | Native calls | Drift ≥1 m / intervals | Max drift m |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| BA · ordinary | B · 0 | 278 / 290 / 292 | 285 / 297 / 299 | 954 / 648 / 1,210 | 6,875 | 12 / 21 | 23.88 |
| BA · ordinary | A · 62 | 370 / 382 / 419 | 392 / 407 / 439 | 954 / 308 / 588 | 9,172 | 4 / 21 | 3.49 |
| B · ordinary | B · 0 | 244 / 258 / 274 | 258 / 272 / 289 | 380 / 0 / 0 | 6,047 | 0 / 21 | &lt;0.001 |
| BA · holds | B · 0 | 241 / 255 / 277 | 245 / 262 / 284 | 6,163 / 4,781 / 9,562 | 30,181 | 118 / 121 | 11.20 |
| BA · holds | A · 62 | 334 / 352 / 354 | 364 / 384 / 386 | 6,163 / 1,414 / 2,828 | 41,959 | 100 / 121 | 8.20 |
| B · holds | B · 0 | 305 / 372 / 387 | 322 / 385 / 403 | 2,663 / 0 / 0 | 37,793 | 112 / 122 | 75.42 |

### Where the time went in split play

BA delivered all 6,724 ordinary and 34,804 induced public snapshots and their companion messages. The primary reconciled each delivered public tick with its matching ACK and life. Those calls represented 98 and 539 distinct ACKs. The extra seat reconciled 22 and 122 times. Each seat sent 1,830 inputs in the BA induced run, 60 with movement. Solo B reconciled 115 times in ordinary play and 831 times over 1,845 induced-window inputs, 60 with movement. In five ordinary and six induced cases both reconciliations fell between a public snapshot and its companion. In these eleven cases the extra player used its latest available private update, two simulation ticks behind the new public one. The AB induced run had eight such cases. The ordering matters when testing any change that combines updates.

For each synthetic request, join the sampled command to the send containing its sequence. For each seat independently locate the first delivered message whose cumulative ACK covers that sequence, then the first covering reconciliation. Delivery is entry to the client message handler. Reconciliation is return from the predictor call. The two first covering messages shared a simulation tick in only 28/120 pairs. All comparisons below use the corresponding command for each player, without assuming equal ACK numbers or equal ticks across seats.

| Order · hold ms | Extra minus primary delivery ms, median / max | Delivery to reconciliation ms, primary median | Extra median |
|---|---:|---:|---:|
| AB · 0 | 6.1 / 16.7 | 2.0 | 10,475.8 |
| AB · 100 | 7.3 / 39.2 | 2.3 | 10,642.3 |
| AB · 250 | 6.1 / 47.5 | 2.6 | 10,282.9 |
| BA · 0 | 4.8 / 47.9 | 2.7 | 9,188.8 |
| BA · 100 | 4.8 / 68.2 | 3.4 | 9,159.1 |
| BA · 250 | 3.5 / 41.4 | 2.7 | 9,260.0 |

**The extra seat already had an acknowledgment.** Most of the measured skew accumulated after delivery, consistent with the extra player waiting for its frame while the primary flushes on another message. Across 120/120 pairs, the first scene end after either delivery and either reconciliation was the same event. This cannot establish when a pixel changed, prove equal player experience or show that each acknowledged command took effect. The software renderer’s multi-second intervals overwhelm the requested holds.

**Next check for Lane B.** Measure time inside reconciliation, correction distance and commands replayed per scene. In any batching experiment preserve each seat’s public/private tick pairing, immediate life and vehicle handling, and intermission queue clearing. Include a scene boundary between public and companion messages. Keep N03/N04 as regression controls. The [primary flush](https://github.com/Dsoto1/splitters/blob/b841b5e3c5bc97839da43dedd16acf80c2ea0926/packages/client/src/game/session.ts#L3053-L3063) and [extra-seat frame call](https://github.com/Dsoto1/splitters/blob/b841b5e3c5bc97839da43dedd16acf80c2ea0926/packages/client/src/game/seatPlayer.ts#L743-L754) were still visible at source review. The measurements cover the pinned build only.

### Synthetic request timings

Each cell is nearest-rank median / p95 / maximum from 20 requests per hold. Times start at the common software marker in ms. First scene follows the input, later scene follows the first covering reconciliation. Overshoot counts sequences by which that ACK exceeded the requested one. Solo A is above. Keep these separate from ordinary pacing.

| Order · site / slot | Hold ms | Sample | Post | First scene | Covering reconciliation | Later scene | ACK overshoot, commands |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AB · A / 0 | 0 | 10,000.3 / 11,423.5 / 12,051 | 10,001.3 / 11,425.3 / 12,052.5 | 10,185.5 / 11,986.3 / 12,349.3 | 10,200.2 / 12,086 / 12,373.8 | 20,886.4 / 23,978.5 / 24,592.3 | 1 / 3 / 3 |
| AB · A / 0 | 100 | 10,262.3 / 11,690.8 / 12,334.8 | 10,264.2 / 11,693.7 / 12,336.3 | 10,606.4 / 11,935.3 / 12,610.9 | 10,637.2 / 12,004.5 / 12,693.6 | 21,418.6 / 24,064.6 / 24,931.4 | 1 / 3 / 3 |
| AB · A / 0 | 250 | 10,009 / 12,080.3 / 12,886.5 | 10,010 / 12,082.2 / 12,887.7 | 10,270.6 / 12,480.4 / 13,103.2 | 10,301.8 / 12,511.4 / 13,170.4 | 20,942.3 / 24,712 / 25,734.7 | 1 / 3 / 3 |
| AB · B / 62 | 0 | 10,022.2 / 11,576.6 / 12,104.5 | 10,024.1 / 11,580.3 / 12,106.4 | 10,185.5 / 11,986.3 / 12,349.3 | 20,677.4 / 23,503.3 / 24,365.6 | 20,886.4 / 23,978.5 / 24,592.3 | 14 / 14 / 14 |
| AB · B / 62 | 100 | 10,324.8 / 11,728.4 / 12,411.4 | 10,328.7 / 11,730.1 / 12,413.3 | 10,606.4 / 11,935.3 / 12,610.9 | 21,233.6 / 23,912.6 / 24,697.6 | 21,418.6 / 24,064.6 / 24,931.4 | 14 / 14 / 14 |
| AB · B / 62 | 250 | 10,070.8 / 12,128.1 / 12,920.5 | 10,074.3 / 12,129.7 / 12,921.4 | 10,270.6 / 12,480.4 / 13,103.2 | 20,763 / 24,403.7 / 25,513.9 | 20,942.3 / 24,712 / 25,734.7 | 14 / 14 / 14 |
| BA · B / 0 | 0 | 9,072 / 10,356.7 / 11,107.1 | 9,074.9 / 10,357.6 / 11,109.2 | 9,244.3 / 10,536.5 / 11,330.8 | 9,257.7 / 10,543.7 / 11,390.1 | 19,081.2 / 21,716.3 / 23,067.1 | 1 / 3 / 3 |
| BA · B / 0 | 100 | 8,987.4 / 9,815.7 / 11,222.9 | 8,988.4 / 9,818.8 / 11,229.2 | 9,420.1 / 10,099.6 / 11,312.3 | 9,459.5 / 10,125.1 / 11,320.5 | 18,704.8 / 20,432.5 / 20,635.5 | 3 / 3 / 3 |
| BA · B / 0 | 250 | 8,910.7 / 9,647.9 / 11,282.6 | 8,913.9 / 9,649.7 / 11,284.4 | 9,069.3 / 9,927.2 / 11,436.8 | 9,077.9 / 9,938.6 / 11,447.6 | 18,634.2 / 20,460.3 / 21,570.5 | 1 / 3 / 3 |
| BA · A / 62 | 0 | 9,086.3 / 10,373 / 11,117.7 | 9,088.7 / 10,379.8 / 11,121.1 | 9,244.3 / 10,536.5 / 11,330.8 | 18,785.6 / 21,589.1 / 22,734.7 | 19,081.2 / 21,716.3 / 23,067.1 | 14 / 14 / 14 |
| BA · A / 62 | 100 | 9,002.7 / 9,830.8 / 11,237.9 | 9,006.9 / 9,832.6 / 11,240.2 | 9,420.1 / 10,099.6 / 11,312.3 | 18,481.9 / 20,153.9 / 20,319.3 | 18,704.8 / 20,432.5 / 20,635.5 | 14 / 14 / 14 |
| BA · A / 62 | 250 | 8,918.7 / 9,656.6 / 11,289.2 | 8,921.3 / 9,658 / 11,290.6 | 9,069.3 / 9,927.2 / 11,436.8 | 18,528.4 / 20,182.1 / 21,382.4 | 18,634.2 / 20,460.3 / 21,570.5 | 14 / 14 / 14 |
| B · B / 0 | 0 | 5,637.3 / 6,508.4 / 6,848.3 | 5,640.2 / 6,509.7 / 6,849.6 | 5,810 / 6,707.2 / 6,912.5 | 6,235.8 / 7,180.2 / 7,383.2 | 11,863.3 / 14,778.5 / 16,027.6 | 14 / 14 / 14 |
| B · B / 0 | 100 | 5,392.5 / 7,220.8 / 8,054.1 | 5,394 / 7,222 / 8,055 | 5,572.6 / 7,400 / 8,298.8 | 5,806.9 / 8,031.7 / 8,342.5 | 11,871.3 / 14,668.9 / 15,087.2 | 14 / 14 / 14 |
| B · B / 0 | 250 | 5,424.8 / 7,085.4 / 7,341.1 | 5,425.8 / 7,088 / 7,347.3 | 5,573.3 / 7,360.9 / 7,513.2 | 5,772.5 / 7,726 / 7,895.7 | 11,506.8 / 14,151.6 / 15,477.6 | 14 / 14 / 14 |

**Absolute within-pair spread, ms.** Each difference was taken before computing percentiles.

| Order · hold ms | Sample | Post | Covering reconciliation | Later scene |
| --- | ---: | ---: | ---: | ---: |
| AB · 0 | 49.4 / 121.4 / 153.1 | 49.7 / 123.9 / 155 | 10,477.2 / 11,160.1 / 12,876.8 | 0 / 0 / 0 |
| AB · 100 | 56.7 / 103.7 / 204.5 | 57.3 / 105.5 / 204 | 10,647.1 / 12,004 / 12,890.5 | 0 / 0 / 0 |
| AB · 250 | 42.7 / 103.7 / 108.5 | 45.1 / 103.9 / 140.4 | 10,284.4 / 12,302.9 / 13,762.9 | 0 / 0 / 0 |
| BA · 0 | 11.9 / 40.4 / 40.9 | 12.3 / 36.5 / 41 | 9,188.1 / 11,656.3 / 12,956.5 | 0 / 0 / 0 |
| BA · 100 | 15 / 55.5 / 63 | 14.1 / 58 / 63.4 | 9,169.1 / 10,109.4 / 10,185.7 | 0 / 0 / 0 |
| BA · 250 | 12.4 / 81 / 86.6 | 12.4 / 61.1 / 83 | 9,265 / 10,331.4 / 10,540.9 | 0 / 0 / 0 |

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
