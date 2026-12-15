# Tile Trigger independent audit status

**15 December 2026 · Investigation complete in the main code paths. Benchmark collection and report verification in progress.**

This branch, `wip/gpt-engine-audit`, is for documentation and oversight. The runtime baseline is [066948e49c](https://github.com/Dsoto1/splitters/tree/066948e49c04dbc02879c09ba0fcf03947039b7f). Lane B's later performance work is explicitly separated. The scope is limited to this directory and its coordination entry in HANDOFF. No project code, maps or content changed. No request to check or land.

## Completed investigations

- Reviewed architecture, ownership, the recent train, split and recorder branches, rejected experiments and the historical hardware summary.
- Built main. Ran selected main and branch tests, real-rig animation reproductions, offline simulation and snapshot benchmarks, timing and queue fixtures, and editor persistence, logic and history tests.
- Collected a fully rendered but unsettled two-seat SwiftShader window and longer structural samples. A software GPU cannot certify hardware performance.

## Findings under review

- A01 and A02 — a fresh body can open its pose gate while the scene still skips animation. A counted pose or a diagnostic warning alone cannot prove what reached a player's screen.
- T01 and N01 — a hitch can be paired with the following frame's work. Extra seat messages can flush every pending snapshot even when the merge counter is zero.
- E01 and E02 — two ordinary edits can produce unreadable latest saves. Thirty false checks can consume a rule's allowance before its first true event.
- S02 — deferred movement can survive a life transition in a controlled test.

## Blockers and next steps

Finish split configurations, lifecycle checks, evidence tables and independent recommendations. Physical GPU traces, cross-browser confirmation and the raw original pose and hardware captures remain outside this host's evidence. No production repair has been attempted.
