# Character builds after a stall

[Audit status](STATUS.md) · [Original A04](AUDIT.md#finding-a04) · [Four earlier recordings](M1-BASELINE.md) · [Later Jasper capture](M1-JASPER.md)

**A delayed frame can release many builds together. The five owner recordings show no such burst around either long Jasper stall.** Keep this on the renderer owner's reliability list. Give it lower priority as an explanation for those two stalls. A separate test found that several builds admitted on different turns can finish together.

The isolated tests used [main 3a2b25e9](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1). All results below distinguish permits, completed characters and visible output. No game, rate measurement or device benchmark ran.

## What the recordings can establish

The [built counter](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/perfProbe.ts#L58-L67) increments when the [view releases a waiting promise](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L1459-L1474). The [recorder](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/perfRecorder.ts#L235-L264) exports its mean per frame rounded to two decimal places. For each row with `n` frames and recorded mean `a`, find integer `k` with `abs(k/n − a) ≤ 0.005`, allowing floating point tolerance. Each of 411 rows had exactly one solution. No row had more than 61 frames. Frame sums matched all five file totals.

| Export time on Dec 15 | SHA-256 prefix | Frames | Rows | Permits | Largest row total | Valid hitches over 50 ms | Permits on those hitches |
|---|---|---:|---:|---:|---:|---:|---:|
| Maple 00:33:38 | `bab0339133e3` | 3,931 | 77 | 56 | 2 | 2 | 0 |
| Maple 00:36:32 | `67fdc9f50d44` | 1,661 | 73 | 67 | 4 | 299 | 16 |
| Jasper 00:41:06 | `5ceaaa377b70` | 6,904 | 134 | 72 | 3 | 4 | 0 |
| Jasper 00:44:28 | `51e71272bad4` | 1,925 | 74 | 32 | 3 | 61 | 2 |
| Jasper 13:38:10 | `3881c8d17d11` | 2,386 | 53 | 7 | 1 | 2 | 0 |

The first four exports used [cbbb4411](https://github.com/Dsoto1/splitters/tree/cbbb4411f49c767ef5d9c895483b3ee6987effc1), the last [6842bdc8](https://github.com/Dsoto1/splitters/tree/6842bdc8ba80bcee9e5d90aa4a61658d440963ad). The counter and release rule agree across these revisions. Row totals include every recorded frame. For hitch analysis only, exclude three initial intervals over 90 s that started before recording. Of 368 valid hitches, 18 carried one permit and 350 carried zero. Match each gap at least 250 ms to its unique row maximum and check its end timestamp against adjacent row boundaries.

| Gap | Permits on hitch | Prior row | Containing row | Following row |
|---|---:|---:|---|---|
| Jasper at 9.03 s, 1,452.6 ms | 0 | 0 | 0 across 13 frames | 3 across 27 frames, max gap 99.7 ms |
| Jasper at 25.36 s, 527.5 ms | 0 | 0 | 0 across 27 frames | 1 across 47 frames, max gap 49.9 ms |

The [frame interval](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/perfProbe.ts#L150-L172) looks back to the previous start. Counts include the [current render](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L5753-L5763). The scheduler samples its own before-render clock. Earlier permits can finish later. The exports cannot locate that work precisely or rule out all character costs.

## A04a · P1 · A 1 ms change can turn one permit into fifteen

High confidence in the mechanism. Frequency and magnitude during play are unknown. Below [250 ms](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L541-L544) the callback admits one waiting character. At or above that threshold it admits up to `floor(gap / 16)`. With 96 waiting, gaps of 249, 250, 527.5, 1,000, 1,452.6 and 5,000 ms admit 1, 15, 32, 62, 90 and 96 respectively.

### Real character construction

Use Node 24, TypeScript, Vitest and Babylon 9.32.0 NullEngine. Load the pinned rig, Dale, arms and clip GLBs from local bytes. Use [CharacterLibrary](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/content/characters.ts#L292-L334), CharacterAnimator and the [view's avatar methods](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L5477-L5541) with unrelated scene services stubbed. Drive the real observer with a controlled clock and check completions after yielding to the event loop. Both runs agreed.

- Request 24 `core.dale` avatars. A 527.5 ms gap before asset readiness admitted zero. With all 24 queued, 249 ms admitted one. It was still pending at the first yield. Wait for it to finish, then supply 250 ms. All 15 newly admitted characters finished by the next yield. Gaps of 16 and 1,000 ms finished the last one and seven. All 24 had distinct skeletons and had replaced their placeholders.
- Return all 24 via [keepBody](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L5770-L5805) with peak roster 64. The [pool](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/bodyPool.ts#L21-L38) kept two for this look. Replacing all 24 reused two immediately. The other 22 waited, then all finished by the next yield after a 527.5 ms gap. Loader calls stayed at four. This exercises simultaneous replacement without a match or a rendered image.

### When a second burst is possible

Run the actual callback and FIFO promises against a scripted clock. Cross 24, 64 and 96 requests with the six gaps above plus 16 ms, base work of 8, 16 and 25 ms, added cost per permit of 0, 4, 10, 15, 16, 20 and 25 ms, files ready or held through the first callback, and feedback on or off. All 1,764 schedules drained in order and repeated identically. With feedback, supply `base + cost × last permits` as the next gap. Otherwise supply the base alone.

| First gap, 96 ready, base 16 ms | Assumed cost per permit | Permits on successive callbacks |
|---|---:|---|
| 250 ms | 15 ms | 15, then 81 singles |
| 250 ms | 16 ms | 15, 16, 17, 18, 19, 11 |
| 250 ms | 20 ms | 15, 19, 24, 31, 7 |
| 527.5 ms | 10 ms | 32, 21, then 43 singles |
| 1,000 ms | 4 ms | 62, 16, then 18 singles |

Holding files through the initial callback prevented every burst. Disabling feedback prevented a second burst. These costs are hypothetical. A five-second clock jump models a gap only.

## A04b · P2 · A shared dependency can bunch completions

[File preload](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/content/characters.ts#L292-L307) leaves a [shared table](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/content/characters.ts#L677-L681) to be awaited [after admission](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/content/characters.ts#L398-L406). Hold its first import promise after resolving the real module. With files warm, sixteen 16 ms turns admitted one body each and finished zero. Releasing the promise finished all 16 without another turn. In a fresh library with the module warm, one finished per turn. Both repetitions agreed. Whether normal warmup resolves this table first remains open.

## A04c · P2 · Retired requests spend live permits

Queue 0, 1 or 15 obsolete requests before one live request. Complete [avatar retirement](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L5711-L5747) using [FrameSpread](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/frameSpread.ts#L22-L39) with a fixed clock. Verify the obsolete roots are disposed and the scene is live. At 250 ms the 15 obsolete entries consumed all 15 permits, built 15 characters and disposed all 15 [on return](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L5522-L5539). The live entry waited until the next 16 ms callback. With zero or one obsolete entry it finished on the first callback. This is wasted work. The separate [AS5 retirement race](ASYNC-LIFETIME.md) concerns ownership before the root is disposed.

## Recommended acceptance

Coordinate with the character and recorder owners. Moderate effort. Count waiting, released, resumed, completed, retired and pooled requests by frame. Bound expensive work during live play even after a pause. Keep loading throughput explicit and measure maximum placeholder age. Resolve shared dependencies before admission where possible. Cancel obsolete entries before construction, settle every waiter and preserve cleanup for mid-build retirement. Exercise cold, warm, replacement, scene shutdown and slow loading. Require no completed builds for already retired owners, no duplicate disposal and bounded visible wait time before picking a permanent budget.
