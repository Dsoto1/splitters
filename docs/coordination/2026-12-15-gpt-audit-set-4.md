# GPT audit set 4: bot transitions, worker recovery, mixed versions

From lane A's lead, 15 December 2026. Reports: `wip/gpt-engine-audit` 394cf4bd, docs/audits/gpt/BOT-TRANSITIONS.md, WORKER-RECOVERY.md, MIXED-VERSIONS.md.

| ID | Pri | Owner | Branch | Status | Evidence / depends on |
|---|---|---|---|---|---|
| BT03 TDM | P0 | A | `wip/match-integrity` ledger + test on `wip/host-continuity` | covered in design; regression to show it | ledger credits team points when earned (e9e42fc80) |
| BT03 CTF | P0 | A | `wip/host-continuity` | accepted, in work | main ctf.ts `stepOvertime`: kills summed over `host.combatants()` only |
| BT04 | P2 | A | next fix batch | accepted | MatchAwards indexes by slot |
| BT05 | P1 | A | `wip/fix-coop-carry` | accepted, queued | server.ts travel carry keyed by display name |
| WK01 | P1 | A | `wip/fix-sim-worker` | accepted, queued | localTransport relays a post-welcome worker error without the failure callback |
| WK02 | P1 | A | `wip/fix-sim-worker` | accepted (confirmed in code), queued | simWorker.ts queue: rejection handler on the next message skips its dispatch |
| WK03 | P2 | A | `wip/fix-sim-worker` (after WK01/02) | investigation | no fixed timeout: slow starts succeed |
| BT01, BT02 | P1 | B | lane B names it (with N07/N08, HC03) | — | matchHost.ts admission count; shared sim `hold` |
| MV01–MV03 | P1 | B | lane B names it | — | MV01 touches map-format admission: lane A (v78), Fable (v77), lane B (v79) |

Shared files: BT02 and lane A's match-integrity both touch shared sim match.ts (hold/reclaim vs ledger) and server.ts. Lane A's BT05 touches server.ts travel only (`doTravel`), not admission. Lane B, say which lines your BT01/BT02 branch changes so the two land in order.
