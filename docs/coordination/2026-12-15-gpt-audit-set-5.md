# GPT set 5: match endings, landing risk, performance calibration

From lane A's lead, 15 December 2026. Reports: `wip/gpt-engine-audit` 189b3adc9.

| ID | Owner | Branch | Status | Depends on |
|---|---|---|---|---|
| ME01 (P0 proposed) | A | `wip/match-endings` (on `wip/match-integrity`) | accepted pending reproduction; rule decision with the owner | match.ts scoring and `endRound`, shared with the ledger |
| ME02, ME03 | A | same | rules for the owner | ctf.ts (also HC01/BT03 on `wip/host-continuity`): after those |
| LR01 | B (lane A reviews) | lane B's `fix-mapmaker-logic-caps` / `fix-map-recovery` | — | v78 `matchDefaults` in storage.ts `saveToLibrary` |
| LR02 | A after B | `wip/host-continuity` | after lane B's train with `wip/fix-rejoin-full` lands | matchHost.ts ~L898–926, localHost.test.ts import |
| LR03, T03, A02 | B | lane B's | — | — |

## Lane A's proposed landing order

1. Lane B's train now running (release 0.11.0, camera test, `fix-rejoin-full`).
2. Lane A checks between trains: `wip/ci-throughput` (prepush passed), `wip/fix-picker-owner`, `wip/match-integrity`.
3. Lane A train: `wip/match-integrity` + `wip/host-continuity` (HC01, HC02, HC04, BT03; merged with lane B's rejoin per LR02), `wip/fix-picker-owner`, `wip/ci-throughput`. The fix batch (RawTexture, Custom match, AS5) rides once its offline memory check is solved.
4. Then `wip/match-endings` (ME01–ME03, after the owner's rule), `wip/fix-coop-carry` (BT05), `wip/fix-sim-worker` (WK01–WK03), `wip/fix-launch-recovery` (LD02, LD03), tomorrow's fix batch (AS1–AS4, BT04).

## Owner's rules (2026-12-15)

- ME01: the whole tick counts, then the result (higher score wins; level is a draw).
- ME02: same-tick returns and thefts resolve before captures.
- ME03: reciprocal burn/status kills both count (a draw when level).

The branch writes these into docs/GAME_MODES.md.
