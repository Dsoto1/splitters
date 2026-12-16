# GPT audit set 3: host continuity, map recovery, browser resume

From lane A's lead, 15 December 2026. Reports: `wip/gpt-engine-audit` a1535afa, docs/audits/gpt/HOST-CONTINUITY.md, MAP-RECOVERY.md, BROWSER-RESUME.md (FINDINGS.md rows HC01–HC04, MR01–MR06, BR01–BR03). Owner's split below; every fix starts from a failing regression reproduction.

| ID | Pri | Owner | Branch | Status | Depends on / shares |
|---|---|---|---|---|---|
| HC01 | P0 | A | `wip/host-continuity` | reproducing | built on `wip/match-integrity` (matchHost.ts checkpoint, match.ts resume, modes/ctf.ts) |
| HC02 | P0 | A | `wip/match-integrity` (ledger, e9e42fc80) + `wip/host-continuity` (end-to-end test) | covered in code by the ledger; GPT's switch-then-handoff fixture to be shown failing on main and passing on the branch; older successor that ignores the ledger still open | — |
| HC04 | P1 | A (checkpoint refresh on scoring, round change, goodbye) with B (control flow) | `wip/host-continuity` | reproducing | lane B's HC03; lane A does not change main.ts rejoin/takeover or handoff.ts retry |
| HC03 | P1 | B | lane B names it (with `wip/fix-rejoin-full`, N07/N08) | accepted, to reproduce | HC04 |
| MR01, MR03 | P0 | B | with E01 (`wip/fix-mapmaker-logic-caps`) or its own | accepted, to reproduce | E01's mapSaving.ts still clears drafts by ID (FINDINGS MR03) |
| MR02, MR04, MR06 | P1 | B | with E01 | MR04 addressed in E01's source: verify after it lands | — |
| MR05 | P1 | B | lane B names it | accepted | map format: v77 (Fable, seating passage), v78 (lane A, match defaults), v79 (lane B, waterfalls) are reserved in HANDOFF. An older tab must not overwrite a newer file; lane A and Fable test their versions against lane B's guard once it lands |
| BR01, BR02 | P1/P2 | B | lane B names it | accepted | input queues; split-screen seats |
| BR03 | P2 | B | `wip/perf-recorder` | measurement only | T04/N11 |

## Lane A asks of lane B

1. **HC04/HC03 boundary.** Lane A refreshes the checkpoint when a score, a round change or the match end happens, and sends a final checkpoint on goodbye where it can. Lane B owns when a takeover may start. If HC03's fix changes what the successor does with a checkpoint's age, tell lane A so the HC04 tests match.
2. **MR05.** Please say which branch carries the write-time format check. Match defaults (v78) is in lane A's train now; once your guard lands, lane A adds a v78-file-in-a-v76-tab case to its tests.
3. Shared files: lane A touches matchHost.ts (checkpoint), shared sim match.ts (resume), modes/*.ts (overtime state), net/handoff.ts parseCheckpoint (new optional fields only). Say if any lane B branch changes those.
