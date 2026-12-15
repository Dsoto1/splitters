# Tile Trigger engineering and performance audit

**15 December 2026 · Independent review for the engineering leads · [Status](STATUS.md) · [Benchmark ledger](BENCHMARKS.md)**

## 1. Executive summary

**Protect authored work and the first visible character frame first. Repair measurement before choosing the next performance change.** Keep one authoritative world and one shared animation evaluation, with separate visibility and presentation for each seat. This design still has room to improve. The strongest measured optimization candidate is repeated work on unchanged character palettes. The critical performance question is how much time that work and individual render passes actually cost on target hardware.

| Decision | Evidence | What remains uncertain |
|---|---|---|
| P0 · Protect scenario saves and rule execution (E01–02) | The real Logic panel could create an 85-character duplicate or a 33rd action. Both saves and drafts succeeded, then failed to reopen. In a separate rule, 30 failed predicates could consume the allowance before the first true event. | Incidence in existing maps and how many users have recoverable earlier versions. |
| P0 · Require a valid first pose (A01–02) | With a fresh scene and a real load held pending, all four fresh bodies passed the visibility rule while still at bind. On the ready control, zero of four did. Both idle and jump, smooth and unsmoothed, were affected. A full two-seat browser run also caught eligible bind-like arms after the loading veil disappeared. | Which historical reports share that cause and what actually reached a player's pixels. |
| P0 · Correct hitch attribution (T01) | A timed 88 ms span was charged to a 16 ms interval. On the next frame a 90 ms interval and 5 ms of work implied 85 ms outside the game. The real end-to-start gap was 2 ms. | The original long stalls need event-aligned traces. |
| P1 · Measure delivery and preserve whole seat updates (N01–02) | 32 consecutive snapshots yielded two deliveries. Pairing each with seat state yielded 32 deliveries and zero reported merges. Browser bursts included snapshots produced over several seconds arriving in tens of milliseconds. | Exact cause of the original warning and the savings from safely combining complete pairs. |
| P1 · Qualify existing culling and measure shared palette reuse (A03, R01) | Over 46 Maple two-seat engine renders I counted 870 matrix computations for 504 distinct skeleton-frame pairs. Of 1,792 matching texture update calls, 816 repeated identical values on the same texture in one frame. | This was a draw-suppressed structural run. Some repeated work is intentional. Hardware sampling is required to value the remainder. |
| P1 · Track 96-slot tails separately (S01–04) | St. Jasper's clumped p95 was 17.41 ms with 56 of 900 ticks over budget. Frost Basin clumped p95 was 10.08 ms with 2 over. Two targeted lifecycle probes found accounting and movement defects. | One seed and a shared host cannot certify server capacity or identify a single cause for outliers. |

**Three goals need separate scorecards.** Measure sustained two-seat 60 Hz on specified capable devices, maintain single-view and online play, and qualify 96 combined participants under a simulation budget. Treat eventual four-seat support as a separate correctness and scale exercise. Keep populations, gameplay, input fidelity and content creation intact. This review makes no device-wide FPS forecast.

**How to read the audit.** Verified means a demonstrated code path or a reproducer with the limits stated. Measured means a count or timing in a specified run. Historical means supplied or previously reported. Proposals and research are unimplemented. P0 covers correctness and critical measurement failures, P1 high-value work, P2 architecture and scale, P3 research. S is a small change, M a bounded design and L a multi-step effort. Confidence applies to the finding, separately from the likely payoff. Sections 4–9 and 11 contain the finding records. Section 10 reports measurements. Sections 12–13 specify ownership, acceptance and work still needed.

## 2. Revision, coordination and architecture

