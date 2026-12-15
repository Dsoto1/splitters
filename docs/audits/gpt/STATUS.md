# GPT audit status

**15 December 2026 · Phase 3 awaiting integration · Phase 2 complete · [Initial audit](AUDIT.md) · [Benchmark ledger](BENCHMARKS.md)**

Use branch `wip/gpt-engine-audit` in `Dsoto1/splitters`. Its purpose is independent engineering review. All phase 2 publications are Markdown in `docs/audits/gpt/`. Phase 1 also has a coordination entry in HANDOFF. No production changes, merges, check branches, pull requests or queue submissions were made by this audit.

## Phase 3 · Independent verification

**Waiting for the recorder on main.** At [051c48a5](https://github.com/Dsoto1/splitters/tree/051c48a5144a284e00f601dfa31e1ceec4780ca9) body culling is enabled. The revised recorder with T01 remains outside this history. **No Phase 3 game measurements or fix verdicts yet.** [Evidence, calibration results and exact replay conditions](PHASE3.md).

| Requested check | Completed so far | Next step on the integrated build |
|---|---|---|
| 63-player, two-seat St. Jasper’s | Calibrated source mapping and minor-GC filtering on a synthetic control. Profile reads induced major GC. One fresh-page control counted the profiler stop inside the trace. | With the revised recorder, repeat the census and capture full natural major cycles without intermediate profile reads. |
| Depth queries | Prepared camera-specific culling counters and retained the original draw filters and both seat orders. | After the recorder lands, confirm that each camera ran body culling and count completed query pairs separately. |
| Route timing and FitCheck | Recovered 26 run descriptions and all five driver ticks. Current mounted refresh remains synchronous. | After both lane B prerequisites and lane A’s timer and incremental refresh land, replay the same seeds and indices. |
| RawTexture and menu setup | Replayed old positive and negative controls. Both original retention paths remain in the inspected sources. | As each fix integrates after the recorder, test real effect exercise and disposal, then old setup screens and panels after leaving. Report separately. |

The audit branch is documentation only. Each result will name its own integrated main revision. Waiting work stays open if changes land on different trains. All figures below describe earlier phases.

## Phase 2 results and decisions

| Investigation | What the measurements support | Next decision |
|---|---|---|
| [S04 · 96 combatants](PHASE2-SIMULATION.md) | 23,400 timed ticks and a separate call trace. Jasper clump exceeded 16.67 ms on 54 of 4,500 sweep ticks. A seated driver made 3,001–3,335 physics queries on each of five selected ticks. | **P1** · Time periodic clearance separately from path search in lane A’s existing work. Keep general bot frequency unchanged pending that measurement. |
| [M01a · Jasper memory](PHASE2-MEMORY.md) | At 63 players the page reached 1,967.5 MiB, then read 933.8 MiB before the requested collections. After collection the 32- and 63-player runs held 331 and 412 MiB of identifiable buffers, respectively. | **P1** · Pair lifecycle checkpoints and collection intervals with the exact hardware frame before assigning the M1 stall. |
| [M01b · Ten warmed returns](PHASE2-RETURNS.md) | No sampled old match roots at the second checks. Script heap rose 18.79 MiB from return 2 to 10. A separate match and a standalone Babylon control isolated one abandoned internal texture per raw clone. A menu-only control isolated the first and latest setup screens. | **P1** · Trace heap growth between comparable delayed returns. **P2** · Verify the ripple texture fix independently of setup cleanup. Ten 128 × 128 clones account for an estimated 0.83 MiB in the texture model. |
| [R02 · Visibility](PHASE2-VISIBILITY.md) | Up to eight local wall faces covered 128 of 255 individual indoor prop tests on Glasswork Office, but only one of 85 repeated-model groups. In four Jasper frames 278 of 1,686 selected draws failed only on depth. One 41,643-triangle mesh passed outdoors and failed indoors in both seat orders. | **P2 research** · Quantify which real batches a conservative selector can remove. Keep cameras independent and defer runtime culling until moving-image comparisons and timing justify it. |

## Coordination and baseline

The measured package sources and maps are [main at 066948e49c](https://github.com/Dsoto1/splitters/tree/066948e49c04dbc02879c09ba0fcf03947039b7f). [Main advanced to 051c48a5](https://github.com/Dsoto1/splitters/compare/066948e49c04dbc02879c09ba0fcf03947039b7f...051c48a5144a284e00f601dfa31e1ceec4780ca9) during the audit. That train changed the client, including body culling, split-screen handling, session, audio and recorder work. The shared simulation, server, lockfile and liquid material sources used here were unchanged between those pins. Keep the browser results tied to the measured version.

The [lane B review](https://github.com/Dsoto1/splitters/blob/70028dc056ea687022d6e18774a80395781d75dc/docs/perf/2026-12-15-gpt-audit-review.md) and [later queue snapshot](https://github.com/Dsoto1/splitters/blob/2a6a1ab6d5919c647c91b1450b96f46bc5fbcabb/docs/QUEUE.md) assign S03/S04 to the existing bots helper and show first-pose work in progress. [T01 recorder alignment](https://github.com/Dsoto1/splitters/commit/2cde239039ad8f1387835462021891bc4bbacb27) and [A05 per-seat sizing](https://github.com/Dsoto1/splitters/commit/b242f4e19c7b171cbd23c1fa121e86d5cf73e587) are visible in lane B history. The references identify owners and active work. These measurements do not qualify their changes.

## Phase 2 recommendations at publication

1. **Protect existing P0 work.** Keep editor save integrity, first-event delivery, first visible pose and recorder alignment with their present owners. Independently rerun their fixtures after integration.
2. **Lane A’s S03/S04 owner** can add mounted clearance counts and a separate timer to the existing replay. Preserve the original order, rotate cold-process order and compare both raw and screened tails. Validate behavior before changing route scheduling.
3. **The client memory owner** can add matched delayed snapshots to the current instrumentation. A separate dependency reproduction needs no changes to gameplay or renderer code. Coordinate any eventual liquid-material or menu fix with the owners of those files.
4. **Renderer research** can use the recorded views as adverse cases after the active renderer and recorder changes settle. Keep the two-seat order reversal, transparent openings, mixed batches and moving-camera controls. No portal or culling implementation is requested.

## Open evidence and limits

The original M1 trace and 20 full pose reports were unavailable. Script growth after warm returns, the exact share of slow ticks attributable to clearance, and the cost of a conservative visibility selector remain open. Software WebGL results support counts only. Recheck integrated builds on physical GPUs, with a real recorder trace, across both seat orders and stable input queues. Compare online play separately. Four-seat behavior, WebGPU and cross-browser performance remain unqualified.

The 63-player control used an in-memory score-limit override because the initial match ended before prewarm. Browser exclusions include two Jasper worker attempts under contention that missed the warm gate, an optional object query that crashed the main-thread control after its memory census, and unfinished WebGL results. These exclusions and the successful controls are described in the individual reports. No unready depth result was treated as hidden geometry.

## Publication checks

Phase 2 used Node 22.24.0 for the changed-file selectors. `pnpm ci:plan`, `pnpm test:changed` and `pnpm e2e:changed` returned successfully with zero mapped unit tests or browser flows. The benchmark and browser experiments in the reports ran separately. All phase 2 paths were checked against the initial audit commit, including whitespace and report links. The branch is for oversight, with no landing request.

## Phase 1 results

The [phase 1 report](AUDIT.md) contains 32 findings and proposals with priorities, evidence, confidence, source links, risks and verification. Section 10 contains the timing and structural comparisons. Sections 12 and 13 cover concurrent work, acceptance criteria and remaining tests. The [ledger](BENCHMARKS.md) records test selections, controls, exclusions and the procedure behind each diagnostic. The Low and split-reach retries both passed the initial readiness check. The camera routes differed across configurations. Their counts do not establish a performance gain.

### Completed phase 1 investigations

- Reviewed ownership, architecture, recent trains, perf-pass-2, recorder, hand alignment, split work and shelved experiments. The browser results use main before the newer body-culling change. Lane B’s [approved six steps](https://github.com/Dsoto1/splitters/blob/16ca1fde5c5c79bc444a8257ba386c172b9b8cd8/docs/QUEUE.md) are mapped to the findings in section 12.
- Built the production client. Ran focused main and WIP tests, six real-rig characterization cases, timing and queue fixtures, editor persistence and rule checks, terrain undo, large-panel DOM counts and three same-tab menu returns. A scenario test timed out under contention. All 20 tests in its file passed on rerun at the original timeout.
- Ran 32- and 96-bot wall-time measurements, five-seed clump and eight-vehicle tests, a 360-snapshot comparison, real two-seat browser probes and separate GL draw-suppressed counters. The clump ratio passed at 1.122. St. Jasper's 96-bot clump exceeded 16.67 ms on 56 of 900 ticks here.
- In the initial three-return test the first return left one disposed scene reachable. It cleared on the second return and stayed clear on the third. This short early-exit series cannot certify leak freedom.

### Original high-priority findings for requalification

| Priority | Review first | Next proof |
|---|---|---|
| P0 | [E01](AUDIT.md#finding-e01) and [E02](AUDIT.md#finding-e02) — unreadable latest edits and a lost first true event | Full editor Save, reload, undo, recovery and Test with disposable documents. |
| P0 | [A01](AUDIT.md#finding-a01) and [A02](AUDIT.md#finding-a02) — early visibility while animation has yet to start | Per-life clip writes, final palettes and seat-specific first visible captures in cold and late joins. |
| P0 | [T01](AUDIT.md#finding-t01) — hitch attribution uses the wrong frame | Deterministic interval and overlap assertions before interpreting long stalls. |
| P1 | [N01](AUDIT.md#finding-n01), [N02](AUDIT.md#finding-n02), [T03](AUDIT.md#finding-t03) — paired snapshot delivery, backlog and second-camera totals | Replay burst ordering, add synchronized clocks and reconcile pass counts. |
| P1 | [A03](AUDIT.md#finding-a03), [R01](AUDIT.md#finding-r01), [S02](AUDIT.md#finding-s02), [E03](AUDIT.md#finding-e03) — repeated palettes, culling validation, movement debt and undo retention | Qualify the existing lane B work, test timed respawns and compare exact undo histories. |

### Phase 1 build checks

The four package type checks passed in phase 1. The initial Node 24 pre-push run reported a content mismatch. [C05](AUDIT.md#finding-c05) isolates 26 signed-zero differences across nine conifer GLBs. A separate full `pnpm content:check` on Node 22.24.0, matching CI’s major version, passed. The Node 24 run was stopped after that result. No complete pre-push pass is claimed. The change selector found zero associated unit tests or browser flows. The [ledger](BENCHMARKS.md) explains the check results. No generated file changed.
