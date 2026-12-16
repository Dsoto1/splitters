# M01 · St. Jasper’s memory and allocation lifetimes

**16 December 2026 · [Phase 3](PHASE3.md) · [Phase 2 census](PHASE2-MEMORY.md) · [Tested main 65cf1fd2b](https://github.com/Dsoto1/splitters/tree/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930)**

**Investigate repeated animation starts first.** Over the longest complete cycle in the filtered recording, 5,592 samples represent an estimated **179.304 MiB** allocated before a later minor collection and still represented after minor discards were removed. Two paths through [gait transitions](https://github.com/Dsoto1/splitters/blob/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930/packages/client/src/game/characterAnimator.ts#L1268-L1340) and [clip playback](https://github.com/Dsoto1/splitters/blob/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930/packages/client/src/game/characterAnimator.ts#L1623-L1629) account for **51.031 MiB**, or **28.5%** of that estimate. The same two paths account for 5.521 and 49.742 MiB in the shorter cycles. Totals use unrounded bytes. Of their 1,627 samples, 1,564 include Babylon’s `AnimationGroup._start` and account for 49.058 MiB. Across all callers, this startup frame appears in 2,169 samples totaling **68.035 MiB (37.9%)** in the same window and 6.494 and 61.216 MiB in the shorter cycles. These groups overlap. Sample counts cannot tell us the number of starts. The 9.32.0 implementation (`animationGroup.pure.js` lines 517–548) checks for an existing start and then creates animatables per target. The [carrier instantiation path](https://github.com/Dsoto1/splitters/blob/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930/packages/client/src/content/characters.ts#L424) contributes another 19.976 MiB in the long cycle. [Decal receiver selection and indexing](https://github.com/Dsoto1/splitters/blob/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930/packages/client/src/game/splatDecals.ts#L555-L582) contributes 13.867 MiB.

**Churn has different leaders.** A second match included objects discarded at either generation. Its longest complete cycle yielded **2,601.059 MiB** in the corresponding pre-minor window. By nearest mapped frame, [remote pose sampling](https://github.com/Dsoto1/splitters/blob/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930/packages/client/src/game/interpolation.ts#L182) accounts for 167.894 MiB, [underside queries](https://github.com/Dsoto1/splitters/blob/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930/packages/client/src/game/guardUnderside.ts#L28) for 127.162 MiB and [decal gathering](https://github.com/Dsoto1/splitters/blob/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930/packages/client/src/game/splatDecals.ts#L489) for 126.690 MiB. These are estimates of allocation activity in different matches. Subtracting the recordings or dividing one by the other would give a spurious reclamation or survival rate.

**Retention remains open.** The two long cycles ended 22.785 and 25.815 MiB above their starting post-major heap readings. The probe itself held about 16.0 and 16.5 MiB of new marker payload during those cycles. Neither difference gives a stack-specific retained size. The filtered profile includes allocations made directly in old space and objects reclaimed by subsequent majors. A stack that survives minor GC does not establish promotion, a leak or a causal explanation for the owner’s M1 Pro hitch.

**Next measurement for lane B.** Count group starts, restarts after fading, carrier creation and disposal per avatar over matched transitions. The [existing linger path](https://github.com/Dsoto1/splitters/blob/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930/packages/client/src/game/characterAnimator.ts#L1631-L1648) can already keep a faded group alive. Check whether a start followed a genuine clip change or immediate re-entry. Compare post-major live groups and owned tracks with rig and avatar counts before changing reuse. Preserve animation phase, crossfades and disposal. Keep a separate counter for decal index rebuilds. A retained-object claim requires object identity and ownership across later collections.

## Reproduction and isolation

- Fresh detached main, clean Git status, frozen pnpm 10.28.0 dependencies, Node 24.22.3, Vite 7.3.7 production build with hidden source maps. All 4,748 public files checked against Git blob IDs. Unchanged static bytes were reused locally. Runtime requests used `65cf1fd2b` and both downloaded recordings identify `0.11.0 (65cf1fd2b)`. The build check excludes only filename and hash pairs in the pinned [portrait](https://github.com/Dsoto1/splitters/blob/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930/packages/client/src/frontend/portraitIndex.ts) and [icon](https://github.com/Dsoto1/splitters/blob/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930/packages/client/src/frontend/weaponIconIndex.ts) manifests.
- Serial fresh Chromium 156.0.8078.79 processes via Playwright 1.56.1 on Debian Linux, Babylon 9.32.0, Xeon Platinum 8573C, two CPU quota, 8 GiB limit. WebGL2 via SwiftShader, precise heap counters. Loopback `?offline=st_johns&gamemode=core.tdm&bots=63&god=1&govern=0&seats=2`. Medium, Sharp, uncapped, 480 × 270, DPR 1. Same [map](https://github.com/Dsoto1/splitters/blob/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930/maps/st_johns.json) SHA-256 as Phase 2, `8a63f873e1b40ffc0533a82bb259cba0aa7022d88ddfda972748e5cc14488f77`.
- The [recorder header](https://github.com/Dsoto1/splitters/blob/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930/packages/client/src/game/session.ts#L987-L1000) uses the avatar count plus one for `players` (61 in S, 59 in A). Both `roster` and `rosterAtEnd` show 2 humans and 61 bots. The worker [diagnostic hook](https://github.com/Dsoto1/splitters/blob/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930/packages/client/src/game/matchHost.ts#L1179) confirmed humans in slots 0 and 62 plus 61 bots in playing TDM. Score limit disabled locally. Both seats received health, idle and invulnerability maintenance. An independent 800 ms worker timer checked roster, phase and advancing ticks with a five-second gap and stall limit. The page also sampled the worker. Require both queues below 30, prewarm, inventory and zero pending scene items at the accepted warm checkpoint. Two pre-profile attempts were discarded for a new pending asset and for confusing icon hashes with the build. Neither supplied measurements. Later asset traffic and input backlog are disclosed below.
- Suppress native page GL draws for memory work. Keep script, worker, scene traversal, loading and resource creation. Restore native draws only on the [four depth frames](PHASE3-DEPTH.md) after the census. These are software diagnostic workloads. No hardware FPS, resident-memory or GPU allocation conclusions follow.

## Independent 63-combatant census

**The same build reached warm page readings between 1,153.1 and 1,920.9 MiB.** Before enabling sampling, S showed 1,920.9 MiB (1,159.04 script and 761.83 backing), A showed 1,153.1 MiB (619.48 and 533.61). The independent census below was the third fresh match. Its warm reading was already lower than [Phase 2’s 1,967.5 MiB](PHASE2-MEMORY.md). The wide spread on this revision alone makes the warm reading a poor test of improvement.

The census ran without the performance recorder or allocation profiler. Wait 3.5 seconds after warm, sample again, request two page-only collections through CDP and then inspect the engine’s live objects. The page readout closely tracks the overlapping CDP components here. Keep the texture estimate separate. Times, frames and inputs come from sequential reads.

| Checkpoint | Page s | Frame | Pending | Inputs | Page MiB | Script MiB | Backing MiB | Texture IDs | Texture MiB | Groups |
|---|---|---|---|---|---|---|---|---|---|---|
| Playing | 92.6 | 273 | 130 | [120, 120] | 1311.1 | 858.15 | 452.93 | 405 | 431.4 | 97 |
| Warm | 183.9 | 611 | 0 | [6, 12] | 1156.1 | 598.43 | 557.7 | 720 | 722.6 | 3149 |
| Before requests | 187.8 | 629 | 0 | [0, 10] | 1184.7 | 623.2 | 561.53 | 725 | 722.7 | 3334 |
| After two requests | 204.7 | 686 | 1 | [120, 120] | 935.5 | 460.14 | 475.37 | 735 | 717.4 | 3727 |

Post-collection script and backing stores totaled about **935.5 MiB** against **941.3 MiB** in Phase 2. The scene was moving. Both queues reached 120, one scene item was pending and animation groups continued loading. The page relay gap reached 7.995 s by this point. The independent worker’s maximum gap was 896 ms. Treat the post-collection census as a reachability snapshot.

| Store or count | Phase 2 | Integrated |
|---|---:|---:|
| Registered geometry objects | 3,397 | 3,365 |
| Distinct geometry backing stores | 13,446 | 13,457 |
| Geometry MiB | 337.47 | 335.85 |
| Of which skinned MiB | 145.88 | 144.79 |
| Of which static MiB | 66.19 | 65.48 |
| Of which map MiB | 50.83 | 50.83 |
| Additional texture buffers MiB | 73.02 | 73.20 |
| Additional library buffers MiB | 1.59 | 1.59 |
| All identified stores MiB | **412.08** | **410.63** |
| Plain array elements excluded | 1,553,413 | 1,501,244 |
| Match animation groups | 3,903 | 3,942 |
| Track bindings | 153,969 | 156,066 |
| Distinct animation objects | 3,941 | 3,523 |
| Key references | 1,701,386 | 1,696,261 |
| Keys by animation identity | 48,653 | 42,603 |

Walk vertex and index data across four scenes, then engine texture buffers, then immediately resolved model and character caches. Charge a backing store once, at first encounter, including the entire store behind a view. **13,832 buffers** account for exactly **430,579,427 bytes** (352,159,116 geometry + 76,756,795 texture + 1,663,516 additional character data). Rounded subtotals differ slightly. The texture walk adds 372 stores, the character library three. Count plain array elements separately. The later active-scene walk counts each animation identity once for unique keys. A binding can reuse an animation. The roughly 65 MiB difference from the earlier CDP backing reading is unattributed. Coverage and timing differ. This comparison provides no evidence of leaked cache IDs or old setup screens. Those checks need their own return fixtures.

## Allocation protocol

Use two separate pages with the [integrated recorder](PHASE3.md) active. Trace `devtools.timeline`, `blink.user_timing` and `v8` on the page. Sample at a 32 KiB mean interval with CDP `HeapProfiler.startSampling`. Set `includeObjectsCollectedByMajorGC` true in both, and `includeObjectsCollectedByMinorGC` false for S and true for A. Read heap usage separately. Mark the end before the sole profile read at stop. No requested GC in either measurement. Both traces reported no event loss. Only complete GC events matching the marker process and thread count. All enclosed minors carried the V8 reason `allocation failure`. The two excluded stop collections would have been the longest majors in their traces.

Each named marker function holds a filled 32,768-element array between a pair of trace marks. After each poll, wait 600 ms before polling again. Use markers with exactly one sampled whole backing array and monotonically increasing ordinals. Exclude all marker stacks from the totals. Other instrumentation is shown separately. The retained markers, profiler, recorder and suppressed draws can change collection cadence. Source-map every recorded bundle frame with the corresponding production map, 25 chunks in S and 30 in A. Sum V8’s weighted sample size once and divide by 1,048,576 for MiB. No extrapolation across boundary gaps.

Use the longest fully bracketed interval per run for attribution, S3 → S4 and A2 → A3. Their last eligible markers ended **375.087 ms** and **674.719 ms** before the final interior minor. The outer brackets span more than the selected interval. All five full intervals are shown for comparison. After A’s stop mark, the page heartbeat gap grew to 6.400 s during inspector handling. The worker gap stayed below 0.986 s. Unmapped JS frames are anonymous script 163 in both recordings. The exact call site remains uncertain. No bundle frame failed mapping.

## Collection boundaries and sample bounds

S excludes objects discarded by minor GC. A includes them. Both retain major discards. Times in the first table are page trace microseconds on the marker thread. The measured interval begins at the end of one natural major pause and closes at the start of the next. S and A are separate matches.

| GC | Start µs | Pause ms | Before MiB | After MiB | Reason | Use |
|---|---|---|---|---|---|---|
| S1 | 93695304374 | 387.867 | 1211.608 | 450.34 | incremental | included |
| S2 | 93707374720 | 109.446 | 487.367 | 454.939 | incremental | included |
| S3 | 93803478934 | 130.587 | 654.957 | 491.749 | incremental | included |
| S4 | 93911697270 | 221.629 | 702.114 | 514.534 | incremental | included |
| S5 | 93921965641 | 809.642 | 565.403 | 512.339 | sampling profiler | after-stop |
| A1 | 94226400718 | 384.524 | 789.877 | 483.872 | incremental | included |
| A2 | 94255163462 | 136.805 | 566.891 | 485.732 | incremental | included |
| A3 | 94362506282 | 153.671 | 701.407 | 511.547 | incremental | included |
| A4 | 94373078059 | 955.35 | 537.735 | 511.966 | sampling profiler | after-stop |

“Incremental” abbreviates V8’s `finalize incremental marking via stack guard`. The end marks precede the requested profiler collections. All adjacent natural pairs with complete outer bounds are below. The heap change compares the two **post**-major readings. Last minor gives its start in trace µs. Inner and outer describe the full interval. The final three columns stop before the last minor.

| Cycle | Gap ms | Minors | Minor ms | Last minor | Heap Δ MiB | Inner MiB | Outer MiB | Exposed samples | MiB | MiB per s |
|---|---|---|---|---|---|---|---|---|---|---|
| S1 → S2 | 11682.479 | 32 | 356.841 | 93705598201 | 4.599 | 31.558 | 42.93 | 593 | 18.765 | 1.968 |
| S2 → S3 | 95994.768 | 72 | 1604.039 | 93801114373 | 36.81 | 172.774 | 185.694 | 4921 | 156.805 | 1.682 |
| S3 → S4 | 108087.749 | 83 | 1924.272 | 93909805179 | 22.785 | 179.304 | 197.644 | 5592 | 179.304 | 1.71 |
| A1 → A2 | 28378.22 | 41 | 618.617 | 94252132394 | 1.86 | 546.753 | 595.699 | 16175 | 509.629 | 21.072 |
| A2 → A3 | 107206.015 | 90 | 1590.14 | 94361187272 | 25.815 | 2645.618 | 2692.706 | 82102 | 2601.059 | 25.082 |

### Longest complete interval in each run

Inner bounds use the first and last eligible marker arrays inside the cycle. Outer bounds use the nearest arrays outside. Exposed uses the last inside marker ending before the last enclosed minor. OuterExposed brackets that shorter region from outside. Ordinal endpoints are exclusive. Bounds describe sampled records, without confidence limits on true allocation volume. Elapsed time runs from the earlier marker end to the later marker start.

| Run | Bounds | Marker IDs | Ordinals | ms | Samples | Weighted bytes | MiB |
|---|---|---|---|---|---|---|---|
| S | outer | 135–264 | 81105–160371 | 110495.603 | 6172 | 207245152 | 197.644 |
| S | inner | 136–263 | 82416–159728 | 104865.237 | 5592 | 188013488 | 179.304 |
| S | exposed | 136–263 | 82416–159728 | 104865.237 | 5592 | 188013488 | 179.304 |
| S | outerExposed | 135–264 | 81105–160371 | 110495.603 | 6172 | 207245152 | 197.644 |
| A | outer | 132–265 | 81381–166467 | 108768.63 | 84952 | 2823507204 | 2692.706 |
| A | inner | 133–264 | 82451–166041 | 104502.861 | 83458 | 2774131684 | 2645.618 |
| A | exposed | 133–263 | 82451–164684 | 103702.777 | 82102 | 2727408048 | 2601.059 |
| A | outerExposed | 132–264 | 81381–166041 | 106706.061 | 84527 | 2809374292 | 2679.228 |

## Source attribution

Each table below partitions the same exposed sample set in a different way. Use one table at a time. The first classification uses the closest non-native frame, with a separate bucket for native-only stacks.

| Closest frame | S count | S MiB | S MiB per s | A count | A MiB | A MiB per s |
|---|---|---|---|---|---|---|
| engine | 4363 | 137.613 | 1.312 | 39644 | 1257.591 | 12.127 |
| application | 1172 | 39.902 | 0.381 | 39483 | 1249.57 | 12.05 |
| recorder | 34 | 1.066 | 0.01 | 319 | 10.011 | 0.097 |
| native | 15 | 0.471 | 0.004 | 37 | 1.164 | 0.011 |
| instrument | 7 | 0.22 | 0.002 | 80 | 2.502 | 0.024 |
| library | 1 | 0.031 | 0 | 2538 | 80.191 | 0.773 |
| unmapped | 0 | 0 | 0 | 1 | 0.031 | 0 |

Scan the full mapped stack for the following paths in order. Each sample enters the first matching row. “Other animator” covers remaining `characterAnimator.ts` calls. “Receivers” includes nested work beneath the decal receiver search.

| Path | S count | S MiB | S MiB per s | A count | A MiB | A MiB per s |
|---|---|---|---|---|---|---|
| driveClipGait | 913 | 28.635 | 0.273 | 2676 | 92.057 | 0.888 |
| play | 714 | 22.395 | 0.214 | 1181 | 40.506 | 0.391 |
| instantiate | 638 | 19.976 | 0.19 | 1125 | 35.306 | 0.34 |
| other animator | 735 | 25.836 | 0.246 | 18042 | 575.341 | 5.548 |
| receivers | 433 | 13.867 | 0.132 | 683 | 21.931 | 0.211 |
| runtime animation elsewhere | 293 | 9.181 | 0.088 | 3675 | 115.013 | 1.109 |
| remainder | 1866 | 59.414 | 0.567 | 54720 | 1720.905 | 16.595 |

### Leading individual stacks

Grouped by the entire recorded stack. Each trace below runs from allocation toward the caller, with one-based original line and column. Paths omit the Babylon core and client source prefixes. A native leaf can share an application caller with other stacks.

- **S · 448 samples · 14.081 MiB** `Animations/animatable.core.js:879:49 ← Animations/animationGroup.pure.js:517:5 ← Animations/animationGroup.pure.js:501:5 ← game/characterAnimator.ts:1268:11 ← game/characterAnimator.ts:1003:3 ← game/view.ts:4432:3 ← game/session.ts:5253:11 ← game/session.ts:5243:3 ← main.ts:423:11 ← Engines/abstractEngine.pure.js:471:5 ← Engines/abstractEngine.pure.js:1090:38`
- **S · 295 samples · 9.272 MiB** `Animations/animatable.core.js:879:49 ← Animations/animationGroup.pure.js:517:5 ← Animations/animationGroup.pure.js:501:5 ← game/characterAnimator.ts:1623:11 ← game/characterAnimator.ts:1003:3 ← game/view.ts:4432:3 ← game/session.ts:5253:11 ← game/session.ts:5243:3 ← main.ts:423:11 ← Engines/abstractEngine.pure.js:471:5 ← Engines/abstractEngine.pure.js:1090:38`
- **S · 287 samples · 8.985 MiB** `Animations/runtimeAnimation.js:90:5 ← Animations/animatable.core.js:879:49 ← Animations/animationGroup.pure.js:517:5 ← Animations/animationGroup.pure.js:501:5 ← game/characterAnimator.ts:1268:11 ← game/characterAnimator.ts:1003:3 ← game/view.ts:4432:3 ← game/session.ts:5253:11 ← game/session.ts:5243:3 ← main.ts:423:11 ← Engines/abstractEngine.pure.js:471:5 ← Engines/abstractEngine.pure.js:1090:38`
- **S · 278 samples · 8.703 MiB** `game/splatDecals.ts:555:11 ← game/splatDecals.ts:489:11 ← game/splatDecals.ts:432:11 ← game/splatDecals.ts:203:3 ← game/bloodVisuals.ts:290:11 ← game/bloodVisuals.ts:248:3 ← game/session.ts:3734:32 ← game/eventFx.ts:187:11 ← game/eventFx.ts:139:3 ← game/session.ts:5253:11 ← game/session.ts:5243:3 ← main.ts:423:11 ← Engines/abstractEngine.pure.js:471:5 ← Engines/abstractEngine.pure.js:1090:38`

- **A · 3,351 samples · 104.886 MiB** `game/splatDecals.ts:489:11 ← game/splatDecals.ts:432:11 ← game/splatDecals.ts:203:3 ← game/bloodVisuals.ts:290:11 ← game/bloodVisuals.ts:248:3 ← game/session.ts:3734:32 ← game/eventFx.ts:187:11 ← game/eventFx.ts:139:3 ← game/session.ts:5253:11 ← game/session.ts:5243:3 ← main.ts:423:11 ← Engines/abstractEngine.pure.js:471:5 ← Engines/abstractEngine.pure.js:1090:38`
- **A · 2,082 samples · 65.234 MiB** `game/guardUnderside.ts:28:17 ← game/guardUnderside.ts:122:15 ← game/guardUnderside.ts:124:52 ← from ← game/guardUnderside.ts:121:17 ← game/guardUnderside.ts:172:17 ← game/characterAnimator.ts:2469:11 ← game/characterAnimator.ts:2350:11 ← game/characterAnimator.ts:2286:11 ← game/characterAnimator.ts:2087:11 ← game/characterAnimator.ts:627:59 ← Misc/observable.pure.js:267:5 ← scene.pure.js:4316:5 ← scene.pure.js:4533:5 ← game/view.ts:7606:3 ← game/session.ts:5253:11 ← game/session.ts:5243:3 ← main.ts:423:11 ← Engines/abstractEngine.pure.js:471:5 ← Engines/abstractEngine.pure.js:1090:38`
- **A · 1,973 samples · 61.897 MiB** `game/guardUnderside.ts:28:17 ← game/guardUnderside.ts:122:15 ← game/guardUnderside.ts:124:52 ← from ← game/guardUnderside.ts:121:17 ← game/guardUnderside.ts:172:17 ← game/characterAnimator.ts:2469:11 ← game/characterAnimator.ts:2350:11 ← game/characterAnimator.ts:2286:11 ← game/characterAnimator.ts:627:59 ← Misc/observable.pure.js:267:5 ← scene.pure.js:4316:5 ← scene.pure.js:4533:5 ← game/view.ts:7606:3 ← game/session.ts:5253:11 ← game/session.ts:5243:3 ← main.ts:423:11 ← Engines/abstractEngine.pure.js:471:5 ← Engines/abstractEngine.pure.js:1090:38`
- **A · 1,739 samples · 54.452 MiB** `Animations/runtimeAnimation.js:365:5 ← Animations/runtimeAnimation.js:522:5 ← Animations/animatable.core.js:767:37 ← scene.pure.js:4316:5 ← scene.pure.js:4533:5 ← game/view.ts:7606:3 ← game/session.ts:5253:11 ← game/session.ts:5243:3 ← main.ts:423:11 ← Engines/abstractEngine.pure.js:471:5 ← Engines/abstractEngine.pure.js:1090:38`

| Run | Distinct stacks | Bundle frames | Missing | Any mapped | Mapped leaf | Any native | Unmapped JS | Unmapped JS MiB |
|---|---|---|---|---|---|---|---|---|
| S | 770 | 62341 | 0 | 5570 | 5282 | 1089 | 7 | 0.22 |
| A | 4061 | 1022243 | 0 | 81984 | 72815 | 16436 | 74 | 2.314 |

Bundle frames are occurrences across sampled call paths. The four coverage indicators following “Missing” count samples and may overlap. Native and optimized frames limit exact attribution. A source position often names the function declaration.

## Run controls and evidence

| Run | Start UTC | Versioned paths | Warm frame | Warm queues | Scene frames | Host ticks | Pending | Seat queue ranges | Max worker and page gaps ms |
|---|---|---|---|---|---|---|---|---|---|
| S | 03:37:28 | 381 | 528 | [0, 13] | 531–2084 | 8768–22599 | 0–2 | 0–30, 5–45 | 1004 / 3956 |
| A | 03:44:59 | 380 | 610 | [11, 10] | 623–2237 | 10002–23803 | 0–1 | 0–30, 5–30 | 986 / 4198 |

| Run | Recorder frames | Rows | C1 draws | C2 draws | C1 meshes | C2 meshes | Pending maximum range |
|---|---|---|---|---|---|---|---|
| S | 1601 | 230 | 361.9–444.3 | 510.4–610.3 | 361.4–469.2 | 581.3–699.4 | 5–60 |
| A | 1691 | 237 | 503.1–612.6 | 500.1–596 | 561.5–744.2 | 564.5–747.2 | 5–120 |

The recorder remained visible, at governor level 0 and two seats. Every per-second roster row reports 2 humans and 61 bots. Draw counts under suppression measure submissions seen by the engine. Recorder spans include setup and finalization outside the narrower trace window.

| Run | Page PID and TID | Begin µs | Stop µs | Majors | Minors | Other thread GCs | Trace high | Usable markers of total | Marker payload MiB |
|---|---|---|---|---|---|---|---|---|---|
| S | 142733 | 93686590487 | 93921822596 | 4 | 218 | 327 | 14.0% | 271 / 275 | 34.375 |
| A | 143148 | 94138061010 | 94373075168 | 3 | 228 | 322 | 14.8% | 274 / 276 | 34.500 |

The census ended before the excluded first camera trial. Its local combined log has SHA-256 `dc349fb03d7c9468d76462117c99170a654727f4a54987fa8b1cbd242ccc5288`. SHA-256 fingerprints of the other local captures follow. Raw profiles and recordings stay in scratch.

| Capture | SHA-256 |
|---|---|
| S · profile | `f576fc9654f64dbf059f4829b76b391304a614add7c9c6a7411b0ea8d53d2fe7` |
| S · recorder | `cf40bdbfe8ba2e357f7abc352ecba86306f2a5221f711a5f733a208324eaf911` |
| A · profile | `880ddb5b66aabf68545fc88c99c05f06401cf48ac90e36a733a83abf4ea87e75` |
| A · recorder | `cb04ed69a1c4132b75487049bd5c6e367cd26d34f3d313a5d46dec9911e14838` |

[Status](STATUS.md) · [Camera evidence](PHASE3-DEPTH.md) · [Earlier lifetime controls](PHASE2-RETURNS.md)