The audit pins [main at 066948e49c04dbc02879c09ba0fcf03947039b7f](https://github.com/Dsoto1/splitters/tree/066948e49c04dbc02879c09ba0fcf03947039b7f) from 15 December 2026, 00:49 UTC, app 0.10.0. All unqualified locations refer to that revision. Short client paths start at `packages/client/src/`. Jasper is `maps/st_johns.json`. Backwoods Lodge is `maps/backwoods.json`.

I reviewed the coordination documents, claims and relevant history in `AGENTS.md`, `CLAUDE.md`, `HANDOFF.md`, `docs/QUEUE.md` and `docs/PROCESS.md`, the architecture and multiplayer direction, `SPLIT_SCREEN.md`, performance tools, memory, shadow, editor, crowd, warm-up and split reports and the newer branch-only notes. Main's last train merged flakes, minimap, content and notes. The minimap groundwork does not enable four seats. The [last notes snapshot reviewed](https://github.com/Dsoto1/splitters/blob/16ca1fde5c5c79bc444a8257ba386c172b9b8cd8/docs/QUEUE.md) lists the couch, hand-fix and pass-2 work under Ready to land, with the recorder waiting. It identifies 28451e718 as the green pass-2 revision and describes subsequent changes as documentation only.

| Read-only comparison | What it contributes | Review decision |
|---|---|---|
| `wip/notes-b` 16ca1fde | Lane B check sequence and remaining claims | Prefer this snapshot to stale “ready” text. Recheck before claiming files. |
| `wip/perf-bodies` daa2560, `perf-bodycull` 756f284 → `perf-pass-2` 5da96c2 | Candidate measurement, culling, perf tools, rejected experiments and hardware interpretation | The pass-2 branch carries culling forward. Review the existing implementation under R01. |
| `wip/perf-recorder` 47a6ac0 | Seat, camera, input, visibility, pose, long-task and backlog fields atop pass 2 | Keep. Extend measurement boundaries and distinguish paired traffic. No hardware benefit inferred from unit tests. |
| `wip/fix-bothands` 429ac0d | Pose-revision handling and overlay writes for hand alignment | Addresses a different defect. Use its regression tests before altering palette reuse. |
| `wip/split-screen-couch` f0dba81 and guest, picker and loadout stack | Shared session, seat, prediction and view ownership | Coordinate N01 and A05 with the split owner. Avoid independent edits to seat handling. |
| `wip/perf-viewcull` 063f2bc and `perf-lowreach` 8320573 | Previously shelved approaches | No blanket second attempt on present evidence. |

The owner authorized publishing documents on `wip/gpt-engine-audit`, branched from origin/main. Changes are limited to this audit directory and its HANDOFF entry. No production files, maps, content, other agents' branches, queue entries or landing locks were changed. No PR, check or merge was requested. Diagnostics ran separately from tracked source. Proposed assignments below are recommendations for the two leads.

### The frame's ownership

| Boundary | What happens once | What grows with seat count |
|---|---|---|
| Authoritative match | Shared TypeScript `Match.step`, Rapier world, Recast navigation, scenario rules and a 60 Hz clock. Offline and browser-hosted play use `simWorker.ts` and `MatchHost` by default. Dedicated-server tools use the same simulation. | Human input queues, protected movement detail, seat-private state, online encoding per guest. A second local player does not require a second world. |
| Transport | Public world snapshot every two ticks, binary local path when supported, ordered events and interpolation | Private seat state and acknowledgements. Pairing affects the cost of draining a burst. |
| Session | `GameSession.drawFrame` flushes transport, reconciles, computes the frame and calls one `GameView.render`. | Local input, prediction, viewmodel alignment, camera, HUD, minimap and seat state. A frame hitch can delay the consumer while the worker continues. |
| Presentation | One scene, common avatar lifecycle, animation scheduling, effects and candidate preparation | Per-camera visibility, projection, layers, material binding, target passes, skin preparation and submissions. Shared animation evaluation does not guarantee one final palette upload. |
| Creation and Story | Versioned declarative maps, semantic checks, common runtime and progression identifiers | Editor preview, undo, worker checks, play-test handoff. Runtime optimization data must be reproducible from final geometry for both built-in and custom maps. |

The architecture can support the objectives incrementally. The largest risks are ownership of the same work across frame, pass and life boundaries, and the accuracy of the counters used to judge changes. Four-player readiness should first mean four independent input and visibility contracts, then a separate performance target.

## 3. Existing optimizations and evidence to retain

| System | Already present | Implication |
|---|---|---|
| World | Opaque array-texture level merging, prop atlases, sector batching, instancing, index updates, breakable paths, projected-size LOD, hysteresis, plant chunks, frozen materials and parked-source exclusion | Measure avoided submissions and hidden area together. More merging can enlarge visible bounds. |
| View and quality | Real per-seat cameras and layer masks, shared Medium shadow cache, adjusted post-processing, split reach at 0.75, 0.25 starting governor for two seats, delayed recovery | Tests with the governor held at zero bypass adaptive behavior. A 0.75 reach setting is not a 25% frame saving. |
| Animation | Projected bands, independent time and frame gates, phase spreading, 30/20/15/10/5 Hz nominal stepped tiers, crowd reductions, interpolation, dormancy, cached hand detail and pooled bodies | Protect first life before increasing deferral. Count per-camera palette work independently. |
| Effects | Pooled visuals, event queue with 4 to 2 ms budget and 400 ms stale-distance logic, reduced-rate far work, merged splash events, transient light limits and decal management | Replaying stale effects can be expensive. Preserve nearby feedback, accessibility and gameplay-relevant visibility. |
| Simulation and network | Full and relaxed movement, capped catch-up, spatial grids, sight/path budgets, binary local snapshots, returned buffers, delayed corrections, interest-managed online deltas | Find tail causes per map and phase. Keep gameplay authority independent of viewport visibility. |
| Loading | Lazy chunks, persistent nav cache, scoped asset ownership, spawn prioritization, shader prewarm and scheduled late uploads | Track resources through match exit. `playing`, loading veil gone, animation clock started and shaders prewarmed are distinct milestones. |
| Creation | Incremental faces, terrain and placement, render gating, undo cap, background verification and reusable Test navigation | Fix concentrated full-array or full-panel costs first. |

The [branch's rejection log](https://github.com/Dsoto1/splitters/blob/47a6ac0868ab33afb8c1eedfde6c5f8d79ef6ac7/docs/perf/TRIED.md) matters. Its grid reduced only a portion of a camera walk. Freezing extra static meshes did not measurably improve the reported cases. A shorter Low reach saved only 0–5% of draws there. Two Medium shadow maps would trade coverage for detail without a demonstrated draw saving. Plane caching, tiny array churn and a handguard-key change lack profile support. A high DOM count that falls after collection is weak leak evidence. The live selector growth reported in E04 has a different mechanism. A 120-input plateau under severe starvation is a reason to time the delivery path before changing caps.

## 4. Instrumentation and interpretation

<a id="finding-t01"></a>

### T01 · A slow frame can be attributed to the wrong work

**High · P0 measurement prerequisite · verified · high confidence · medium effort**

[perfProbe.ts L151](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/perfProbe.ts#L151-L171) · [perfRecorder.ts L180](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/perfRecorder.ts#L180-L211)

`game/perfProbe.ts::beginFrame/endFrame` (151–171) emits a start-to-start interval at the end of the **current** frame. It pairs that interval with the current frame's JS, render, system counters and scene. `game/perfRecorder.ts::hitch` (180–211) subtracts that work from the interval and looks for browser events in a window ending at the time of recording. `game/session.ts::drawFrame` (5114–5120 and 5686–5695) also flushes buffered messages inside measured JS. The handler can accrue `msg` at 1645. Counting that span again can double-charge CPU time.

I drove the production probe with timestamps in Node, without a browser, simulation or messages. The last column applies the recorder's formula.

| Frame start → end, ms | Reported interval | JS + render | Inferred outside work |
|---|---:|---:|---:|
| 100 → 105 | Seed | 5 | — |
| 116 → 204 | 16 | 88 | 0 |
| 206 → 211 | **90** | **5** | **85** |
| 222 → 227 | 16 | 5 | 11 |

Only **2 ms** separated the 88 ms frame's end from the next start. The exported hitch would point at a different frame and suggest 85 ms elsewhere. The detector still counts a long interval. Long-run averages remain useful within sampling limits. Per-hitch attribution, especially claims of GC or GPU waiting, is unreliable. The same algorithm remains on recorder WIP at `47a6ac0`.

**Assignment.** Give frames a monotonic ID. Close interval i at start i+1 using the previous frame's spans and counts. Record exact boundaries, attribute asynchronous events by overlap, preserve separate end-to-start idle time, treat in-frame handlers as children and only sum disjoint intervals. Record missing time explicitly. Keep the final partial frame separate. Version the export and update `tools/perf/compare.mjs` with backward decoding. This enables causal trace correlation without changing rendering. Risk includes shifting HUD values by one frame. Verify the table above, a deliberate gap with cheap frames, a flush inside JS, visibility transitions and delayed observer callbacks. No overlap can produce negative idle or double charges.

<a id="finding-t02"></a>

### T02 · Restart boundaries and counter semantics

**High · P1 · verified on main, partial fix on WIP · high confidence · small to medium effort**

[perfProbe.ts](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/perfProbe.ts#L1-L75)

`perfProbe.use` on main retains the prior start when the last user releases the probe. A synthetic gap from 222 to 60,000 emitted 59,778 ms. The fixture did not toggle consumers. The off-to-on reset in `47a6ac0` is the right direction. Also test `last` since `endFrame` writes it only when dt is positive, `reset` leaves it intact and `PerfRecorder.noteFrame` consumes it independently of `frames`. A previous overlay-only sample must never seed a new recording. Preserve uninterrupted overlay consumers with per-recorder start IDs. Test pause, trace, F3 and record in every on/off order, match travel and return from background. Require that every exported frame starts within its own capture and the first incomplete interval is excluded.

| Counter | Definition and consequence |
|---|---|
| `frameSplit` in `perfOverlay.ts:56–77` | Characters includes avatar update plus animation and skin timing. Hands are a detail inside animation. Cull is a detail inside renderScene. Timers are elapsed CPU-side spans and can include driver waits. Render targets include depth/reflections. They are not exclusively shadows. |
| `GameView.perfCounts` in `view.ts:7414` | Characters counts animated avatars that lack the crowd-cull flag. It proves neither a submission nor pixel visibility. Meshes reads the scene active list after rendering. WIP adds camera fields. Keep alive, eligible, submitted and unique bodies distinct. |
| `instrumentRender` and `CharacterAnimator` | A prepare path may return early, force a measurement or interpolate a skipped step. Count actual clip advances, unique skeletons, matrix computations and texture updates separately. The animation observable starts before camera rendering. The bench's “shared” span begins later at before-render. |
| `client-perf.mjs::measureSeats` | Players is `view.avatars.size` at readout. Its “settled” log fires even when the polling deadline expired. Log requested slots, authoritative roster, active fighters, camera identities and convergence explicitly. Reject incomplete windows. |
| `watchMainThread` and long animation frames | `renderStart - startTime` measures the offset to the rendering phase, which includes animation callbacks. Browser entries arrive late and APIs vary. Record support flags and retain raw endpoints. Absent entries cannot prove idleness. |

**Assignment.** Extend the existing recorder effort with these explicit names and a sample lifecycle test. Keep fields append-only where compatible and preserve disabled-mode cost. Validate counts against engine hooks and an independent trace. Unavailable must differ from measured zero. Benefit is comparable captures across revisions. Risk is breaking comparison scripts or increasing instrumentation overhead.

<a id="finding-t03"></a>

### T03 · Camera two inherits camera one's triangles

**High · P1 · verified · high confidence · small effort**

[client-perf.mjs L563](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/tools/perf/client-perf.mjs#L563-L602)

`tools/perf/client-perf.mjs:563–602` reads `scene.getActiveIndices()/3` after each camera. Installed Babylon `scene.pure.js:1734,4551,4671` resets its counter once per scene frame. `Meshes/mesh.pure.js:1848,1896,1967` increments it as the scene draws. The second read includes the first. The recorder branch's tool retains this pattern. Its optional family census sums active submeshes, a useful estimate with different semantics from draw submissions.

**Assignment.** Capture the counter before and after each camera, subtract, and reconcile the sum with the frame including shared passes. Also report shared, camera and target draws separately with any residual. Diff synthetic scenes containing asymmetric geometry, identical cameras, reversed order, shadow-only and post-only cases. Each camera's attributed index delta must follow that camera after reversal. Treat indices/3 as an estimate for indexed triangle lists. Lines, nonindexed draws, instancing and pass boundaries need explicit checks. Benefit is accurate sizing of distant geometry and shadows. Risk is changing the definition behind existing historical comparisons.

## 5. Networking, local contention and reconciliation

<a id="finding-n01"></a>

### N01 · Second-seat state defeats snapshot coalescing

**High · P1 · verified control-flow defect · high confidence in mechanism, medium in frame impact · medium to large effort**

[matchHost.ts L411](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/matchHost.ts#L411-L417) · [localTransport.ts L398](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/localTransport.ts#L398-L419) · [seatPlayer.ts L339](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/seatPlayer.ts#L339-L369)

`game/matchHost.ts:411–417,1321–1335` posts the shared snapshot then a separate `seats` message for each snapshot while there are extra seats. `LocalTransport.receive` (398–419) passes both binary-decoded snapshots and local object messages through `SnapshotCoalescer.push`. Every non-snapshot flushes the pending snapshot to preserve order. That includes every `seats` message. A marker task can remain queued and yet the page must apply the entire burst. `SeatPlayer.pair` (339–369) intentionally requires matching ticks.

I fed identical 32-snapshot bursts into the actual coalescer, holding its marker in a queue until the end. Seat payloads were empty for this routing check. No renderer ran.

| Ordered input | Delivered snapshots | Delivered seat messages | merged / most / late |
|---|---:|---:|---|
| Snapshots alone | 2 | 0 | 31 / 31 / 1 |
| Each followed by its seat message | 32 | 32 | 0 / 0 / 0 |

A zero backlog reading can therefore conceal the precise overload one wants to measure in split screen. The 31-warning is unlikely during an uninterrupted paired sequence. Establish seat count and transition timing before connecting it to split play.

**Assignment.** Coalesce coherent same-tick local bundles with the transport owner. Keep the newest full public plus private seat states and per-seat acknowledgements together. Preserve ordered nonvisual events, scenario changes, interest holds, inventory/death transitions and control barriers. Decode ownership matters because reusable ring objects cannot be retained indefinitely. Never simply discard or reorder a private half. Start with a trace replay and an invariant test before changing dispatch. Measure deliveries, oldest age, application CPU and corrections for both seats with 1/2 and prospective 4 seats at 1, 2, 30, 31 and 120 packets, mixed binary/fallback, rider transitions, join/leave, map change and missing halves. Require exact semantic parity and bounded applications per burst. Risk is a visible prediction or lifecycle divergence. Benefit is avoiding repeated state application under load.

<a id="finding-n02"></a>

### N02 · The one-second warning measures quantity

**Medium · P1 · verified ambiguity, original cause unresolved · high confidence · small effort for diagnostics**

[snapshotMerge.ts](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/snapshotMerge.ts#L1)

`snapshotMerge.ts::push/flush` immediately delivers the first snapshot and schedules a timer. It merges what follows until the timer, a control message or a frame flush. At 60 ticks/s and one snapshot per two ticks, the warning prints 31/30 rounded to one decimal. It counts the held messages, including the survivor, once per warning lifetime of the coalescer. In the synthetic burst the exact warning appeared in **under 5 ms** of elapsed time including logging. The second output had ack 31, all 31 held spawn events and the most recent visual event. Old cosmetic events in the held batch were filtered at the threshold. This experiment tests interpretation only.

A blocked consumer, delayed timer, task selection across message sources, background throttling or catch-up can contribute. Worker starvation alone usually produces **fewer** snapshots. `MatchHost` caps visible catch-up at four ticks per wake and drops excess debt. A single ordinary wake cannot emit 31 snapshots. The WIP account of a 1,452.6 ms Jasper frame explicitly places the owner's console warning on another load. Even on the same load, reduced sampled heap before a hitch would not date a collection. The warning concerns the local transport and provides no evidence of an Internet outage.

**Assignment.** Extend the recorder with low-overhead sampled tick IDs, common-clock enqueue/receive/flush/reconcile/present times, first/last ticks, reason for flush, worker wake gaps, dropped ticks, per-seat pending depth and ack age. Correlate with Long Tasks, visibility, GC, decode, shader and upload slices. Separate a regular sender plus rising transport age from gaps at source, and both from small transport age plus long apply time. Verify with an isolated worker pause, consumer pause, timer delay and background/resume. Preserve a zero-cost disabled path and bound traces. Risks are observer overhead and unsynchronized clocks. Use time-origin-normalized stamps and document precision.

### Transport choices worth keeping

- `prediction.ts:118,614,1089` caps the client's pending history at 120. `shared/src/sim/match.ts:154–167,2532,3817` caps the server queue at 32 and consumes at most two inputs per tick. Those quantities are different from merged snapshots. `session.ts:3367` and `seatPlayer.ts:367` defer most corrections to the frame, with immediate exceptions for life transitions and predicted vehicles. Retain those exceptions. Test loss, jitter, reordered acknowledgements, holds, reconnect and host migration with correction magnitude, age and event order together.
- A dedicated simulation worker avoids ordinary render-loop coupling. Binary buffers transfer and return in batches. Ring commit occurs on delivery. Main-thread fallback before welcome preserves availability but changes scheduling. Online guest deltas and compression serve a different bandwidth constraint. The 96-bot codec experiment below supports keeping both paths.

## 6. Character animation and first-life failures

### A controlled reproduction with the shipped rig

**The first animation step can be skipped for an entire batch of freshly built bodies while the game counts successful poses.** A controlled test reproduced the reported state on the pinned code, including a positive bind reading with finite matrices. This demonstrates a sufficient mechanism. Which of the 20 retained reports correspond to that mechanism, and how many reached an unobscured player view, remain open.

The isolated Vitest harness used Node 24.22.3, Babylon 9.32.0 NullEngine, the real `CharacterLibrary`, `CharacterAnimator`, `PoseWatch` and the shipped `rig.glb`, `meshy_dale.glb` and `shooter_clips.glb`. It constructed four first-life `core.dale` instances concurrently from disk, without equipment. All shared the same view at approximately 80 m. Fixed animation demand deliberately varied independently of mesh LOD. In column order the cases were jump/full, jump/smoothed, idle/full and idle/smoothed. The two step inputs used `animStepByShare(0.2)` and `animStepByShare(0.02)`. The scheduler advanced by 20 synthetic ms per frame with slot phases `(i × 37) % 100`, Babylon used its constant 16 ms delta, and the watcher sampled before rendering every 13 frames. The harness reproduced the visibility rule using the character root. It bypassed GameView's production build queue, loading screen, networking, materials on a real GPU and visibility from other objects.

| Scene condition, 87 frames each | Bind reports | First enabled frame, zero-based | First frame with a non-bind arm palette |
|---|---:|---|---|
| No pending data | 0/4 | 0, 3, 0, 1 | 0, 3, 0, 1 |
| One pending marker on a new scene through frame 59 | 4/4 | 0, 3, 0, 1 | 60, 64, 60, 62 |
| Real extra Babylon container load held in flight through frame 59 | 4/4 | 0, 3, 0, 1 | 60, 64, 60, 62 |
| Clock started before the marker was added | 0/4 | 0, 3, 0, 1 | 0, 3, 0, 1 |
| Ready scene, two coincident cameras | 0/4 | 0, 3, 0, 1 | 0, 3, 0, 1 |

Each warning came after 39 scene frames and 780 synthetic ms. The synchronous test deliberately deferred completion of the extra load until frame 60. These durations are fixture inputs and consequences of the sampling interval. They do not estimate load times or incident frequency. Both controls and the invalid-matrix check completed, six diagnostic cases in all. The [benchmark ledger](BENCHMARKS.md) gives the procedure and per-body traces from a temporary Vitest project. The assertions pin the observed faults for diagnosis and should be inverted in a future repair test.

<a id="finding-a01"></a>

### A01 · A scheduled pose opens the visibility gate before the clips have run

**P0 · High severity · M · Verified mechanism, high confidence. Medium confidence for historical attribution.**

[characterAnimator.ts L662](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/characterAnimator.ts#L662-L680) · [view.ts L4612](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/view.ts#L4612-L4655) · [characterAnimator.ts L2015](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/characterAnimator.ts#L2015-L2028)

- **Evidence and cause.** In `packages/client/src/game/characterAnimator.ts:662–680`, `stepAt` sets `posed` on an awake due frame. `view.ts:4612–4655` can enable the body before `update` or any scene animation. Babylon's `Loading/sceneLoader.js:579–600` holds pending tokens during asset loads. In `Animations/animatable.core.js:795–826`, an unstarted animation clock with outstanding data exits before processing clips. Yet `scene.pure.js:4346–4347` dispatches the after-animation observer. `CharacterAnimator.afterAnimations:2015–2028` increments `poseCount` even when there were no clip writes. At frame 59 the smoothed airborne body had `posed=true`, 15 counted poses, `jump_air:1.00`, `aim_upper:0.00`, open gate, 65 bones, the far mesh sharing the same skeleton, `skinnedAgo=0` and finite arm and leg palettes still at bind. No dormancy, pool, death or frozen state was needed.
- **Why these clues cluster.** Spawn initializes `grounded=false` in `packages/shared/src/sim/match.ts:8211`. The wait/countdown path at 2552–2572 processes queued inputs and spawns. Snapshots at 8849, `interpolation.ts:260` and `view.ts:4655` can therefore select airborne before ordinary movement. The constructor initially masks jump to legs, then `maskLegs(this.armed)` at 955–977 removes that restriction when unarmed. The aim layer drops to zero at 1079. `setAvatarWeapon` at `view.ts:5302–5321,5424–5439` is asynchronous. A missing model need not mean a missing loadout. The successful ready controls and failed idle and unsmoothed cases weigh against a broken jump clip, permanent mask or smoothing alone.
- **Recovery.** The wrapper at 616–636 and `blendSkin` at 721–754 can accept an unevaluated palette into history. At frame 63 of the loader case the arm joint had moved but the smoothed palette was still at bind. The first valid sample blended from the old record at weight zero. Frame 64 left bind. This accounts for the observed extension in the test.
- **Proposed change and benefit.** Evaluate the public Babylon `Scene.resetLastAnimationTimeFrame()` startup hook (`scene.pure.js:2203`) immediately before the first intended animation tick under pending loads. Verify effects on other scene clocks. Independently make readiness belong to the current body life, with a successful relevant clip write or an intentional fallback pose followed by final joint work. Seed both history slots from that first valid pose. Keep a visible stand-in until ready, and bound any fallback. Do not wait for a draw that the gate itself prevents. A scene-wide “evaluated” flag cannot prove this body's tracks ran.
- **Dependencies, risks and acceptance.** Coordinate `view.ts` and animator changes with lane B and A02. Avoid invisible opponents, held poses on legitimate static rigs, doubled updates, altered overlay timing and stale pooled history. Replay the fixture with zero eligible bind draws, then instrument cold starts and late joins on Maple Court and Backwoods Lodge, solo and two seats. Include first life, dormant wake, reuse, delayed equipment, smooth on/off, multiple slots and real scene load tokens. Check the first unobscured presentation against a capture. If a failure begins after the scene clock has started and positive-weight arm tracks demonstrably wrote, investigate retargeting, parked animatables, per-mesh palettes and upload order for that case.

<a id="finding-a02"></a>

### A02 · The pose watcher can misclassify a body or sample the wrong presentation

**P0 · High diagnostic impact · S–M · Verified limitations, high confidence.**

[poseCheck.ts L91](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/poseCheck.ts#L91-L137) · [view.ts L4828](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/view.ts#L4828-L4869)

- **Evidence and cause.** `session.ts:5580,5682–5692` updates avatars before drawing. `view.ts:4784–4786,4828–4869` samples the current active camera's frustum and enabled flags, calls `getLOD` on the first eligible mesh and reads CPU matrices from earlier work. The match can already draw underneath the loading screen (`session.ts:4099–4129`). `poseCheck.ts:91–137` counts elapsed scene frames between intermittent samples. Neither actual submission, uninterrupted visibility, the seat that saw it, occlusion nor the loading veil is established. `characterAnimator.ts:2085–2138` accepts any matching skeleton, with different matrix sources for initial-skin mode between the detector and details. `skinnedAgo` subtracts render IDs, which can advance multiple times a frame. The diagnostic test also confirmed `rigidAlike` at 182–190 returns true for both all-zero and all-NaN matrices. Neither pathology was needed for A01.
- **Proposal and benefit.** Extend the existing watcher and lane B recorder. Separate invalid, uninitialized, rigid-like and valid moving palettes. Record per-life schedule, positive-weight writes to sampled joints, final pose, blend source generations, actual selected mesh and palette bind at submission. Tag seat, pass, scene frame, pending count, loading veil and match phase. Keep a bounded diagnostic ring without player names. Retain pre-play evidence separately so hidden startup reports cannot exhaust the eight-per-match limit before play.
- **Dependencies, risks and acceptance.** Hook only sampled bodies in diagnostic mode. Avoid synchronous GPU readback or an extra `prepare` that changes what is being tested. Verify invalid fixtures, a hidden loading scene, seat-two-only visibility, multiple skeletons, context restore and genuine visible bind frames against frame captures. A rendered submission is still distinct from visible pixels. The added report counting in `wip/perf-recorder` alone cannot resolve this distinction.

<a id="finding-a03"></a>

### A03 · Matrix work repeats across cameras even when clips run once

**P1 · High potential impact · M–L · Verified duplication, high confidence. Hardware savings unmeasured.**

[characterAnimator.ts L616](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/characterAnimator.ts#L616-L636) · [characterAnimator.ts L721](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/characterAnimator.ts#L721-L754)

- **Evidence and cause.** On the ready fixture, frames 4–59 inclusive, the single camera made 224 wrapper calls and 140 native `_computeTransformMatrices` calls. Two coincident cameras made 448 and 280 respectively. This is a duplication probe only. Babylon `scene.pure.js:3912,4003–4009,4110` resets active skeletons and advances render IDs per camera. `Bones/skeleton.js:465–550` guards by render ID and reads linked nodes. The game also keys interpolation by render ID. The native prepare path can update a matrix texture and `blendSkin` can update it again. GPU uploads and shadow duplication were not counted here. `view.ts:7632–7638` counts the timed path, excluding skipped-frame interpolation at `characterAnimator.ts:619–623`. These counters cannot stand in for distinct bodies, native computes or uploads.
- **Proposal and benefit.** Count each of those events separately. For unchanged shared world bodies, reuse one final presentation palette across eligible views and passes per scene frame. Include pose revision and interpolation time in validity. A skipped clip frame can still need a fresh interpolated presentation. Preserve explicit `prepare(true)` reads, per-mesh initial skins, first-person overrides, context restoration, ragdolls and mid-frame mutations. This complements per-camera culling for bodies visible to both seats.
- **Dependencies, risks and acceptance.** After A01, coordinate with `wip/fix-bothands` and `wip/perf-bodycull`. A blind frame-ID shortcut risks stale hands, shadow divergence and missed uploads. Require matching palette hashes and hand alignment across camera order, scope transitions, split, shadows and forced reads. Require one final computation/upload per unchanged eligible palette where applicable, with exceptions counted and real-hardware timing before rollout.

<a id="finding-a04"></a>

### A04 · Long frames can release an entire body-build queue

**P1 · High hitch risk · M · Verified policy, medium confidence in field impact.**

[view.ts L1453](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/view.ts#L1453-L1468)

- **Evidence and cause.** `view.ts:541,1453–1468` admits one turn below 250 ms, then `floor(dt / 16)` turns, regardless of why the frame was slow. At 249/250/1000 ms this allows 1/15/62 pending jobs subject to queue depth. `content/characters.ts:326–330` awaits this turn after preload. The counter records permissions before the asynchronously resumed work. Zero permits on one frame cannot rule out earlier builds. This is a potential second spike, distinct from proving the source of a particular stall.
- **Proposal and benefit.** Track queue depth, request age, admission, completion and measured CPU stages separately. Bound catch-up during play and prioritize the local body and visible spawns with aging. Keep load-screen throughput independently configurable. Preserve existing phased animation, one torso measurement per frame, two spares per look and a total pool of 16–32 (`animLod.ts`, `bodyPool.ts`, `view.ts:5676–5706`).
- **Dependencies, risks and acceptance.** Coordinate with the warm-up and recorder owners. Test 24/64/96 first-life queues, simultaneous respawns, cold versus cached assets, 249/250/1000 ms injected gaps and background resume. Check bounded admissions, no starvation, no lost placeholders, disposal on exit, time to first usable body and p99 frame time. Avoid lengthening the start gate or hiding a backlog.

<a id="finding-a05"></a>

### A05 · A near camera and a different scoped camera can overstate animation demand

**P2 · Medium severity · M · Verified formula, medium confidence in savings.**

[view.ts L4342](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/view.ts#L4342-L4373)

- **Evidence and cause.** `view.ts:4342–4373,4617–4621` combines the shortest horizontal distance and narrowest FOV independently. The crowd path starts above 24 poses. With the governor held at zero, `ragdollBudget.ts:60` gives shares of 0.056 and 0.044 for 20 m at 1.35 rad and 100 m at 0.4 rad. Combining 20 m with 0.4 rad yields 0.222, crossing the protected full-detail threshold of 0.14. That can force full work for a size neither seat sees. `characterAnimator.ts:2349–2368,2963–2983` already reuses coarse arm and finger solutions, with periodic full refresh. The held-model fixes in `wip/fix-bothands` address transition history and overlay writes separately.
- **Proposal and benefit.** Compare the maximum of actual per-seat projected shares over eligible cameras, conservatively including near-edge cases. Retain shared evaluation and hysteresis. Keep shadow coverage independent. Reuse visibility from lane B where possible.
- **Dependencies, risks and acceptance.** With A03 counters, measure band transitions, full grip counts and CPU in separated views with independent zoom, elevation, camera swaps and an opponent behind the nearer player. No visible LOD oscillation, aim or finger detachment, reduced responsiveness or extra per-seat evaluations.

<a id="finding-a06"></a>

### A06 · Distant animation textures warrant a bounded experiment

**P3 · Low urgency · L · Research, low confidence in net benefit.**

[PERF_96.md L713](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/docs/PERF_96.md#L713)

- **Evidence and hypothesis.** `docs/PERF_96.md:713` leaves this open. Babylon 9.32's `BakedVertexAnimation/vertexAnimationBaker.js` stores 16 components per bone plus a sentinel matrix each frame. For 65 bones and 60 frames one clip needs 253,440 bytes at FP32 or half that at FP16, before additional rigs, transitions and texture overhead. `characters.ts:595–617` retargets to transform nodes with body-specific hip corrections. Direct baking of a skeleton alone may omit these drives. Distinct geometry and materials still need separate draws.
- **Proposal and benefit.** Only if A03/A05 leave significant distant costs, sample final retargeted palettes offline for one common compatible rig and a small locomotion set. Test per-instance phase against current stepped animation. Estimate actual compatible population first. Keep live evaluation for scoped or nearby characters, unique actions, dynamic grips, equipment changes and deaths.
- **Dependencies, risks and acceptance.** Check WebGL2/WebGPU texture capabilities and fallback, memory and downloads, silhouettes, gear, shadows and transitions. Reject if the resident cost, visual artifacts or incompatibility outweigh measured CPU/GPU gains. No new content or runtime path is needed for this audit.

## 7. Simulation, physics and AI

Source review on `066948e`. Paths here start at `packages/shared/src/` unless qualified. The two lifecycle probes below used Node 24.22.3, actual Rapier and navigation, Riot Junction, normal bots, TDM, unlimited time and score, seed 42. They directly exercise internal match methods in a disposable process. These are isolated state-transition tests, without a live network or UI.

**Keep the existing deterministic controls.** `sim/match.ts` runs bots before movers, actor inputs, vehicles, projectiles, scenario and history. Above 40 living bots the nominal full decision cadence becomes 20 Hz, with steering or coasting between decisions. `bots/sight.ts::SightCache` already shares symmetric eye queries for up to six ticks with 0.6 m of slack and invalidates on structure changes. `sim/physics.ts::moveCharacter` already accepts a terrain height function. Eligible grounded bots beyond 45 m of every observer can skip alternate moves. Watchers, parkour, traversal and special terrain have exceptions. `stepMounts` staggers distant empty vehicle work and suspension sampling after the 96-ray threshold. `sim/mapNav.ts:236–276` already isolates jump-link probes in their own physics world, confirmed by QUEUE’s Dec 13 landing despite the earlier pending decision. Preserve cold and cached match equivalence.

<a id="finding-s01"></a>

### S01 · Dead bots count against the live decision budget

**Medium · P1 · verified accounting, unmeasured gameplay impact · high confidence · medium effort**

[match.ts L2831](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/sim/match.ts#L2831-L2955)

`sim/match.ts::runBots` (2831–55, 2871–72, 2943–55) sets the soft cap to ceil(living thinkers / 3) + 6 in big battles. Dead bots stay in `actors()`, cannot coast (`coastBot`, 3257) or steer here, and run `bots/brain.ts::think` (1616–32) every tick. Their cleanup returns a neutral input but still increments both `thoughts` and `botThink`. With 60 alive among 96, the nominal cap is 26 while 36 death paths alone count toward it. Loop order, previous deferrals and mandatory decisions determine which living bots actually wait.

**Observed.** After 60 steps with 96 bots I invoked the game’s death path for 36 and wrapped the brains to count calls. On tick 61 there were 36 dead calls and 20 live calls. There were **zero** deferred entries that tick. The accounting problem is real. This run provides no evidence of live starvation.

Split live, dead and dormant counters first. Test charging only live full decisions against the cap. Preserve claim release, sequence numbers, respawn and class selection. This makes decision rates interpretable and removes a source of unrelated deferrals, but may raise CPU cost and change outcomes. With the bot owner, compare 39/40/41 living and 96-slot respawn waves over seeds 41–45. Require no dead charge, correct lifecycle transitions, bounded live decision age and unchanged existing behavior and tick gates.

<a id="finding-s02"></a>

### S02 · Skipped movement can cross a life boundary

**Medium · P1 · reproduced lifecycle defect · high confidence in path, unknown frequency · small effort**

[match.ts L3952](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/sim/match.ts#L3952-L3986) · [match.ts L8211](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/sim/match.ts#L8211-L8230)

In `sim/match.ts::applyInputs` (3842–46, 3952–58, 3986), a far bot sets `moveOwed` to cover two ticks on its next move. If it dies later that tick, dead inputs skip movement. Neither `kill` (7777) nor `spawn` (8156, 8211–30) clears the flag. The first ordinary move after respawn can therefore pass twice the tick duration to `stepMovement` even at full detail. **Observed.** Two independent 48-bot matches reached a naturally owed movement at tick 6, slot 0. I invoked kill and immediate respawn, made that slot a full-detail watcher, and applied one forward input. The debt survived. From z = 164, the unchanged instance reached 164.168 m. A diagnostic control clearing only the in-memory flag before that input reached 164.084 m. This isolates a lifecycle issue, without establishing its incidence after normal timed respawns. Reset the debt at life boundaries and add the timed case. Require one tick after spawning and two on a valid uninterrupted far pair. Check slot takeover, freeze and vehicle transitions separately. Coordinate with lane A’s match fixes. This protects state continuity and may shift deterministic bot baselines.

<a id="finding-s03"></a>

### S03 · Separate tick cost from benchmark overhead

**Medium · P1 · verified measurement limits · high confidence · small effort**

[bench.ts L185](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/server/src/tools/bench.ts#L185-L244)

`packages/server/src/tools/bench.ts::benchMap` (185–244, 281–97) ends wall timing before optional deflate, behavior sampling and event accounting. The process CPU readings include those steps, then scale every wall lap by one global ratio. `reportSpikes` (327–39) charges the entire GC duration for any overlap. In `Match.step` (2598–2605), “projectiles” also covers drops, bullets, zones, boxes, statuses and ice. `--viewers` changes both snapshot load and which bots move at full detail.

Retain raw wall p95/p99, bracket CPU consistently, clip GC intersections and separate observer slots from encoded clients. Replay identical seeds and verify unchanged event sequences, charge a synthetic crossing GC only for its overlap and check wire-on/off accounting. Keep the five-seed `clumpPerf.test.ts` CPU ratio below 1.35 and its sight and behavior checks. Add absolute tails on a stable runner since both sides can slow equally. Separate tool ownership avoids gameplay conflicts. Keep old and new metrics side by side during migration.

<a id="finding-s04"></a>

### S04 · Locate expensive simulation outliers before changing cadence

**Medium · P2 · conditional opportunity · medium confidence · medium effort**

[brain.ts L6627](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/bots/brain.ts#L6627-L6644)

`bots/brain.ts::followPathNow` (6627–44) can bypass the 24-search and two-long-search admission limits for missing or invalidated routes. `nav/index.ts::beginTick` also budgets 400 fit calls. `Match.stepProjectiles` (5138, 5176) repeatedly materializes `actors()` (1696, 1866). Count mandatory replans, actual searches, fit calls, actor arrays and candidate visits on slow ticks. If actor scans dominate, test a stable, phase-local actor list invalidated on membership changes. Keep live state and iteration order. If navigation dominates, stagger only discretionary work. Stale collision candidates and route starvation are the risks. Verify identical ordered outcomes for pure reuse and compare route progress, stuck rates and p99 during simultaneous spawns, changing obstacles and the separate eight-vehicle `drivePerf.test.ts` scenario. Retain gameplay simulation for off-camera actors.

## 8. Renderer, GPU and asset management

<a id="finding-r01"></a>

### R01 · Qualify per-camera exclusion before expanding the visibility system

**High · P1 · verified main/WIP difference · high confidence in mechanism, medium in payoff · medium effort**

[meshSelection.ts](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/meshSelection.ts#L1)

`game/meshSelection.ts::selectLiveCandidates` already builds a once-per-scene-frame list, skipping disabled nodes, frozen layer-zero proxies and parked sources. Babylon still performs per-camera activation, LOD, world matrices and dispatch. `GameView.updateAvatars` uses shared visibility and crowd rules. Skinned meshes with forced activation can survive for a camera that cannot see them. The second camera can cost more than simple pixel area predicts. `viewsProbe.ts` limits the wide horizontal projection using a 21:9 reference. Per-seat HUDs, layer masks, own body exclusions and camera-specific lamps also change the workload.

**Independent review.** At `756f284`, `BodyCull` measures bind bounds, enlarges them for motion, registers eligible bodies once and tests the farthest box corner against each frustum. The WIP caches owner lookups per frame and compacts a second list when any registered body is out. This is a reasonable conservative step. It still scans the candidate list, does ancestor searches and is deliberately selective. Own seats, riders and special states have exemptions. Guns and shadow casters retain separate rules. Its counter of excluded meshes is not eliminated draw time. Its evidence of about nine to one out-of-view body draws on Maple and ten paired edge pictures supports proceeding to validation. The branch report also records St. Jasper's settling failures with the switch on and off. Those attempts are inconclusive.

**Assignment.** Lane B should finish its own comparison using the same merged binary with and without `?perfoff=bodycull`. Include unique skeleton computations, identical palette uploads, candidate scans and actual draws by pass. Check all playable rigs against pose envelopes, near/far swaps, extreme scale, crouch, prone, jumping, ladders, dangling equipment, reflections, shadow-only bodies, riders, ragdolls, scopes and reversed camera order. Require zero newly missing visible pixels in deterministic paired frames and no new bind or late-delivery incidents. Profile marking plus compaction overhead in nearly identical views. Benefit is less activation and submission for unseen bodies. Risks include clipped limbs, asymmetric enemies and stale camera planes. Use A01–A03 and T03 as controls when interpreting the results. A second implementation of the same branch would add merge risk.

<a id="finding-r02"></a>

### R02 · Restrict static candidates by conservative room connectivity

**Medium · P2 · source-supported hypothesis · medium confidence · large effort**

[levelMerge.ts](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/levelMerge.ts#L1)

`client/src/levelMerge.ts::planLayers/mergeGeometry/mergeLevel` consolidates opaque non-glowing styles with array textures and spatial chunks. `game/propBatches.ts::update` uses sectors, breakable groups, LOD and fades. `propMerge.ts` changes indices for selected copies. `scenarioVisuals.ts::instanceRigidParts` instances repeated door shapes. These are valuable. Larger joins can keep geometry behind walls live. A uniform grid alone was already tested. A hidden-room test should target what frustum and distance tests cannot prove.

**Assignment.** First replay occupied-camera paths over a build-time or editor-worker sidecar built from resolved floors, ceiling spans, solid partitions and openings. Use the existing indoor geometry information in `shared/src/map/indoors.ts` as input, never as proof of occlusion. Keep multi-room clusters in every intersected cell. Precompute a conservative visibility superset with doors open, glass transparent and passable or destructible walls open. Preserve sight through stairs, tunnels, windows, elevated views and dynamic holes. Unknown topology, missing metadata, stale keys or a camera outside the graph admit candidates. Use a bitset per seat, their union for shared work, and independent shadow/reflection sets. Start with counting only, without culling. A content hash plus builder version makes this usable by custom maps without a format migration. Avoid synchronous GPU occlusion readback.

**Acceptance.** Compare to unfiltered per-pass submissions, rendered object IDs and image differences on indoor routes, open arenas and a mixed campus. Measure construction, storage, switch latency and CPU overhead with one, two and simulated four candidate sets. Proceed only with zero false exclusions and lower total cost in repeatable indoor paths. Do not change authoritative LOS, sound, collision, AI or interest rules. Dependencies include geometry compilation, E06 and the view owner's extension point. Risk is expensive invalidation and visible holes after destructible changes.

<a id="finding-r03"></a>

### R03 · Identify the limiting resource before extending adaptive quality

**High · P1 instrumentation, P2 policy · source verified, GPU contribution unknown · medium to large effort**

[frameGovernor.ts](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/frameGovernor.ts#L1)

`graphicsSettings.ts::renderRatio` makes Auto a DPR cap of 1.25. Sharp is 1, Performance 0.75 and Native the device ratio. `frameGovernor.ts` has a separate lateness controller with 500 ms windows, a 1.2× threshold, two slow windows, eased quarter steps and 4–32 second recovery. It ignores intervals above 250 ms. Automation normally holds zero. The branch's historical M1 analysis reports level 1 throughout, so more aggressive starting levels cannot cure that steady workload. The historical split scene CPU span alone exceeds the entire 16.67 ms target. Driver synchronization can inflate it. The ratio of scene time to draw count does not predict the marginal saving of a draw.

**Assignment.** Add a bounded nonblocking GPU query ring around nonoverlapping work, beginning with whole frames. On WebGL2 check `EXT_disjoint_timer_query_webgl2`, poll availability later, discard disjoint/context-loss epochs and report sample age, coverage and units. On WebGPU require optional timestamp support and async readback. Keep unsupported samples null. Pair fixed cameras and simulation replay at Sharp, Performance and actual Auto with the same aspect, policies and post stack. Record target dimensions and pixel count. Use a no-query control. GPU time scaling with pixels supports a fill-cost diagnosis. Similar GPU time across resolutions plus high submission or matrix cost favors CPU/geometry experiments. A reduction in wall time alone is ambiguous. Never introduce a synchronous finish.

**Policy after evidence.** Keep existing governor hysteresis. Protect nearby opponents, sight accuracy, hits and one-shot effects. Allocate optional animation work from measured cost and actual per-seat significance. Under measured pixel pressure only, test slow scale changes with a floor and cooldown in an owner-approved mode. Freeze decisions during startup, backgrounding, pauses, tab restoration and shader warm-up. Keep user-selected fixed scales deterministic. Log why each adjustment was made. Test for render-target churn, oscillation, HUD sharpness and visibility equality. Dependencies are T01/T03, consent for presentation changes, scene resize and post owners. Benefit is applying the right control to each hardware class.

<a id="finding-r04"></a>

### R04 · Measure pass cost under effects and shadow pressure

**Medium · P2 · verified architecture, conditional optimization · medium confidence · medium effort**

[atmosphere.ts](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/atmosphere.ts#L1)

- `game/atmosphere.ts::setCameras/seatCascades` has three distinct cases. Low returns before the ordinary shadow pipeline. Medium grows one shared box and caches eligible static depth. High currently uses three 2048 cascades with separate additional camera generators. The extra seat's generator lacks the first map's static cache. Earlier figures describing High shadows on camera one only are revision-specific. For split, AO is detached, bloom weight halved and FXAA used in place of multisampling in that pipeline. `GameView.laySeats` suppresses the single-view heat haze pass. `HeatHaze.attach` constructs a full-size post-process when needed. Inspect actual targets and draws, including depth, reflections and lamp masks.
- `game/clusteredLights.ts` patches Babylon mask update, light proxy and viewport binding. `FlashLights` and `GlowLights` share finite mask space. Spatial material freezing, GL state caching and atlas batching already reduce work. Track new shader variants, first-bind stalls, material changes, draw calls and texture bytes by pass before combining more materials. Keep the dark-band regression test.
- `eventFx.ts`, `godotVfx.ts::update`, `splatDecals.ts::Splats` and `frameGovernor.ts` already queue event work, stride distant updates, bound decal work and simplify distant bursts. Color blending and depth coverage still matter. One translucent cloud may shade more pixels than many opaque submissions. Count overlapping transparent coverage with a diagnostic offscreen pass or a GPU capture. Compare identical smoke, weather, fire, decals and simultaneous deaths, including both seats looking through the same area.

**Assignment.** Separate pass counters from CPU and GPU time. Start with diagnostic builds toggling one of `shadowcache`, `casterlist`, `fxstride`, `farblast` or `heathaze` where the pass is active. If High's extra shadow submissions dominate, test bounded static reuse per additional seat against its memory cost. If translucent fill dominates, test depth-aware composition only for eligible soft cosmetic particles. Preserve gameplay concealment and near-edge detail. Require stable attachment counts after resizing and seat removal, visual equivalence, split lamp integrity, context-loss recovery and all affected flicker gates. Dependencies are R03 plus lighting/FX owners. Risk is memory spikes, halos, transparency ordering and accessibility regressions.

<a id="finding-m01"></a>

### M01 · Distinguish allocation churn, caches and retained objects

**High diagnostic value · P1 · verified ownership paths, growth not assumed · high confidence in measurement need · medium effort**

[memoryReadout.ts L75](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/memoryReadout.ts#L75-L120)

`content/ownedAssets.ts::OwnedAssets` tracks instance-owned copies separately from shared originals. Character and model libraries share sources, though per-life rig state, animation groups, some materials and held assemblies still carry cost. `bodyPool.ts` keeps up to two per look with a 16–32 total allowance. `charWarmup.ts` prioritizes up to 32 bodies and admits one character upload a frame while active. `lateUploads.ts::LateImages.frame` budgets non-character images but permits extra overdue work. A full build counter, shader count and texture upload are distinct events. `navCache.ts` bounds persistent meshes at eight entries or 80 MiB. `LocalTransport` releases automation references and terminates workers. `Atmosphere.dispose` tears down camera-specific generators. Inspect aborted loads and disposed scenes as carefully as normal returns.

**Assignment.** Extend `memoryReadout.ts::memorySample` and `tools/perf/memory-probe.mjs` with load-start, first ready, first controllable, prewarmed, settled, leaving and post-collection checkpoints. Compare identical and alternating looks, repeated same map, alternating maps, menu returns and Test/Back. Record allocated bytes/s by source-mapped stack separately from bytes freed, live ownership counts, clone/material/geometry identities, pool misses, late uploads, outstanding async completions, worker high water, WASM heap and render-target sizes. `textureBytes` approximates format, mips and layers. It omits full driver residency, multisample storage, geometry buffers and other allocations. Chromium heap figures cannot establish device memory or a GC cause.

**Acceptance.** On a stable machine run ten same-tab cycles with isolated caches and a warm-cache control. Compare cycles 2–10 after GC and a drain point. Require bounded documented caches, no retained disposed-match roots or workers, no monotonically growing layer/target count and no first-play stall shifted into action. Confirm with retainer paths and query samples before changing lifetimes. Diagnostics should remain opt-in. Risks include collector distortion, accidentally disposing shared assets and confusing a warmed cache with a leak. Depends on A04 and trace ownership.

## 9. MapMaker, scenario logic and campaign

The scenario authoring surface in this revision is MapMaker’s **Logic** workspace. `LogicPanel` edits the same declarative rules that `Scenario` executes on a match tick. Story has a separate content and progression model. Keep these boundaries. The most serious editor problem reproduced here concerns persistence of an ordinary rule edit.

### Independent component tests

All checks below use main `066948e49c04dbc02879c09ba0fcf03947039b7f`, map format 76, on the Linux audit host. Diagnostics stayed outside the checkout. These are isolated component tests. They exclude the surrounding editor shell, game rendering, network and actual player input timing.

- **Browser** — Chromium 156.0.8078.79 headless, Playwright 1.56.1, GPU disabled, isolated local origin served from memory. Bundled the checked-out TypeScript with esbuild 0.28.2. Actual DOM buttons, `EditHistory`, editor storage functions and IndexedDB. The minimal host forwards the panel’s commits into history and explicitly redraws it. It calls the storage functions directly. The fallback check used Node with an in-memory localStorage and stub DOM. No existing profile or map file changed.
- **Node** — v24.22.3 with `--experimental-transform-types`. The logic test uses `shared/test/helpers.ts::makeMap` with one room and a spawn, real schema, loader, `Scenario` and a stub physics commit on a fixture without dynamic colliders. Terrain uses `--expose-gc`, two collections before each reading, one run. Memory reports are V8 heap deltas. Other work on the host precludes sensible latency comparisons.

<a id="finding-e01"></a>

### E01 · A successful Save can leave the latest scenario unreadable

**Critical · P0 · reproduced · high confidence · medium effort**

[logicPanel.ts L241](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/editor/logicPanel.ts#L241-L245) · [logicPanel.ts L313](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/editor/logicPanel.ts#L313-L314) · [logic.ts L189](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/map/logic.ts#L189-L198)

On the built-in `phase0_arena` opened for editing, add a rule and one message action. Enter an 80-character name, then use Duplicate. Independently undo that duplicate, build up to 32 actions on the original and click **+ DO** once more.

| State | Semantic validation errors | Save and draft writes | Library, latest version and draft all reopen |
|---|---:|---|---|
| 80 characters, one action | 0 | Both succeeded | Yes |
| Duplicate has 85 characters | 0 | Both succeeded | All three failed |
| Original with 32 actions | 0 | Both succeeded | Yes |
| Original with 33 actions | 0 | Both succeeded | All three failed |

The fallback storage test also failed to reopen both invalid saves and drafts. `loadMap` returned the exact schema paths `logic.rules.1.name` and `logic.rules.0.do` even with `forEditing` and `openWithErrors` enabled. Older valid versions may still be recoverable. The observed risk is losing access to the latest work.

**Cause and code.** In `packages/client/src/editor/logicPanel.ts:241–245,313–314`, rename limits text to 80, Duplicate appends five more characters and Add unconditionally pushes an action. `editorApp.ts:571–574` commits these as `setLogic`. `packages/shared/src/map/logic.ts:189–198,224–229` caps name length, conditions, actions and whole lists. The semantic `validateMap` path assumes typed data. `map/validate.ts:70–117` enforces the schema before the option to open unfinished maps applies. In `editor/storage.ts`, `saveToLibrary` and `writeDraft` serialize without that check. `editor/mapSaving.ts:130–145` clears the draft and acknowledges a successful storage write.

**Assignment and acceptance.** Use shared limits for duplicate names and controls. Validate each whole proposed logic edit, including templates, before accepting it. Guard writes against unreadable schema or serialized byte size, preserve the last readable version and make recovery of already affected local records explicit. Keep the semantic checks that allow unfinished work separate. Avoid a full map parse per keystroke. Test both rows above across reload, restore, undo/redo and fallback storage, plus 16/17 conditions and additions crossing the list caps. Check the existing 3 MiB UTF-8 read limit against the exact serialized bytes. No successful save should be unreadable for these reasons. Coordinate with lane A’s fix batch. No format change is required. Risk is inadvertently blocking legitimate work in progress.

<a id="finding-e02"></a>

### E02 · A rule can miss its only true event before it has ever fired

**High · P0 · reproduced · high confidence · small to medium effort**

[scenario.ts L1022](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/sim/scenario.ts#L1022-L1051)

`packages/shared/src/sim/scenario.ts:1022–1051`, `Scenario.fire`, increments the per-rule window **before** testing IF. `map/budgets.ts:35–42` describes a limit of 30 firings per second. In a schema-valid fixture, the match-start rule adds one to a variable N times in a single action list. A once-only variable-changed rule sets a completion counter when the variable reaches N. All three maps loaded. N=30 produced completion 1. N=31 and 32 produced completion 0 even though the variable reached the right value. Only the start rule fired in the latter two cases. The warning claimed more than 30 firings of the second rule. With no subsequent change the event is missed.

**Assignment and acceptance.** Separate attempts from successful firings. Keep bounded evaluation, recursion, deferral and action limits while charging the firing counter only on a true predicate. Preserve event order, once semantics and protection against rule loops. Explicitly define warnings for skipped evaluations. Replay all three fixtures through `Scenario` and `Match` and require one completion each. Also exercise a genuinely overactive rule, waits across ticks, reset and budget warnings. This protects custom mission progression. No shipped campaign soft lock was established. Lane A can work independently of rendering, with a handoff to whoever owns shared simulation limits.

<a id="finding-e03"></a>

### E03 · Small sculpt edits retain whole height arrays

**High on large maps · P1 · measured · high confidence in retention, medium in browser impact · large effort**

[terrain.ts L538](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/map/terrain.ts#L538-L636) · [commands.ts L351](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/editor/commands.ts#L351-L461)

`packages/shared/src/map/terrain.ts:538–636` copies all heights on each `applyBrush`, even before paint and foliage branches. `packages/client/src/editor/terrainTools.ts:238–260` previews each sample and commits one terrain per changed stroke. `packages/shared/src/editor/commands.ts:351–461` stores up to 500 history entries with before/after documents. Most unchanged data shares references. New height arrays do not.

On `iron_coast.json` (305 × 257, 78,385 vertices), applied 500 alternating raise/lower single-sample strokes at (0, 0), radius 4 m, strength 0.1. Each accepted `setTerrain` changed 21 heights. The test isolates brush plus history, excluding reseating, auto-paint, meshes and browser caches.

| Steps | 10 | 100 | 250 | 500 | Undo all | Reset history |
|---|---:|---:|---:|---:|---:|---:|
| Additional heap, MiB | 6.05 | 59.95 | 149.72 | 299.33 | 299.34 | 0.71 |

Undo returned the original document by identity. Redo still owned the arrays. This is deliberate retention, separate from a leaked scene or proof of the historical St. Jasper’s crash.

**Assignment and acceptance.** Prototype compact reversible row spans or shared pages with periodic checkpoints for sculpt, material and foliage layers. Change the history references as well as the commands, otherwise full snapshots stay live. Keep the existing undo depth and exact integer terrain semantics, preserve grid resize, ground rules, linked structures, grouping and export. Isolate from terrain and tile owners until a differential harness exists. Compare identical 500-step traces on a large and a small map, including undo, redo, branching and reset. Require byte-equivalent serialized documents, bounded replay latency and retained data that scales with changed cells plus checkpoints. Repeat in Chromium and Safari and correlate heap, long frames and GC during a Test.

<a id="finding-e04"></a>

### E04 · Objective selectors multiply the size of the Logic panel

**High for dense scenarios · P1 · measured structure · high confidence in counts, medium in responsiveness impact · medium effort**

[logicPanel.ts](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/editor/logicPanel.ts#L1)

On `the_spillway.json` with 2,401 entities, supplied 0, 1, 8 and 32 in-memory unmarked objectives and otherwise empty logic via the shared schema. Counted immediately after the real `LogicPanel.open`.

| Objectives | 0 | 1 | 8 | 32 |
|---|---:|---:|---:|---:|
| Option elements | 13 | 2,351 | 18,717 | 74,829 |
| All descendants of the panel | 44 | 2,388 | 18,796 | 75,052 |

`packages/client/src/editor/logicPanel.ts:115–128,183–196,321–341,474–480` clones logic on a change, replaces the panel tree and populates a full non-spawn entity selector per objective. Target controls also rescan entities. `editorApp.ts:800` asks for a redraw on each document revision when open. These results establish growth in live DOM, without claiming a specific frame cost.

**Assignment and acceptance.** Cache labels by entity revision, mount a reusable searchable picker on demand and update affected rows only. Verify 32 objectives require at most one expanded candidate list. Measure open, edit and undo latency, detached nodes and listeners with the same fixtures. Protect keyboard and screen-reader behavior, touch, focus, scrolling, missing-target indicators and stable building door IDs. Sequence after E01 as both touch the same file. Preserve the existing editor parking during Test.

<a id="finding-e05"></a>

### E05 · “Any” triggers produce contradictory warnings

**Moderate · P2 · reproduced · high confidence · small effort**

[logicPanel.ts L321](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/editor/logicPanel.ts#L321-L323)

On a one-button map, a `button_pressed` rule with target null incremented the counter when fired with the button ID. The loader accepted it yet reported both `logic.target_missing` and `button.unused`. `editor/logicPanel.ts:261,321–323` offers “any” for this event and some quick templates use wildcards. `shared/src/sim/scenario.ts:1030–1032` matches null to any target. `shared/src/map/validateScenario.ts:55–70,224–228` treats null as missing and only records explicit uses.

**Assignment and acceptance.** Share the event wildcard policy across the editor and validator and account for use by wildcard listeners. Confirm buttons, zones, pickup and encounter templates produce no false warnings. Retain warnings for genuinely broken named targets and required IF/DO fields. This removes misleading guidance with no gameplay change. Can run alongside E03. Coordinate any shared logic schema work with E01.

<a id="finding-e06"></a>

### E06 · Avoid rechecking unchanged spatial inputs after nonspatial edits

**Moderate · P2 · source-supported opportunity · high confidence in path, medium in payoff · medium to large effort**

[mapChecks.ts L122](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/editor/mapChecks.ts#L122-L220)

`editorApp.ts:617–634,764–808` links redraw and check scheduling to document revisions. `editor/mapChecks.ts:122–220,228–315` already debounces checks at 120 ms and navigation at 900 ms, coalesces jobs, rejects stale answers and retires large workers. Yet a valid rename after idle can still dispatch a navigation job. `editor/mapTestWorkerCore.ts:78–112` runs navigation, face packing and pad checks. In `packages/shared/src/sim/mapNav.ts:287–301,326–335`, validation builds fresh physics and navigation before exporting a keyed mesh. The Test can reuse it. The next validation does not start with that cache lookup.

**Assignment and acceptance.** Begin with renames and editor-only notes. Keep semantic checks, persistence and UI current. Reuse spatial results by stable inputs and build version, with independent invalidation for navigation, face data, hints and pad tests. Use existing `navInputKey` and `boxesPrint` where appropriate. A nav key alone cannot certify all diagnostics. Confirm no new Recast build after isolated name edits once current checks settle. Compare every reused result with a fresh one on structure changes, doors, gravity, jumps, hints, terrain, hidden layers, undo, custom map load and Test transitions. Track worker peak memory, queued jobs, structured clone time and time to first controllable Test frame. Avoid stale collisions or early publication of pending worker results. Benchmark independently of the ongoing linked-copy Save investigation.

### Review of earlier work and compatibility

- Current `editorView.ts::setMap` already caches surface work, uses incremental face clipping, local prop rebedding and affected paths. `previewTerrain` patches sculpted heights in place where possible. `foliage.ts::grow/changedChunks` retains unchanged 32 m chunks and 64 m sectors. Changed painted materials, foliage layers and path signatures can still trigger complete placement. Include these in E03 comparisons. The older description of every edit rebuilding every mesh is stale.
- The 2026-12-02 phase 0A report documents a crash-loop guard, earlier Recast frees and a grid cap. The 2026-12-05 Playtest report distinguishes a parked DOM from a disposed scene. Past memory-probe results in `docs/PERF_EDITOR_IDLE_2026-11-24.md` are historical. Reuse `tools/perf/memory-probe.mjs` across five Test/Back cycles and compare rounds 2–5 after collection, including disposed scenes. `tools/perf/mapmaker-times.mjs` holds navigation during measured edits and distinguishes Test ready from loading gone. Retain lane A’s Save-with-ten-copies gate and separate undo and redo traces. The panel and history probes above do not diagnose that flake.
- `packages/shared/src/editor/budgetCounters.ts` estimates draws from prop models, tints, vegetation variants and liquids. Its 136 scale is a creator hint, separate from actual per-camera draw counts. Any future spatial metadata should be optional, derived from played geometry, key-checked and locally rebuildable for custom or legacy maps. Use a separate cache keyed like navigation before proposing format changes. Never trust imported visibility to change authoritative physics or simulation.
- `campaign/campaign.ts::campaignProblems` checks stable references. `campaign/progress.ts::mergeProgress/recordWin` merges by reset generation and stage IDs. `packages/client/src/campaign/storyMatch.ts::storyStageSetup` routes Story through normal match setup and device sizing. Waves are stored for later work. Include campaign unlocks, reset, replay and legacy/custom maps in compatibility tests. Keep caches independent of progression and avoid deriving map identity from a display name. No full campaign playthrough was performed.

<a id="finding-e07"></a>

### E07 · The repeated-session probe stops at File → Open

**Moderate · P1 · reproduced in external copy · high confidence · small effort**

[memory-probe.mjs L168](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/tools/perf/memory-probe.mjs#L168-L171) · [matchSetup.ts L211](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/sim/matchSetup.ts#L211-L219)

`tools/perf/memory-probe.mjs:168–171` attempts to click the hidden `#ed-open` item. In the diagnostic run Playwright located it but timed out after 30 s. Opening `#ed-file-btn` first, as in `mapmaker-times.mjs:135–136`, reached Maple Court Remix. This same direct click appears in `editor-edit.mjs:176`, `editor-idle.mjs:121`, `editor-tileview.mjs:85`, `playtest-cost.mjs:164` and `test-start.mjs:60` (source review only). Another trap is writing `cs.arcade` after the menu appears at probe line 224, since `frontend/frontEnd.ts:648–659` already read setup in the constructor. In a live match, the probe setting `PROBE_BOTS=8` yielded **16 combatants**. This TDM setup did not specify `teams`, so `shared/src/sim/matchSetup.ts:211–219` used Maple Court’s two eight-player teams. The probe’s “in match” condition only checks the local object and editor visibility.

**Assignment and acceptance.** Share a condition-based File → Open helper across probes, provide explicit team sizes for TDM, seed the requested match before front-end construction and verify actual map, mode, seat and population, playing phase and warm-up state before labeling samples. Keep Test/Back and local match/menu series distinct. Require every updated probe to pass startup on a named map without a forced click, with a wrong setup failing explicitly. This restores repeatable profiling. Coordinate with the perf tool owners. Do not suppress rendering in the canonical test or conflate cold exits with fully warmed matches.

## 10. Measurements and limits

### Reference hardware, historical only

The supplied Apple M1 Pro, 32 GB, Chrome, WebGL2, Medium results predate per-camera body exclusion. The input was a table and a summary of pose reports. No raw recordings, original screenshots or 20 individual traces were supplied here.

| Supplied metric | Maple solo | Maple split | Jasper solo | Jasper split |
|---|---:|---:|---:|---:|
| Combatants | 59 | 59 | 63 | 63 |
| Average FPS | 50.7 | 22.3 | 51.2 | 25.2 |
| Average interval, ms | 19.7 | 44.9 | 19.5 | 39.7 |
| Approximate draws | 379 | 957 | 381 | 1,057 |
| Scene CPU span, ms | 7.91 | 20.73 | 8.47 | 20.80 |
| Character processing, ms | 4.13 | 12.26 | 3.12 | 5.95 |
| Culling, ms | 2.23 | 5.19 | 2.39 | 5.59 |
| Server tick, ms | 1.90 | 2.07 | 2.28 | 2.50 |

The [lane B reanalysis](https://github.com/Dsoto1/splitters/blob/47a6ac0868ab33afb8c1eedfde6c5f8d79ef6ac7/docs/perf/2026-12-15-real-hardware.md) identifies build `cbbb441`, ANGLE/Metal, 1920 × 958 window, Auto, uncapped, local TDM and seat counts inferred from capture order. Dropping the anomalous first second, that report gives 51.1 / 22.8 / 51.5 / 25.9 FPS and 389 / 959 / 386 / 1,059 draws. These are different aggregations of the same captures. Frame intervals and counter averages need consistent denominators. A median of per-second p95s does not establish a global p95.

Both split scene spans already exceed a 16.67 ms frame budget. The solo intervals also exceed it. Culling is nested, hand work is nested and the simulation can overlap presentation. Neither a GPU bottleneck nor a particular share of time attributable to draws follows from those averages. The much larger Maple character increase makes a common per-draw estimate especially weak. The first priority is to reduce verified redundant work and measure the critical path, keeping visual quality fixed.

The supplied pose population has 19/20 jump, 19/20 far and 18/20 smoothed. All were fresh, first-life, 65-bone, under four seconds old, reporting posed with awaitingPose false and bind true. No pooled, dormant, frozen, dead or ragdolled examples and no attached equipment were reported. Durations were 761–3,180 ms on Maple Court and Backwoods Lodge, including solo play. There is no denominator of unaffected fresh spawns. Neither these proportions nor the recorded duration measure a player's exposure. See A01–02 for controlled changes in clock state, clip, smoothing and visibility.

### Local build, host and checks

Main `066948e49c04dbc02879c09ba0fcf03947039b7f`. Debian 13 Linux, Intel Xeon Platinum 8573C host, three logical CPUs exposed with a two-CPU quota, 8 GiB container, no hardware render device. Node 24.22.3, pnpm 10.28.0 frozen lockfile, Vitest 4.1.12, Babylon 9.32.0, Vite 7.3.7. Headless Chromium 156.0.8078.79 with Playwright 1.56.1, ANGLE Vulkan SwiftShader WebGL2 for game tests. Editor component tests and the NullEngine fixture use different backends as documented above. This shared Linux host has variable contention. Some loads overlapped other diagnostics. Do not use host latency as a device ranking.

The production build passed in 5m59s with `NODE_OPTIONS="--max-old-space-size=5500 --max-semi-space-size=96"` after an earlier attempt stopped during transformation. An experimental reduced bundle lacked the expected environment configuration and was excluded. The game browser windows used the successful Vite build. The main focused unit selection passed **94/94 in nine files**, and the isolated real-rig fixtures passed **6/6**. At [recorder WIP 47a6ac0](https://github.com/Dsoto1/splitters/tree/47a6ac0868ab33afb8c1eedfde6c5f8d79ef6ac7), **29/29 in five files** passed, including body culling. These selections overlap. WIP browser performance was not measured. See the [benchmark ledger](BENCHMARKS.md) for exact selections, additional checks, measurement boundaries and replication.

### Headless simulation

The repository's `pnpm bench` ran normal bots with Rapier and navigation, core TDM, seed 42, no time or score limit, no NPCs, two watchers from the roster and two snapshot encodes. Wire compression was off. Spread and 40 m two-sided clump are distinct runs. The following are wall milliseconds per step including scheduled snapshot work. The 32-slot case used four seconds warm-up and ten measured. The 96-slot cases used five and fifteen. These are single runs with neither client rendering nor a paced network loop.

| Map and load | Mean | p50 | p95 | p99 | Maximum | Above 16.67 ms |
|---|---:|---:|---:|---:|---:|---:|
| Maple 32 spread | 4.337 | 3.440 | 7.978 | 14.669 | 123.593 | 3 / 600 |
| Jasper 96 spread | 7.152 | 6.332 | 12.337 | 17.493 | 68.101 | 14 / 900 |
| Jasper 96 clump | 10.045 | 8.659 | 17.413 | 33.182 | 93.602 | 56 / 900 |
| Frost Basin 96 spread | 5.391 | 4.713 | 9.282 | 15.972 | 37.474 | 8 / 900 |
| Frost Basin 96 clump | 5.884 | 5.335 | 10.082 | 13.525 | 30.516 | 2 / 900 |

Jasper spread produced only one elimination, clump 93. Path queries went from 209 to 1,492 and sight rays from 1 to 52 per tick. Average bot work rose from 2.68 to 4.47 ms, actor work 1.61 to 2.41 ms and mounts plus ambient stayed near 2 ms. In the slowest clump tick, 345, the 66.2 ms bot span included 62.8 ms of thinking. The slowest spread tick, 902, had 49.4 ms in players. These are elapsed spans and can include scheduling noise. On Frost the clump had 52 eliminations and fewer missed ticks than spread. Density alone is an inadequate predictor. Compare matched activity and phases. The Maple run was quiet and an early run overlapped other host work. Its maximum warrants repetition. A benchmark observer reporting no GC pauses cannot rule out a collection.

The separate five-seed Riot Junction test passed with a 1.122 aggregate clump-to-spread CPU ratio against 1.35 allowed. It checks a different map and metric. On Norman Shores with eight driven vehicles, the default rigid configuration recorded mean / p95 step times of 6.641 / 36.700 ms and 5.447 / 17.224 ms on two passes. The hull step alone averaged 4.330 and 3.490 ms. See the [benchmark ledger](BENCHMARKS.md) for all cases, solver-dependent trajectories and limits. The additional seven-file verification had one timeout under contention. The entire 20-test scenario file passed on its own with the same timeout.

### Snapshot formats

`snapshot-bench` ran St. Jasper's TDM, 96 normal bots, seed 42, one watcher, 20 seconds warm-up and 360 snapshots over 12 simulated seconds. The tool uses V8 serialization as a structured-clone proxy. Heap is estimated per snapshot in a separate pass. The benchmark excludes real worker delivery and browser reconciliation.

| Path | Bytes per snapshot | Write median / p95, ms | Read median / p95, ms | Read heap, bytes |
|---|---:|---:|---:|---:|
| Object proxy | 17,331 | 0.086 / 0.218 | 0.113 / 0.250 | 65,957 |
| Binary v2 into ring | 9,944 | 0.056 / 0.221 | 0.016 / 0.111 | 15,247 |
| Same binary, fresh objects | 9,944 | Same encoding | 0.018 / 0.041 | 47,488 |

The ring reduced estimated read allocation from 1.89 to 0.44 MB/s compared with objects. Fresh decoding had a lower p95 here. Recheck the tails. For the network comparison, a delta JSON copy was 3,019 bytes before and 629 after deflate, versus 1,634 for the deflated binary copy. This supports retaining the local binary and network delta distinction. It does not measure delivered bandwidth on a real link.

### Actual seats and presentation

These measurements used the shipped offline TDM, local worker, one or two actual seats, live HUDs and predictions, opposing quarter-turns per second, Sharp 480 × 270 at DPR 1 with no frame cap. The bot column is the query value. The count of tracked avatars can change and is recorded separately. The first and second seats had distinct slots and cameras. None of the entries here use the two-coincident-camera animation fixture.

**Full WebGL2.** In the completed Medium Maple case with 16 requested and two near seats, playing readiness took 65.67 s. Pending inputs were 105 and 106 at the end of the settle attempt, then 0 and 45 at sample end. Prewarm never completed within the observed window. After six requested warm seconds, the nine-second sampling request yielded just four scene renders and three intervals. Average camera submissions were 485 and 368.5 including approximately 49.75 and 1 render-target draws. Active counts were 515.5 and 419.5. T03's raw index estimates were 1,097,625 and 1,983,106. Subtracting camera two's starting count gives **885,481** for that camera. There were 119 matrix calculations across 80 skeleton-frame pairs and 149 matching texture update calls, 61 identical repeats and one changed repeat. This is a startup sample only. Fully rendered solo Medium, separated Medium and near Low reached readiness at 76.78, 73.13 and 92.78 seconds but did not yield usable windows within the run limit.

**First-life corroboration.** On that full run the observer saw 56 scene renders with pending data and no animation clock. At observed renders 37 and 38 the game was playing with the loading veil hidden, 145 then 141 pending items and animation evaluation false. One eligible enabled body at each check had bind-like arms. The next check did not. No retained watcher report followed. This is a post-render CPU check of an eligible body, without mesh submission, occlusion, a continuous identity trace or pixel proof. The controlled A01 fixture establishes causality more precisely.

**Delivery corroboration.** I stamped worker posts and page receipt using each realm's time origin plus its monotonic clock. In that full run a group of 138 snapshots sent over 4.53 s arrived over 51.5 ms. Across 4,241 stamped snapshots the maximum observed age was 40.88 s and the longest observed send gap was 165 ms. The local backlog counters were unchanged at 52 merged and 29 maximum between readiness and sample end. In a separate solo run with the GL draws suppressed, 125 snapshots sent over 4.13 s arrived over 24.3 ms. Both solo modes printed the 31 warning. Groups use consecutive arrival gaps of at most 10 ms and include loading. They are independent of coalescer windows. In these episodes the worker was producing while delivery or consumption lagged. Worker starvation alone cannot explain them. The stamps include transfer, queuing, scheduling and observer overhead. They cannot identify an individual blocking task or establish what happened in the owner's recording.

**Structural comparison.** For the remaining windows a diagnostic copy of the existing harness suppressed WebGL draw calls at the API boundary. Babylon still evaluated the scene and counted work. Shaders, uploads, worker scheduling and other GL calls remain. This changes feedback, wall time and potentially visibility. Use these runs to locate repeated submissions and counter errors only. They measure neither finished pixels nor pure CPU performance. Review the final camera gap and tracked avatar count alongside the pass totals. “Ready” requires prewarm before sampling and two consecutive pre-sample checks below 30 inputs on all seats. The final pending column discloses deterioration during sampling. Detailed positions and pass totals are in the ledger.

| Run | View | Bots / tracked | Gap m | Renders | Ready | Final pending | Draws per camera | Active per camera | Index delta / 3, thousands |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R1 | Maple Med solo | 16 / 15 | — | 67 | No | 10 | 270.2 | 234 | 736 |
| R2 | Maple Med near | 16 / 16 | 4 | 46 | Yes | 9 + 15 | 209.5 + 169.7 | 165 + 209 | 785 + 561 |
| R3 | Maple Med far | 16 / 16 | 128.4 | 49 | Yes | 3 + 9 | 264.6 + 171.7 | 205 + 219 | 820 + 496 |
| R4 | Maple Med near g1 | 16 / 15 | 4 | 63 | Yes | 0 + 8 | 238.1 + 156.9 | 218 + 191 | 807 + 542 |
| R5 | Jasper Med near | 32 / 32 | 4 | 34 | No | 21 + 21 | 311.5 + 263.0 | 286 + 275 | 1133 + 875 |
| R6 | Jasper Med far | 32 / 32 | 375.9 | 23 | Yes | 15 + 15 | 274.6 + 275.9 | 235 + 286 | 1038 + 970 |
| R7 | Jasper Med inside | 32 / 30 | 3.9 | 24 | Yes | 45 + 45 | 314.0 + 233.0 | 256 + 238 | 1356 + 925 |
| R8 | Jasper Med outside | 32 / 30 | 4.1 | 32 | No | 0 + 15 | 338.7 + 262.6 | 268 + 273 | 1564 + 1157 |
| R9 | Maple Low near | 16 / 16 | 4 | 31 | No | — | 225.0 + 195.3 | 283 + 240 | 540 + 450 |
| R10 | Maple Med near reach off | 16 / 15 | 4 | 40 | Yes | 0 + 12 | 243.8 + 193.7 | 214 + 245 | 773 + 580 |
| R11 | Maple Low near | 16 / 16 | 4 | 131 | Yes | 3 + 13 | 170.9 + 137.9 | 218 + 164 | 493 + 420 |

“Med” denotes Medium. The governor was held at zero except for g1. Near and far both involved independent seats. Maple showed more camera work at distance, Jasper slightly less. The latter changed its effects and avatar workload as well. Holding the governor at one did not guarantee fewer draws in a different phase. Low R9 had no completed prewarm, 120 pending per seat at its last pre-sample check and no final queue reading. It is unsuitable for comparing quality policies. A separate `perfoff=splitreach` attempt reached playing at 115.94 s and exceeded the 245 s limit before producing a row.

**Retries.** With the initial competing loads cleared, the new split-reach run R10 and Low run R11 both passed the readiness check. R10 disabled the split reach optimization and recorded 437.9 total submissions per render, against 379.8 with it enabled in R2. The near pairs were both 4 m apart but spawned at different locations and the effects mix varied. R11 retained default reach and recorded 308.7 submissions, three render targets and a corrected combined index estimate of 913 thousand. R2 had seven targets and about 1,347 thousand. Low's two camera target counters still registered one call each. The shadow-based pass hook could not classify them. These windows show which systems to isolate in a matched replay. They do not quantify the savings from either switch.

**Composition.** The complete R0 window included 516.5 `gv_` submissions per scene render, against 13.9 in R2. The first sample included startup effects. This difference illustrates why the phases need labels. R2 averaged 309.9 main, 67.8 sun shadow and 2 mask calls. R3 averaged 337.7, 97.0 and 2. A shadow pass charged to camera one can serve both seats. In the Jasper indoor window both final eyes were under a roof and inside the room test, yet the main pass still included 116.6 `env_` and 57.6 `foliage_` calls per render. A prefix cannot establish occlusion. Check visible IDs through windows and exits before attempting R02.

**Repeated presentation.** The ready Maple split windows R2 and R3 yielded 816 and 774 identical repeats respectively. R2 also had 148 changed repeats, so skipping all later calls would be unsafe. In R7, 297 of 595 matching texture updates repeated identical values and zero repeated with changed values. An average draw count hides this work. Preserve revision, mesh and pass exceptions. Count what actually transfers on hardware.

**Allocation.** In the Jasper page, estimated texture memory stayed around 622 MiB and seven targets. The sampled JS heap ranged from about 820 to 1,435 MiB. Major GC was observed in some windows. The changing heap and relatively stable texture estimate establish neither a leak nor a root cause for a particular hitch.

**Historical cross-check.** The [13 December real-seat baseline](../../perf/2026-12-13-split-baseline.md) reported Maple 291 / 499 / 494 and Jasper 256 / 612 / 631 draws for solo, near and far on another software host. The varied tracked counts, builds, worlds and methods preclude before/after attribution. Do not reuse its cumulative triangle column as a per-camera measurement.

### Same-tab return to menu

Using the external memory probe variant described in E07, I opened a Maple Court remix, returned to the menu and played successive local TDM matches in the same tab. Chromium ran at 1280 × 720 on SwiftShader, with GL draw calls suppressed. No editor Test rounds were included. The modified copy opened File before Open, seeded storage at page start, waited for playing and inventory and counted scene instances via CDP. The one-seat page used desktop defaults and `?mode=editor&test=1`. `PROBE_BOTS` was 8. The worker showed 16 participants, matching the map's two team sizes. The nominal four-second hold could last much longer on this busy page. Samples after return used the probe's three-second wait, a 1.5 s settle delay, two requested collections and a scene-only heap query. All three exit samples preceded prewarm completion. These are early exits under load. The engine and browser counters cover different lifetimes.

| Checkpoint | Heap MiB | Listeners | CDP nodes | Documents | Workers | Engine scenes | Scene objects / disposed | Est. texture MiB | Targets |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| MapMaker, blank | 70.8 | 7844 | 33980 | 1 | 2 | 5 | 5 / 0 | 19.8 | 4 |
| MapMaker, map open | 165.4 | 7949 | 34726 | 1 | 3 | 5 | 5 / 0 | 139.2 | 5 |
| menu | 173.5 | 7939 | 34620 | 1 | 3 | 5 | 5 / 0 | 139.2 | 5 |
| match 1, back at the menu | 339.4 | 8668 | 39580 | 5 | 3 | 5 | 6 / 1 | 139.2 | 5 |
| match 2, back at the menu | 243.7 | 8910 | 40422 | 5 | 2 | 5 | 5 / 0 | 139.2 | 5 |
| match 3, back at the menu | 249 | 8910 | 40424 | 5 | 2 | 5 | 5 / 0 | 139.2 | 5 |

One disposed scene was reachable after match one and none after matches two and three. Heap fell from 339.4 to 243.7 MiB, then reached 249.0 MiB. The listener count held at 8,910 for the last two returns. The initial residual is insufficient evidence of a persistent scene leak. The additional documents, listeners and nodes need retainer paths and late samples with completed prewarm. Compare an ordinary menu-only launch against one with a parked editor and retain M01's ten-cycle gate.

## 11. Architectural opportunities and compatibility

<a id="finding-c01"></a>

### C01 · Give a frame, body life and transport bundle explicit identities

**Medium · P2 · source-supported · high confidence in coupling, medium in payoff · large in stages**

[session.ts L5114](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/session.ts#L5114-L5120)

`GameView` in `game/view.ts` (7,726 lines), `GameSession` in `session.ts` (5,712), `CharacterAnimator` (4,507) and `Match` in shared `sim/match.ts` (10,122) own several clocks and lifetimes. Line counts indicate coordination cost. The more useful evidence is T01, A01, N01 and S02, where neighboring stages disagree about what finished. The engine's render ID, scene frame, animation evaluation, simulated tick, received tick and browser timestamp have different meanings. The same issue appears in per-seat view calculations and test tooling that recreates a partial picture.

Add typed, small records at existing handoffs. Begin with read-only diagnostic adapters. A local bundle identifies session, tick, seat set and acknowledgements. A presentation frame captures seats, immutable camera transforms and quality policy once. A body record identifies spawn generation, requested animation, evaluated revision, solved joints and final palette revision. Keep hot data reusable. Use per-view masks to consume shared work. Keep frame identity separate from simulation authority and from independent shadow or reflection visibility. Do not allocate a parallel object graph every render.

**Benefit and verification.** Fewer stale reads, clearer disposal and one place to test each invariant. Depend on the owners of T01, N01 and A01 before extraction. Avoid a cross-lane file move. Replay the same input trace through instrumented and original paths. Require matching events and predictions, camera swaps with stable results, no retained old generation after pooling, and negligible disabled instrumentation overhead. Risks are cache invalidation errors, extra allocations and changing callback order.

<a id="finding-c02"></a>

### C02 · An opt-in WebGPU startup skips its own presentation probe

**Medium · P2 · verified control flow · high confidence, device incidence unknown · small to medium effort**

[engine.ts L51](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/engine.ts#L51-L75)

`packages/client/src/engine.ts::createEngine` (51–75) only enters WebGPU when explicitly requested. Inside it the same true condition short-circuits the call to `webgpuSurvives`. The four-frame loss probe cannot run on this path. Unsupported devices and initialization exceptions still lead to WebGL, with canvas replacement when necessary. The source documents unresolved material and effect differences on macOS. This review did not execute WebGPU.

Keep WebGL2 as the compatibility baseline. Make the opt-in contract explicit with the renderer owner. If opt-in should still protect first presentation, run a bounded post-init check and clean up the attempted device before fallback. If forcing is intentionally unconditional, label that diagnostic mode and retire the unreachable promise of recovery. Test no support, initialization failure, loss during the first four presents, later context loss, a hidden tab, rebind of pointer input after canvas replacement and a healthy adapter. Compare depth, material output, particles, split viewports and shadows on actual devices. Protect start time and prevent repeated fallback loops.

<a id="finding-c03"></a>

### C03 · Track module boundaries and cold-start cost together

**Medium · P2 · build observations verified, player impact unknown · medium effort**

[thematicKit.ts](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/sim/thematicKit.ts#L1)

Vite printed 65 circular cross-chunk re-export warnings. Sixty-four involved shared `sim/weaponTable.ts` through `weapons.ts` and one involved `thematicKit.ts::withThematic` through `characterLoadouts.ts`. Repeated warnings reflect imports, not 65 unique cycles. The emitted editor app was 4,267.94 kB (1,042.47 gzip), Rapier 4,334.40 kB (1,644.49 gzip). These are emitted files. They say little about the critical path without a route capture. The build succeeded.

Record request, decompression, parse, WASM initialization, model decode, shader readiness and first interaction on a cold menu, direct match, editor, Test and campaign route. With the shared-package owner, isolate strongly connected modules, use existing leaf exports where safe and eliminate one cycle at a time. Preserve lazy entry points and registration order. Benefit is deterministic initialization and fewer avoidable startup dependencies. Risks include duplicated tables, new waterfalls or loading editor dependencies during play. Test built entry routes in a fresh profile, module identities, worker startup, content equivalence and chunk graph before and after. No gameplay table changes are required.

<a id="finding-c04"></a>

### C04 · Keep validation consistent from authoring through transport

**High consequence · P1 for the confirmed E01 boundary, P2 for coverage · high confidence in source review · medium effort**

[clientMessages.ts L21](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/net/clientMessages.ts#L21-L58) · [peerZip.ts L131](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/net/peerZip.ts#L131-L137)

`packages/shared/src/net/clientMessages.ts::parseClientMessage` bounds inputs at 32 per message and validates message shapes. `net/rateLimit.ts` separates rate accounting. `net/peerZip.ts::HOST_TO_GUEST_LIMITS` bounds reassembly to 6 MiB per message, four partials and a 60 s timeout. These are directional constraints. Shared schema limits also matter for offline saves. E01 shows that semantic checks and durable writes can diverge. Existing limits do not establish end-to-end correctness or certify the service's security.

Use shared conformance fixtures at the edit, save, import, worker and hosted boundaries. Verify valid limits, rejected oversize data, incomplete transfers, cancellation, reconnect and version mismatch with local fixtures. Surface a structured recoverable reason and retain the previous known-good document. Keep player names, message bodies and credentials out of diagnostics. Confirm outstanding buffers and validation jobs are released on cancellation. Preserve compatibility with existing valid maps and room versions. Routing all paths through an expensive full validator on every edit could hurt authoring latency. Depend on editor storage and multiplayer owners, use incremental edit checks followed by a definitive save/load check, and measure both.

<a id="finding-c05"></a>

### C05 · The Node version changes the sign of zero in generated conifer normals

**Medium · P1 reproducibility · reproduced · high confidence in the byte difference, underlying math operation unresolved · small to medium effort**

[README runtime requirement](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/README.md#L10) · [CI runtime](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/.github/workflows/ci.yml#L313) · [environment comparison](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/tools/content/environment.mjs#L334-L361) · [normal rounding](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/tools/content/env/mesh.mjs#L121-L176)

The README permits Node 22 and later. CI uses 22. With the same source and installed dependencies on this host, Node 24.22.3's content check flagged nine conifer GLBs and `content/environment.lock.json`. Under Node 22.24.0, `node tools/content/environment.mjs --check` found all 104 files across 46 species byte-identical. No assets were written.

I built just the conifers in memory under each runtime and compared every GLB against its checked-in counterpart. On Node 24 the **only 26 differing bytes in those nine GLBs** were sign bits of zero-valued Y components of vertex normals. Sixteen went from positive zero to negative zero and ten the other way. Sizes matched. The source rounds to four decimal places with `Math.round(x * q) / q`, which can retain a negative zero. Storing it as a float preserves that sign, so the raw bytes and checksums differ. The exact first divergence in the upstream computation is unknown. This is a reproducibility problem. There is no evidence here of damaged asset geometry.

**Assignment and acceptance.** With the content and CI owners, document or pin the known-compatible generator runtime first. Run the same read-only byte checks on supported runtimes. Evaluate canonicalizing zero at a narrow quantization boundary in a separate reviewed change only if multi-version generation is required. Compare every attribute and repeated builds across runtimes and operating systems. Preserve all nonzero values, positions, indices, contacts, licensing and provenance. Keep strict byte checks. The benefit is reliable local validation without spurious asset churn. A broad normalization could change many hashes and require coordinated regeneration, so avoid an unplanned asset refresh.

### Research translated into experiments

| External reference | Application here and stop condition |
|---|---|
| [MDN on long animation frame renderStart](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceLongAnimationFrameTiming/renderStart) | The rendering phase includes animation callbacks and subsequent work. It is not an exact marker for the game's renderer. Join intervals to actual frame IDs under T01. Record missing API coverage. |
| [MDN on disjoint timer queries](https://developer.mozilla.org/en-US/docs/Web/API/EXT_disjoint_timer_query) | Use R03's asynchronous ring and disjoint rejection. Fall back to CPU and pass counts if unavailable. |
| [Unity occlusion culling](https://docs.unity3d.com/Manual/OcclusionCulling.html) | Precomputed cells can skip hidden work but consume memory and CPU. R02 should target substantial interior partitions and measure open maps as a negative control. Reject any false exclusion. |
| [Unreal Animation Budget Allocator](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-budget-allocator-in-unreal-engine) | Apply significance to optional work, with the highest real demand across seats. A01 readiness, nearby combat and critical feedback remain guaranteed. Roll back on starvation or obvious cadence changes. |
| [Babylon baked texture animation](https://doc.babylonjs.com/features/featuresDeepDive/animation/baked_texture_animations/) and [GPU Gems 3, Animated Crowd Rendering](https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-2-animated-crowd-rendering) | A06 needs compatible mesh and material groups, final retargeted transforms and a bandwidth budget. An impostor atlas is even more conditional given independent viewing angles, changing equipment and silhouettes. A distant ambient-only trial belongs after common palette costs are known. |

The engine references inform designs. They provide no performance estimates for this project.

## 12. Backlog, owners and independent review

**Respect the approved lane B sequence.** The latest notes reviewed specify recorder corrections, landing body exclusion, split-aware animation levels, draw-family measurements, the bind-pose fix and tracing the long stall. Fold T01–03 into recorder work, R01 into the existing exclusion check, A05 into the split-aware work and A01–02 into the existing animation investigation. Provide the reproductions before changing animation cadence. Use N01–02 in the stall trace. Keep A03 instrumentation separate from a later palette cache. Priority below expresses risk and verification urgency. It does not authorize reordering the team's work.

These are proposed work packages. No implementation files are claimed by this report. Sizing and risks are in the individual records. Recheck the latest notes, HANDOFF, queue and trains before assigning anyone.

| Order | IDs and purpose | Suggested ownership | Concurrency and prerequisite |
|---|---|---|---|
| P0 | E01 · Keep the latest save and draft readable, preserve recovery | Lane B MapMaker storage and Logic owner | Can start independently of gameplay and rendering. Coordinate with the linked-copy Save investigation. |
| P0 | E02 · Preserve the first true event under a rule budget | Shared scenario maintainer with MapMaker reviewer | Separate `sim/scenario.ts` and runtime tests from the editor controls. Agree on evaluation versus firing semantics. |
| P0 | A01 + A02 · Prove first-body readiness and record actual presentation | One animation owner with lane B's renderer and hand-fix reviewers | Establish the real-load fixture first. Serialize edits in `view.ts`, `characterAnimator.ts` and `session.ts`. Independent diagnostic tests can begin now. |
| P0 | T01 · Close the correct interval and separate child spans | Lane B recorder owner | Extend the existing recorder work. An independent deterministic trace test can proceed alongside A01 without changing session code. |
| P1 | T02–03, N02, R03 measurement · Counter contracts, delivery ages, reliable pass cost | Existing recorder and benchmark owners | A single owner for `client-perf.mjs`. Timestamp tests can run separately. Stabilize fields before performance decisions. |
| P1 | N01 · Apply coherent local seat bundles | Couch and local transport owners | A standalone burst replay can run now. Wait for the couch stack and N02 before changing host, seat or prediction code. |
| P1 | R01 · Validate existing body exclusion | Lane B pass-2 owner | Run the same-binary A/B after integration with the counter changes. No parallel reimplementation. |
| P1 | A03–04, M01 and E07 · Deduplicate safe palette work, bound admission and verify lifetimes | Animation owner and separate memory-tool reviewer | Memory and build-queue traces can proceed independently. Schedule changes follow A01 and hand-fix integration. Review cache and queue changes separately. |
| P1 | S01–03 · Correct budget accounting, movement lifetime and tick attribution | Lane A simulation owner, separate server-tool reviewer | Server benchmark work is independent of client instrumentation. Serialize changes to `match.ts`, capture deterministic behavioral controls first. |
| P1 | E03–04 · Bound terrain history and objective UI growth | Terrain/history owner and Logic owner | E04 follows E01 in the same panel. E03 can proceed separately after checking terrain and linked-copy claims. |
| P1 | C05 · Align generator and CI runtimes | Content tooling maintainer | Independent byte checks first. No changes to existing assets during this review. |
| P2 | C02–04 · Startup fallback, module graph and validation coverage | Engine, build and boundary owners | Test-only fixtures independent. Defer shared module restructuring during content changes. Keep E01's save checks in P0. |
| P2 | A05, C01, R03 policy, R04 · Seat demand, quality and pass ownership | Renderer lead with lighting and animation reviewers | Needs stable identifiers, reliable GPU coverage and owner decisions for visible changes. One feature experiment at a time. |
| P2 | E05–06, R02 · Shared editor semantics, spatial invalidation and visibility sidecar | MapMaker and geometry owners | E05 shares the panel. An offline read-only candidate census can start independently of production visibility. No map migration proposed. |
| P2 | S04 · Outlier-specific navigation, physics and actor reuse | Simulation and AI owner | Use S03 measurements to select exactly one cause. Recheck nav, vehicle and behavior gates. |
| P3 | A06 · Baked or instanced distant presentation | Isolated animation research | Only after A03 and A05 are measured on hardware. No gameplay-silhouette changes without review. |

### Decisions on existing work

- **Keep the real-seat harness and the local binary ring.** The harness exercises actual seat exclusion, input and reconciliation. Correct its second-camera counter and reject unsettled performance samples. The codec comparison supports different local and remote paths.
- **Continue pass 2 and the recorder with explicit conditions.** Body exclusion is a plausible incremental improvement. Existing edge images are useful, with a larger envelope suite still needed. The recorder improves restart handling and seat context. T01 and N01 limit its ability to diagnose individual stalls. Compare counters before accepting causal statements about the M1 traces.
- **Keep the hand-fix, editor incremental updates and navigation isolation in their own scopes.** Hand transitions and first-life readiness require distinct tests. Terrain history remains costly even when preview patches are cheap. Cold and cached navigation must remain behaviorally identical.
- **Keep rejected experiments parked.** A second global grid, indiscriminate freezing, a lower reach for all devices or extra shared shadow maps need new evidence. First establish how many hidden candidates and repeated palettes survive the existing optimizations.

The owner's publication authorization applies to this review branch. It carries documentation for oversight and is outside the landing queue. For separately authorized implementation work, follow [AGENTS.md](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/AGENTS.md) and [the lane process](../../PROCESS.md). Use one fresh `wip/gpt-<topic>` from current origin/main per change, claim files and any format number first in HANDOFF, and coordinate overlapping ownership. Include tests and a player-facing changelog entry where applicable. Integrate current main into that work branch, run `pnpm prepush --e2e` on the clean candidate, then hand its SHA and accurate evidence to the leads via the queue. Only the leads start checks and land trains. Follow the existing owner decision process for gameplay or visual choices.

## 13. Acceptance criteria and continuation

The following targets are proposed review gates unless identified as existing project rules. A software run can establish a structural invariant. The 60 Hz claim requires a physical device with measurable presentation.

### Hardware and workload matrix

1. **Reproduce first.** Use the same M1 Pro, Chrome, WebGL2, Medium, historical window and Auto policy where possible. Record actual canvas and render-target dimensions, DPR, browser version, refresh rate, power and thermal state, governor transitions, seed, map hash, party size, active participants and revision. Include Sharp at a fixed 1920 × 1080 canvas as a separate comparison. Keep the original Maple 59 and Jasper 63 populations for history, and a common 32-participant control for cross-map comparison.
2. **Control the match.** For each map, hold population, routes, encounter phase, weather, equipment sets and camera-one path fixed. Run solo, real two-seat near, separated, overlapping frusta, opposite views, separate interiors, indoor plus outdoor and both in a fight. Run full cold starts and first-life joins separately from prewarmed play. Check ordinary handoff and input alongside deterministic camera placement. Use identical configurations except the tested switch. Capture both orders of each A/B, alternate order between repeats, retain failures.
3. **Determine pressure.** Compare fixed Sharp, Performance and Auto, Medium and Low, then governor 0, 1 and adaptive, changing one variable at a time. Include `perfoff=bodycull` only on a build that has the feature. Use a no-recorder control. Keep same-camera duplication tests as mechanism probes. Sample Chrome and Safari on Apple Silicon, Chromium and Firefox on Windows integrated and discrete GPUs, plus a mobile Safari and Android Chrome compatibility tier. Qualify opt-in WebGPU separately.
4. **Exercise scale independently.** Run seeded 16, 32, 64 and 96 total participants including humans on the same map before comparing maps. Cover DM, TDM and CTF, spread, clump, respawn waves, eight driven vehicles and late joins. Compare local worker, browser host and dedicated server with consistent watchers and encoded clients. Include packet delay, jitter, loss, interruption and rejoin on an isolated test network. Exercise a full campaign route, dense MapMaker edits and custom map import, Test and return.
5. **Prepare four seats separately.** While the two-seat cap remains, test four seat identifiers, layout and visibility masks in a fixture. Once enabled, require independent inputs, HUD, own-body hiding, audio policy, prediction and resource cleanup in actual quarter views before selecting its hardware tier and performance target. Do not extrapolate two-seat FPS or take a split minimap test as proof.

### Decision rules

| Area | Acceptance and evidence to retain |
|---|---|
| Two-seat sustained play | On the named capable tier, collect at least five 120-second settled runs per primary route plus a 15-minute thermal check. Target at least 60 presented frames/s at refresh rates above 60, or refresh-limited cadence at 60 Hz, and a p95 work budget of 16.67 ms. Aim for p99 presentation intervals no longer than two 60 Hz refreshes. Log missed refreshes, worst 1%, every interval above 50 ms and input-to-visible latency. Reject persistent stalls or an improvement confined to averages. Report the worst run as well as the median. |
| Solo and online | Retain solo cadence, picture and controls on the same device. No repeatable increase beyond baseline variation in p95/p99, input latency, correction magnitude or ack age. Verify zero event loss, seat mix-ups or stale holds. Require bounded catch-up and recovery under induced stalls. A plateau at the pending cap fails a steady run. |
| Simulation | Proposed dedicated target on a declared reference host is p99 wall tick at or below 16.67 ms, with no accumulating debt at 60 Hz. Include snapshot cost and disclose compression separately. Preserve the existing five-seed clump ratio below 1.35 plus sight and behavior assertions. Gate on outcomes, tick distribution and worst streak, including 96-slot clumps. |
| Visual integrity | Zero unintended first-life bind submissions, false visibility exclusions, scope pop, hand drift, lost shadows or changed gameplay concealment. Compare seat-specific captures and object identities in both camera orders. Protect Reduce flashing, accessibility and existing flicker checks. |
| Map and content | Existing map-step limits in PROCESS apply to matched map views. Hold a single room at Medium to 250 draws per view. Block outdoor or campus steps above 10% extra draws or shadow casters, track whole-map budgets. A combat window with dynamic effects is not that map gate. Require valid saves to reopen identically, recoverability on failure, exact undo/redo and campaign progression. |
| Start and memory | Report cold download, initial input, veil removal, first valid avatar, prewarm and settled times separately. Require no retained disposed match roots after drainage, bounded texture, geometry, worker and listener counts over ten cycles, and stable cache ceilings. No moving a loading stall into combat. |
| Recorder and CI | Test frame, pass and bundle identities deterministically. Unsupported fields remain missing. Retain sample counts, counter definitions, dropped intervals, build IDs, observer overhead, per-run quantiles, traces and matching screenshots. Keep the four existing perf gates and their one-retry policy. Record both results and use `PERF_GATE_RETRIES=0` for controlled comparisons. Do not raise thresholds to clear noise. |

### Next evidence in order

1. Reproduce E01 and E02 in the full editor and playtest shell with disposable data. Validate A01 in cold, late and clustered starts on Maple and Backwoods with submission tags and paired captures. Compare any available raw reports by phase and body generation.
2. Establish T01–03 and N01–02 invariants in the recorder and local queue. Capture enqueue, receive and presentation from the same clock. Repeat the prior M1 routes on the integrated revision and run the same binary with body culling disabled. Preserve the raw exports before aggregation.
3. Run multi-seed server tails and paired CPU/GPU experiments. Isolate A03 and A04 independently. Compare real browser memory and ten return cycles with retainer paths. Only then advance visibility metadata, adaptive resolution or animation baking if the remaining measured costs justify them.

No production repair, deployment or change in game quality is part of this audit.
