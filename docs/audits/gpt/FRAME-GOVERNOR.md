# When the frame governor cuts quality

[Audit status](STATUS.md) · [Effects by seat](FX-FAIRNESS.md) · [Jasper recording](M1-JASPER.md) · [Chrome delivery](M1-DELIVERY.md)

**The default 60 FPS cap can cause maximum cuts on a perfectly regular 90 Hz or 144 Hz input.** In both cases the pacer admitted exactly 3,600 draws in 60 simulated seconds. Every interval judged late followed an intentional skip. The governor has no way to tell why the gap occurred. On the owner's **uncapped** Jasper recording, the intervals themselves support sustained pressure. This cap interaction cannot explain that recording.

## What ran

Independent offline checks on [main 3a2b25e9](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1), Node 24.22.3 with TypeScript transformation. Imported the real [FramePacer](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/framePacer.ts#L12-L28), [FrameGovernor](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/frameGovernor.ts#L28-L155) and [EventFx](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/eventFx.ts#L135-L184). The fixture ran without launching the game or rendering frames. The fixture supplied times and counted decisions. Two runs gave byte-identical JSON for the timing matrix, controls and replays.

The [app](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/main.ts#L421-L433) skips refreshes before calling the session. The [session](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L5173-L5210) takes another timestamp after input polling and feeds the time since its previous draw to the governor. I used the same timestamp for both observations in the synthetic runs, isolating pacing from changes in polling time. The [default cap is 60](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/graphicsSettings.ts#L131-L138). The governor targets the lower of 60 and a positive cap. An interval is late above 20 ms, or above 40 ms at cap 30. Two successive windows of at least 500 ms each with at least 40% late raise the target by 0.25. Recovery requires at most 5% late. The [split start](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L1764-L1779) sets a two-view target of 0.25 and the applied level eases toward it.

## GV01 · P1 · Intentional skips can look like overload

**Moderate visual impact. High confidence in the policy interaction. Device incidence unknown.** Feed every timestamp `i × 1000 / Hz`, starting at zero and ending before 60 s, to a new pacer. Feed differences between accepted timestamps to a fresh two-view governor. Supply no workload, dropped callbacks or jitter. Draw counts include the first callback. Interval counts exclude it. Times are measured from that first draw.

| Input Hz | Cap | Admitted draws | Late intervals | Slow / judged windows | Final applied level | First at 1 |
|---|---|---:|---:|---:|---:|---:|
| 30 | 30 | 1,800 | 0 | 0 / 119 | 0 | — |
| 30 | unlimited | 1,800 | 1,799 | 119 / 119 | 1 | 3.633 s |
| 60 | 60 | 3,600 | 0 | 0 / 119 | 0 | — |
| 75 | 60 | 3,375 | 1,125 | 0 / 118 | 0.25 | — |
| 90 | 60 | 3,600 | 1,800 | 119 / 119 | 1 | 3.567 s |
| 90 | unlimited | 5,400 | 0 | 0 / 119 | 0 | — |
| 120 | 60 | 3,600 | 0 | 0 / 119 | 0 | — |
| 120 | 120 | 7,200 | 0 | 0 / 119 | 0 | — |
| 144 | 60 | 3,600 | 1,440 | 117 / 119 | 1 | 4.049 s |
| 144 | unlimited | 8,640 | 0 | 0 / 119 | 0 | — |

At 90 Hz, 1,800 gaps were 22.222 ms and 1,799 were 11.111 ms. At 144 Hz the counts were 1,440 at 20.833 ms and 2,159 at 13.889 ms. The longer gaps are real, but reducing optional work cannot recover a callback deliberately skipped by the cap in this fixture. The 30 Hz unlimited case follows the explicit 60 target. A cap is a ceiling, so separately track the 75 Hz case where the pacer admitted fewer than 3,600 draws.

**Sensitivity.** The matrix covered 13 refresh rates (30, 50, 60, 72, 75, 80, 90, 100, 120, 144, 165, 180, 240), [all four cap settings](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/graphicsSettings.ts#L104-L106) and either zero or 2 ms jitter, seed 7. Then repeat cap 60 at 60, 75, 90, 100, 120, 144 and 165 Hz with seeds 1–32 and maximum delays 0, 1, 2, 3 ms. For each refresh update the seed to `seed × 16807 mod 2147483647` and add `delay × seed / 2147483647` ms, following the [pacer tests](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/test/framePacer.test.ts#L4-L16).

- All 32 runs at 90 Hz with 2 ms jitter reached level 1. All 32 each at 60 and 120 Hz returned to zero.
- At 144 Hz with 2 ms jitter the same 3,600 draws ended at 0.25 in 27 runs and 0.50 in five. The 144 Hz result is sensitive to timing near the threshold.
- At 100 Hz with 2 ms jitter, final targets from 0 through 1 in quarter steps occurred 0, 8, 12, 8 and 4 times. A single seed would obscure this spread.

**Next assignment for the pacing owner.** Medium complexity. Expose requested deadlines, intentional skips, admitted intervals and actual work time together. Compare lateness against what the pacer could deliver before using the signal for adaptive resolution. Preserve genuine overload and individual hitches in diagnostics. Ignoring every post-skip gap would hide real work overruns. Require stable low-load 90/60 and 144/60 controls to recover, sustained 25 ms input to raise, the 30 cap to stay calm at 30 Hz, and 60/60 and 120/60 controls to keep their draw counts. Confirm on physical displays and variable refresh before changing defaults.

## GV02 · P2 · An excluded pause still ages a decision

**Moderate transient risk. High confidence in the state change.** The [interval guard](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/frameGovernor.ts#L78-L132) rejects gaps over 250 ms after easing. The previous window start, slow streak and calm timer remain on wall time. The following trials started at target 0.25 with a 60 cap. The inserted gap made no target change by itself.

| Before gap | Next valid interval | Target without gap | Target with one 5,000 ms gap |
|---|---:|---:|---:|
| 33 × 16 ms, one calm window | 16 ms | 0.25 | 0 |
| 21 × 25 ms, one slow window | 25 ms | 0.25 | 0.50 |

In both gap trials the next decision used one new sample. Applied level was still 0.25 at that instant. A sequence of 60 intervals at exactly 250 ms reached 1. At 251 ms all 60 were excluded and the applied level eased to 0.25. This models a pause or throttle without attributing any particular browser's visibility behavior.

**Recovery controls.** After 250 × 24 ms followed by 1,590 × 16 ms, the target returned to zero at 22.976 s, 16.976 s into recovery. Four deliberate relapses (switch to 24 ms at each first downstep, return to 16 ms at target 1) required 8, 16, 32 and 32 seconds of calm, then reset to four after settling. A single 245 ms hitch amid 16 ms intervals caused zero rises. Repeating `16,16,16,16,24` ms 300 times held the initial 0.25, or 1 after the same 6 s overload. That is expected hysteresis. There is no evidence here to remove it.

**Next assignment for the same owner.** Small to medium complexity. Decide which elapsed time counts toward recovery and stale windows. Require a resumed window to collect representative active frames before stepping in either direction. Preserve easing and relapse protection. Check repeated brief stalls, a true background/resume and a visible sustained overload separately. Resetting all state on every hitch could conceal ongoing problems.

## Why a browser regression test can miss both effects and quality

[Driven pages](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L1439-L1442) ordinarily [hold quality cuts at zero](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/frameGovernor.ts#L168-L177) and independently [remove the effects budget](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/eventFx.ts#L226-L236). At 300 × 25 ms the default manual run reached 1 and the automated run stayed at 0. An explicit `govern=0.5` held 0.5. In fresh processes `perfoff=govern` held zero, but an explicit `govern=auto` overrode it.

In 160 paired checks I took the final level after the 60 s cap-60 input at 60, 90, 120 and 144 Hz. I queued three transient jobs at each of two points 80 m apart. Each advanced a test clock by 0.5 ms. I swapped the primary point and tested grouped and alternating order both ways. Numbers are first-drain runs near primary / other point.

| Browser configuration | 60 or 120 Hz | 90 or 144 Hz |
|---|---:|---:|
| Normal defaults | 3 / 3 | 3 / 1 |
| Automated defaults | 3 / 3 | 3 / 3 |
| Automated, only `govern=auto` | 3 / 3 | 3 / 3 |
| Automated, only `fxbudget=auto` | 3 / 3 | 3 / 3 |
| Automated, `?govern=auto&fxbudget=auto` | 3 / 3 | 3 / 1 |

Both waiting jobs ran at +17 ms without a drop. The governed share falls from 4 to 2 ms. The [single-eye queue](FX-FAIRNESS.md) gives priority to only one of the two groups. This combines two mechanisms under controlled load. The job times are synthetic. Add a dedicated regression case with both switches and assert effective level and budget. Preserve reproducible screenshot defaults.

## R03 follow-up · The owner's Jasper timings

The governor and pacer sources match [6842bdc8](https://github.com/Dsoto1/splitters/tree/6842bdc8ba80bcee9e5d90aa4a61658d440963ad). The [recording](M1-JASPER.md) has no frame cap and all 53 [row-end samples](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/perfRecorder.ts#L258-L270) read 1. Of 2,386 intervals, 1,979 exceeded 20 ms, including the 527.5 ms hitch excluded by the governor. Histogram bins cannot recover window order.

I separately replayed consecutive start gaps with a fresh two-view target of 0.25, ignoring the first unpaired timestamp. The game spans use complete `frame` events. The [later instrumented Chrome trace](M1-DELIVERY.md) uses complete Babylon callbacks starting after the +1.300 s startup cutoff. Both start series are proxies for the session sample after polling.

| Input | Intervals over 20 ms / total | Slow / judged windows | First target 1 | First applied 1 |
|---|---:|---:|---:|---:|
| Game spans, 9.9925 s between starts | 412 / 435 | 19 / 19 | 3.107 s | 3.622 s |
| Chrome callbacks, 37.9003 s between starts | 1,339 / 1,343 | 73 / 73 | 3.121 s | 3.635 s |

No replay interval exceeded 250 ms. Alternating +1 and −1 ms on consecutive gaps in either phase left every window slow. Starting at zero also reached 1 in both. These are simulated transition times from fresh state. The recordings cannot establish the exact historical transition, continuous level, the cause of slow frames or the benefit of any quality reduction. Keep the uncapped path in [Phase 3](PHASE3.md) distinct from GV01.
