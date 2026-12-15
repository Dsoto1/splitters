# GPT audit status

**15 December 2026 · Initial investigation and review complete · [Audit](AUDIT.md) · [Benchmark ledger](BENCHMARKS.md)**

Use branch `wip/gpt-engine-audit` in `Dsoto1/splitters`. The audited runtime is [main at 066948e49c](https://github.com/Dsoto1/splitters/tree/066948e49c04dbc02879c09ba0fcf03947039b7f). Documentation commits after that revision change only this directory and the branch's coordination entry in HANDOFF. No production change, PR, check-branch run, queue submission or merge. Other agents’ branches were read only. The branch is for oversight. No repair has been implemented.

## Phase 2 in progress · 15 December

All three investigations use the [phase 1 runtime](https://github.com/Dsoto1/splitters/tree/066948e49c04dbc02879c09ba0fcf03947039b7f). [Main advanced to 051c48a5](https://github.com/Dsoto1/splitters/compare/066948e49c04dbc02879c09ba0fcf03947039b7f...051c48a5144a284e00f601dfa31e1ceec4780ca9) during the experiments. Its client includes new body-culling, split-screen, session, audio and recorder changes. It left the shared simulation and server sources unchanged. Repeat browser checks on the integrated client before judging any work that just landed.

- **[M01a · active match](PHASE2-MEMORY.md)** — Isolated 32-player Jasper split dropped from 1,601.8 to 792.3 MiB across two requested collections. About 331 MiB was traceable to distinct buffers. Two concurrent worker attempts missed readiness. A separate main-thread control completed the census and crashed in an optional later inspector query. The 63-player control reached 1,967.5 MiB, then dropped to 933.8 MiB before the explicit collection requests. The score limit was disabled after the first 63-player try reached intermission before prewarm completed.
- **[M01b · returns](PHASE2-RETURNS.md)** — All ten warmed returns cleared the sampled match roots by the second check. Heap grew 18.79 MiB from returns 2 to 10. A separate Low water trace and isolated Babylon 9.32.0 test confirmed one abandoned GPU texture handle per raw texture clone. The inferred 0.83 MiB over ten clones is separate from the unresolved script-heap rise. A menu-only control isolated two retained setup screens.
- **[S04 · complete](PHASE2-SIMULATION.md)** — 23,400 measured ticks and one separate count trace. Jasper clump exceeded budget on 54 of 4,500 sweep ticks. Of these, 33 overlapped GC or showed a large wall versus CPU gap. A seated driver made 3,001–3,335 physics queries in each of five selected ticks. Lane A can time route clearance separately before considering any change to bot frequency.
- **[R02 · geometry complete](PHASE2-VISIBILITY.md)** — In Glasswork Office, eight nearby faces covered 128 of 255 individual indoor prop tests and one of 85 repeated-model group tests. Testing the center alone or filling a window loses sight lines. An initial WebGL query series failed the result availability check. The first verified repeat classified 94 of 433 sampled draws as fully depth rejected. The reversed seats are under test.

The [lane B review](https://github.com/Dsoto1/splitters/blob/70028dc056ea687022d6e18774a80395781d75dc/docs/perf/2026-12-15-gpt-audit-review.md) and lane notes informed the split. This work adds independent measurements to the existing audit directory. Lane A retains its simulation and tooling work, and lane B retains its rendering and recorder changes. No production files, branch changes in other lanes or CI checks are requested.

## Phase 1 results

The [report](AUDIT.md) contains 32 findings and proposals with priorities, evidence, confidence, source links, risks and verification. Section 10 contains the timing and structural comparisons. Sections 12 and 13 cover concurrent work, acceptance criteria and remaining tests. The [ledger](BENCHMARKS.md) records test selections, controls, exclusions and the procedure behind each diagnostic. The Low and split-reach retries both passed the initial readiness check. The camera routes differed across configurations. Their counts do not establish a performance gain.

## Completed investigations

- Reviewed ownership, architecture, recent trains, perf-pass-2, recorder, hand alignment, split work and shelved experiments. The browser results use main before the newer body-culling change. Lane B’s [approved six steps](https://github.com/Dsoto1/splitters/blob/16ca1fde5c5c79bc444a8257ba386c172b9b8cd8/docs/QUEUE.md) are mapped to the findings in section 12.
- Built the production client. Ran focused main and WIP tests, six real-rig characterization cases, timing and queue fixtures, editor persistence and rule checks, terrain undo, large-panel DOM counts and three same-tab menu returns. A scenario test timed out under contention. All 20 tests in its file passed on rerun at the original timeout.
- Ran 32- and 96-bot wall-time measurements, five-seed clump and eight-vehicle tests, a 360-snapshot comparison, real two-seat browser probes and separate GL draw-suppressed counters. The clump ratio passed at 1.122. St. Jasper's 96-bot clump exceeded 16.67 ms on 56 of 900 ticks here.
- The first return left one disposed scene reachable. It cleared on the second return and stayed clear on the third. This short early-exit series cannot certify leak freedom.

## Outstanding findings

| Priority | Review first | Next proof |
|---|---|---|
| P0 | [E01](AUDIT.md#finding-e01) and [E02](AUDIT.md#finding-e02) — unreadable latest edits and a lost first true event | Full editor Save, reload, undo, recovery and Test with disposable documents. |
| P0 | [A01](AUDIT.md#finding-a01) and [A02](AUDIT.md#finding-a02) — early visibility while animation has yet to start | Per-life clip writes, final palettes and seat-specific first visible captures in cold and late joins. |
| P0 | [T01](AUDIT.md#finding-t01) — hitch attribution uses the wrong frame | Deterministic interval and overlap assertions before interpreting long stalls. |
| P1 | [N01](AUDIT.md#finding-n01), [N02](AUDIT.md#finding-n02), [T03](AUDIT.md#finding-t03) — paired snapshot delivery, backlog and second-camera totals | Replay burst ordering, add synchronized clocks and reconcile pass counts. |
| P1 | [A03](AUDIT.md#finding-a03), [R01](AUDIT.md#finding-r01), [S02](AUDIT.md#finding-s02), [E03](AUDIT.md#finding-e03) — repeated palettes, culling validation, movement debt and undo retention | Qualify the existing lane B work, test timed respawns and compare exact undo histories. |

## Publication checks

The four package type checks passed. The initial Node 24 pre-push run reported a content mismatch. [C05](AUDIT.md#finding-c05) isolates 26 signed-zero differences across nine conifer GLBs. A separate full `pnpm content:check` on Node 22.24.0, matching CI’s major version, passed. The Node 24 run was stopped after that result. No complete pre-push pass is claimed. The change selector found zero associated unit tests or browser flows. The [ledger](BENCHMARKS.md) explains the check results. No generated file changed.

Main advanced to `cf93faba35` during phase 1 verification. This review retains the tested base and has no check or landing request.

## Blockers and limits

This host uses SwiftShader. The fully rendered Maple split sample was unsettled and had only four renders. The longer count-only runs suppress GL draws. Neither establishes hardware FPS. The original M1 logs and 20 full pose reports were unavailable to this review. The supplied aggregates and lane B's analysis are historical. The original warning's cause and individual visible bind-pose incidents remain unassigned. WebGPU, physical GPUs, cross-browser, end-to-end online play and four seats remain unqualified.

## Next steps

1. Reproduce the P0 fixtures within the full shell. Coordinate animation, recorder, editor and shared rule tests with their current owners.
2. Run real-hardware captures on the integrated branch in both orders with body culling on and off, fixed rosters, matched routes, measured render resolution and stable input queues. Inspect input-to-presentation and GPU evidence separately.
3. Repeat 96-participant tails across seeds and networks. Run ten warmed return cycles with retainer paths and the editor Test/Back control. Preserve the separate four-seat plan. No active gameplay files are claimed by this audit.
