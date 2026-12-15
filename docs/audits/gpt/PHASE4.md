# Phase 4 · Integrated performance and stability

[Audit status](STATUS.md) · [Phase 3](PHASE3.md) · [Owner’s M1 Pro baseline](M1-BASELINE.md)

**Prepared on 15 December 2026.** Four investigations now have collectors or evidence readers and repeatable offline controls. No Phase 4 game, browser or server measurement ran. The integrated tests remain pending. The Phase 3 watch is separate.

The [four original recordings](M1-BASELINE.md) change the emphasis for the first live run. **Separate sustained frame pacing from individual stalls.** Maple B had 299 intervals over 50 ms and Jasper B had 61. Even excluding every interval over 50 ms leaves means of 42.71 and 38.34 ms. For direct comparison, measure an ordinary unperturbed run first. Record deliberately induced stalls in separate trials.

## Preparation results

| Investigation | Evidence from the offline controls | What the integrated trial must add |
|---|---|---|
| [1 · Split-screen stress](PHASE4-SPLIT.md) | 12 scripted cases accepted. 36 invalid traces or uses rejected. Cases cover pacing, respawn and round boundaries. | Real one- and two-seat sessions, both seat orders, separate camera counts and matched lifecycle events. Three and four seats remain projections. |
| [2a · Reconnect and identity](PHASE4-RECOVERY.md) | 10 clean host-model schedules passed. All five fault types were detected. The reader recovered the three stale poses from the archived slot reuse case. | Confirm the active connection after every handoff, test ordinary loss, and sample both reused and continuously held slots. |
| [2b · Network load and prediction](PHASE4-NETWORK.md) | Read back 43,500 archived messages per compression path. The same acknowledgement could represent six discarded commands, six unresolved commands or no loss. | Capture sends, disconnects, queue decisions and acknowledgements together. Measure packet egress independently of application payload. |
| [3 · Long sessions and map changes](PHASE4-ENDURANCE.md) | 25 synthetic histories yielded 5 clear, 9 alert and 11 inconclusive outcomes as expected. The detector distinguished warm-up from repeated growth. | Run an uninterrupted 30-minute measured session, repeated returns, then alternating maps. Capture interruptions, worker exits and late retention. |
| [4 · Startup and input](PHASE4-LOADING.md) | Four simulated routes passed. 18 negative cases were rejected. A late network completion stayed out of the earlier byte total. | Confirm actual input, session progression and a later scene frame on cold and warm runs. Record Character Select separately. |

Counts above refer to fixture checks and archived evidence. Each report describes the controls, tested conditions and untested paths. There is no combined product pass rate.

## Execution order

1. **Protect the Phase 3 comparison.** Complete the relevant integrated checks before using those runs as a reference. Keep the 63-combatant Jasper fixture fixed at two active humans and 61 bots. Validate that total using the host roster. The historical recorder’s avatar count cannot certify it. If needed, add a 64-person control separately.
2. **Recheck the exact source.** Use a clean, detached checkout of a verified GitHub main commit. Confirm [enabled body culling](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/view.ts#L1419-L1424) and the full recorder, including per-camera counts and [T01](AUDIT.md#finding-t01). Check integration of the particular fix under test. The preflight screened out [6842bdc8](https://github.com/Dsoto1/splitters/tree/6842bdc8ba80bcee9e5d90aa4a61658d440963ad) because [the timing probe](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/perfProbe.ts#L150-L166) still attaches a previous interval to current work and [the recorder](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/perfRecorder.ts#L46-L68) lacks the revised fields. This was the expected outcome.
3. **Run correctness controls first.** Check N07 and N09 after their respective fixes. Verify N03 and N04 before evaluating smaller dispatch costs. Resolve missing or inconsistent evidence before timing a change. A disappeared actor, dropped input or inaccessible menu can produce a misleadingly fast result.
4. **Measure one heavy workload at a time.** Use a complete fresh production build and matching runtime asset version. Keep untimed causal controls separate from performance trials. Alternate A/B order and reverse the seat order. Keep failures and partial runs. Compare cold to cold and warm to warm. Use the same device for hardware comparisons.
5. **Report each result separately.** Save commit and build identifiers, machine, browser, renderer, canvas size, device scale, quality, switches, clocks, map, mode, seed, actual humans and bots, seat order, warm-up, run length, interruptions, error counts and excluded observations. If main changes between matched runs, re-establish a matched pair or keep the results separate.

## Local diagnostics and limits

The existing audit claim permits Markdown publication. Executables, test data and raw exports stay outside Git. The local entry point is `node validate.mjs` in `work/p4` after loading `work/env`. It checks the detached source, rejects an incorrect SHA or branch checkout, syntax-checks the track modules, runs each offline suite twice and compares exact outputs. All five suites repeated identically on Node 24.22.3. The preflight and source checks are separate from the control counts.

For a later live run set `MAIN_TREE` and `MAIN_SHA` to the selected detached worktree and full GitHub commit. Review the source before running `node preflight.mjs --live`. It verifies the remote, clean checkout and known source patterns. A rewritten equivalent needs a manual comparison and an updated matcher. A matching pattern cannot prove runtime behavior. Build the full client from that revision with frozen dependencies and inspect the served version before any page capture. Use the procedures in the linked reports. The scripts are local aids. The reports describe the schedules and data contracts for independent review.

**Outstanding work.** Split capture requires a prepared worker session and actual life and round changes. The network reader requires an independent capture of sends and queue decisions. The reconnect adapter has only run with stand-ins. Real browser startup, input lock, endurance and physical presentation remain unverified. Software timing cannot establish a hardware frame rate. The existing Phase 3 automation covers its original four checks only.
