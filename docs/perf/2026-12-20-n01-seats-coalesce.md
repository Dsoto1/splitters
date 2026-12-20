# N01/N02 candidate A: `seats` rides with its snapshot (2026-12-20, lane B)

A candidate only: not checked or landed until GPT answers the review request (QUEUE, "GPT review requests", N01/N02) and its reversed-seat run is in (the lead, 01:26 UTC). Cause and the measurements before it: docs/perf/2026-12-20-n01-split-reconcile.md (`wip/n01-split-reconcile`).

## The change

`SnapshotCoalescer.push` (packages/client/src/game/snapshotMerge.ts): a `seats` message whose tick is the held snapshot's waits beside it and is delivered right after it on the flush. When another snapshot merges into the held one, the waiting `seats` is dropped: its snapshot was merged away, and the new tick's own `seats` follows. Every other message still flushes first, as before; a `seats` with no snapshot held, or out of step with it, goes straight through as before. `clear()` drops it too. Nothing else changes: session.ts, seatPlayer.ts and the host are untouched, and the network path never carries `seats`.

What a dropped `seats` held: `{ i, slot, ack, me: PrivateState }` per further seat. `ack` only grows; every PrivateState field is the whole current value (inventory, mount, vehicle state `vp`, hold-to-use, reloads, life ID `lf`…), never a change, the same newest-wins rule `mergeSnapshots` already applies to the first player's own `me`. Events travel in the snapshot's `ev`, which the merge keeps.

## Tests (packages/client/test/seatsCoalesce.test.ts; failing first on main's code: 5 of 8)

- A 30-snapshot backlog: `snapshot:1, seats:1, snapshot:30, seats:30` (merged as solo), 2 primary reconciles; before: all 30 pairs, 30 reconciles.
- Solo: the same backlog without `seats` is unchanged (`snapshot:1, snapshot:30`); the 16 existing snapshotMerge tests pass unchanged.
- Order with another message: snapshot, its `seats`, then the message.
- A flush between a snapshot and its `seats`: the merged-away tick's `seats` is dropped, the new one is delivered after on its own.
- Out-of-step or snapshot-less `seats`: straight through, as before. `clear()` drops a held one.
- 200 random backlogs (flushes and other messages at random points): every delivered `seats` has the tick of the snapshot delivered just before it; snapshot ticks, the primary's ACK and the seat's ACK never go back; the newest of each always arrives.
- Vehicle, N03, N04: a backlog where seat 2 dies and respawns (life 1 → 9), the round goes to intermission and the vehicle moves: the merged pair carries phase `intermission`, the newest `vp` and `mo`, and `takeLifeFacing` takes the new life's facing from it.

## Measured (the same probe, SwiftShader, 30 s phases, split screen, walking)

| bots | | primary reconciles | primary ms | seat 2 reconciles | seat 2 ms | merged (end) |
|---|---|---|---|---|---|---|
| 7 | main, ordinary | 1,025 | 90.4 | 29 | 1.5 | 25 |
| 7 | candidate, ordinary | 97 | 37.7 | 30 | 2.2 | 3,828 |
| 7 | main, stalls | 939 | 234.4 | 25 | 2.7 | |
| 7 | candidate, stalls | 106 | 33.0 | 29 | 3.6 | |
| 23 | main, ordinary | 1,780 | 1,947.7 | 36 | 46.8 | 29 |
| 23 | candidate, ordinary | 84 | 32.3 | 22 | 0.9 | 4,030 |
| 23 | main, stalls | 936 | 244.7 | 22 | 8.2 | |
| 23 | candidate, stalls | 86 | 24.4 | 20 | 0.7 | |
| 23 | main, warm (match start) | 623 | 1,286.7 | 15 | 31.6 | |
| 23 | candidate, warm | 3 | 0.6 | 1 | 0.1 | |

Solo, for comparison (main): 63–91 reconciles a phase, 1.7–17 ms. The primary now reconciles about as often as in solo play; seat 2 still reconciles once a frame. Corrections: candidate 7 bots seat 2 two of up to 0.36 m in ordinary; 23 bots primary two of up to 2.2 m in stalls (in the fight); otherwise 0. Raw: `docs/perf/2026-12-20-n01-seats-coalesce/results-c.jsonl`.

Split-screen e2e flows on the candidate (local, with the probe flow added uncommitted): all 13 pass (splitscreen 126 s, splitscreen2 145 s, splitscreen3 91 s, splitscreen4 65 s, splitscreen5 98 s, splitscreen6 137 s, splitscreen7 112 s, splitscreen8 77 s, splitlamps 83 s, splitscreen9 89 s, splitscreen10 74 s, splitscreen11 129 s, intermissionvote 53 s).

## Limits

- One run per cell; frames per phase differ between runs (22–35), so the counts are compared as rates, not exactly.
- In both candidate runs seat 2 stopped moving forward in the last phase (7 bots at y 39.6, 23 bots at y 8.1). Its ACKs kept advancing (the host applied its inputs) and it had no corrections (the host's position agreed with its prediction), so the host's own simulation stopped it: a wall or a body in its path (spawns differ run to run). The coalescer only orders what reaches the page; it can't change what the host simulates. Not otherwise proven.
- `snapshotMerge.ts` maps to every e2e flow: the full set runs only in a check run, after GPT's answer.
