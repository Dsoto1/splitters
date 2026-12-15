# Benchmark integrity · Do the exports support a comparison?

[Audit status](STATUS.md) · [Original M1 Pro baseline](M1-BASELINE.md) · [Recorder source at cbbb441](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfRecorder.ts#L272-L309)

**The private originals support an interval baseline. They cannot certify the 63-combatant workload or a count of distinct browser stalls.** An offline validator checked the four files, including every histogram, row frame total and hitch threshold. Three impossible first intervals agreed with the preceding recording gaps. Removing only those intervals left **14,418 usable intervals and 366 hitches** from 14,421 recorded frames and 369 raw hitches. No new game or hardware measurement ran.

## One browser event can match multiple hitches

| Recording | Usable hitches | Hitches with browser matches | Long animation frame entries listed | Possible repeat copies |
|---|---:|---:|---:|---:|
| Maple A | 2 | 0 | 0 | 0 |
| Maple B | 299 | 259 | 306 | 79 |
| Jasper A | 4 | 2 | 2 | 0 |
| Jasper B | 61 | 46 | 53 | 6 |
| **Total** | **366** | **307** | **361** | **85** |

The [recorder matches on any overlap](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfRecorder.ts#L215-L232). The validator flagged an identical exported entry on the next hitch only when timing permitted a shared event, allowing 10.1 ms for rounding. This yields 276 candidate groups. The export omits stable identity and start time, so coincidentally identical entries remain possible. Keep both hitch records. Never sum the listed browser durations as total blocked time. Empty lists also leave browser support uncertain.

An independent comparison found 191 payloads appearing once and 85 appearing twice. Every second copy was on the next hitch in its list. Summing both copies adds 4,783.6 ms of listed durations on Maple B and 1,823.2 ms on Jasper B relative to keeping one per identical payload. Those 6,606.8 ms measure the difference between two bookkeeping rules. They cannot be interpreted as elapsed time lost, recovered or definitely double counted.

**[T02](AUDIT.md#finding-t02) · P1 · High measurement risk.** Confidence is high in the match counts and limited in event identity. For the existing recorder owner, a small follow-up could preserve a unique entry key or precise start plus a tie-breaker, the observation clock and actual host counts. Validate by spanning two hitches with one entry, then creating two distinct entries with equal rounded fields. Require one and two unique results respectively while preserving both hitches. Verify old readers can still open earlier exports.

## What the validator requires

- **Intervals.** Check UTC duration against rounded seconds within 100 ms. Preserve both mesh columns by position. Check row and histogram counts, [inclusive upper bounds and strict hitch threshold](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfRecorder.ts#L158-L183). Flag an interval that exceeds time since recording start by over 10.1 ms. Exclude it only if it is the first hitch, ends within 100 ms and agrees with the first row maximum. Cross-check the preceding gap when available. Keep raw counts and subtract the excluded duration from the frame-weighted total. A [2,000-detail cap](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfRecorder.ts#L21-L24) limits event evidence.
- **Roster.** The [header uses avatar count plus one](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/session.ts#L985-L997). All four files omit the human count from [hitch server data](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfRecorder.ts#L199-L209). Require [actual simulation counts](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/matchHost.ts#L464-L477) throughout the recording, two distinct local human slots and 61 bots. Track 62 bots plus two humans separately.
- **Richer exports.** Discover candidate fields for script timings and invokers, style and layout, rendering, message delay, cameras, roster and clocks. Inspect the integrated exporter for units, time origins, coverage and frame alignment before using them. The legacy [render offset](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfRecorder.ts#L115-L129) measures time until rendering starts. A field name cannot establish T01 or T01b behavior.

### What the new local checks can prove

The [offline URL parameter](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L669-L673) sets the total fill target. The label `bots=63` does not guarantee 61 bots plus two players. The local Phase 3 collector now reads [the match roster](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/match.ts#L1866-L1868) through the [simulation transport](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/localTransport.ts#L359-L380) and [host hook](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/matchHost.ts#L1168-L1172). Each accepted sample must have 63 distinct combatants, exactly 61 bots, and both humans occupying the two assigned local slots, with the primary matching the host. Also require the same worker, map, mode, playing phase, active culling object and advancing simulation ticks. Depth queries have a separate per-camera exercise check.

Fresh reads bracket profiles and each depth query. The existing 800 ms maintenance poll checks for changes between them. Record maximum observed gap and reply time. A failed read stays failed even if the roster recovers. Reject gaps or a stalled simulation over five seconds and preserve the rejected run for review. A long pause can itself interrupt measurement, so report any such exclusions. These sampled checks cannot rule out an unobserved transition between reads. Only a verified continuous log qualifies for the separate full-coverage comparison.

**Stand-in tests.** The host control accepted the two correct human slots and 61 bots across eight scheduled reads. All 26 adverse cases were rejected, including 64 combatants, a human in the wrong slot with the right aggregate count, an invalid roster followed by recovery, a changed worker, stale results and reversed ticks. A separate Chromium 156.0.8078.79 blank page accepted the injected reader and a live timer update against the stub host, then rejected a lost seat. The actual match still requires integrated verification.

## Reproduction and readiness

In the audit scratch fixture run `python3 selftest.py` with Python 3.12 and the four original uploads. Use `python3 validate.py recording*.json` for aggregate JSON. The tool sorts by UTC start. For a single recording, `--roster` accepts an independent simulation log tied to its SHA-256 and build, with contiguous coverage from frame zero through the last frame. Use `--entry-id` with `--reviewed-app` only after confirming stable identity in that build.

Synthetic controls distinguished one repeated ID from two distinct IDs, detected script and layout timing and message lag, handled a 2,001-hitch capped export, and separated full roster evidence from partial or conflicting counters. **39 invalid inputs and four invalid CLI cases were rejected.** Unknown versions return field hints and stop for review. Validation of the integrated recorder, actual roster provenance, timing alignment and the cause of any stall remain open. Only aggregate results are published.
