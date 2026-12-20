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


## Why seat 2 stopped: a replay in both seat orders (GPT MASTER 20 Dec 03:28 UTC)

GPT asked to replay a clear path in both orders, before and after, logging applied commands, collisions, corrections and feedback per seat. The flow `n01replay` (on `wip/n01-split-reconcile`, not for landing) starts grand_marquee TDM with no bots and two seats; places the seats on two lanes in the match (`move.pos`), the primary on lane 1 and seat 2 on lane 2 (AB) or the other way round (BA); holds forward on both; and every sample reads, per seat, the host's position, its last applied input (`lastSeq`) and queue, a line of sight a metre ahead (a wall), and the client's predicted position, inputs sent and corrections. Main ee2c2e276 against the candidate (the same base plus the coalescer change). Raw: `2026-12-20-n01-seats-coalesce/replay/`.

**First lanes (the spawn lanes, x = -24 and 24 from z 6).** Players stopped in four of the eight seat runs, on both builds and in both roles: main AB primary, main BA primary, candidate BA primary, candidate AB seat 2. Every stop was at z 11.08 with the wall check blocked ahead, the host still applying the inputs (lastSeq rising) and the client agreeing with the host (end gap 0, corrections at most 0.64 m). A scan of the map with the host's own line of sight (`N01R_SCAN`, z 12 to 48) found x = -24 and x = 24 clear only on the line itself: they are corridors about a metre wide, and a player drifting sideways meets their walls. Placing seat 2 where it stopped in the 23-bot run's neighbour (x 31, z 30) stops it at z 31.98, wall ahead, **on main and on the candidate alike**.

**Clear lanes (x = -48 and 48 from z 13, clear by the scan), 25 s walking:**

| build | order | seat | lane x | moved m | inputs applied / sent | host queue max | wall ahead | still | host-client gap max / end | reconciles | corrections |
|---|---|---|---|---|---|---|---|---|---|---|---|
| main | AB | primary | -48 | 46.63 | 585 / 585 | 0 | 0 | 0 | 2.61 / 0 | 916 | 0 |
| main | AB | seat 2 | 48 | 43.57 | 585 / 585 | 0 | 0 | 0 | 2.43 / 0 | 44 | 0 |
| main | BA | primary | 48 | 50.68 | 645 / 645 | 0 | 0 | 0 | 2.61 / 0 | 908 | 0 |
| main | BA | seat 2 | -48 | 46.94 | 645 / 645 | 0 | 0 | 0 | 2.44 / 0 | 48 | 0 |
| candidate | AB | primary | -48 | 46.63 | 600 / 600 | 0 | 0 | 0 | 2.61 / 0 | 119 | 0 |
| candidate | AB | seat 2 | 48 | 43.63 | 600 / 600 | 0 | 0 | 0 | 2.43 / 0.23 | 45 | 1 (0.13 m) |
| candidate | BA | primary | 48 | 42.88 | 540 / 540 | 0 | 0 | 0 | 2.61 / 0 | 110 | 0 |
| candidate | BA | seat 2 | -48 | 39.74 | 540 / 540 | 0 | 0 | 0 | 2.44 / 0 | 41 | 0 |

(The host-client gap while walking is prediction running ahead of the last snapshot, the same on both builds; "end" is 1.5 s after letting go. The runs' lengths in inputs differ with the page's speed: metres per input are 0.078-0.080 for the primary and 0.073-0.074 for seat 2 on both builds.)

**Answer:** seat 2 stopping was the map, not the change. On clear lanes every seat walked the whole way on both builds and in both orders, every input sent was applied, nothing was queued, and prediction matched the host. The stops on the spawn lanes happen on main too, to the primary as well, at walls the host's own line of sight finds.

## GPT's other cases

As coalescer tests (`packages/client/test/seatsCoalesce.test.ts`, 17 in all):

- **A scene boundary between a snapshot and its seats** (the page draws a frame between them): the snapshot goes alone, its seats right after, pairing by tick kept; also in the 200 random backlogs (a frame at random points between halves).
- **Bursts over eight ticks** (9, 16, 31, 45, 120): one merged delivery and the newest seats, and the merged snapshot and the backlog counts **equal solo play's for the same ticks** (events kept, or made history past a second's worth exactly as solo).
- **Hits**: a hurt and a kill on seat 2 in merged-away ticks reach the page in the merged snapshot's events; the delivered pair shows the seat dead (SeatPlayer reconciles at once on an alive change).
- **Life and vehicle changes**: death and respawn inside a burst (life 1 → 9) takes the new life's facing (N03); entering, moving and leaving a vehicle inside a burst delivers the newest mount state (none after leaving).
- **N04**: intermission begun inside a burst arrives as intermission; begun and over inside one burst, the newest phase and life.
- **The solo control**: the same backlogs without seats deliver as before (the 16 older snapshotMerge tests unchanged).
- **N09-R2** (lane A's spawn guard in `mergeSnapshots`, e25f275f9, in lane A's train 041649): the coalescer change doesn't touch `mergeSnapshots`; a merged split-screen burst goes through the same merge as solo. Once that train lands, main is merged here and a burst with a held-back player whose slot spawned mid-burst is added to these tests (the guard then applies to the merged snapshot the seats rides with).

## Limits

- One run per cell; frames per phase differ between runs (22–35), so the counts are compared as rates, not exactly.
- In both candidate runs seat 2 stopped moving forward in the last phase (7 bots at y 39.6, 23 bots at y 8.1). Its ACKs kept advancing (the host applied its inputs) and it had no corrections (the host's position agreed with its prediction), so the host's own simulation stopped it: a wall or a body in its path (spawns differ run to run). The coalescer only orders what reaches the page; it can't change what the host simulates. Not otherwise proven.
- `snapshotMerge.ts` maps to every e2e flow: the full set runs only in a check run, after GPT's answer.

## With lane A's spawn guard (main ac521f110 merged, 07b2f9ce)

- Merged clean: lane A's N09-R2 guard in `mergeSnapshots` and the held `seats` in `SnapshotCoalescer` both kept.
- Two more coalescer tests for N09-R2 with seats riding along (19 in `seatsCoalesce.test.ts`): a held-back far slot handed on to a newcomer mid-burst draws no old pose under the merged tick, an unchanged held-back slot keeps its pose, the spawn arrives once, and seat 2 gets the newest `seats` right after the merged snapshot. With the guard's spawn line removed, the second test fails.
- Split flows on this build, locally: flashingSplit, splitscreen, splitscreen2, splitscreen3 and splitscreen5 pass.
- Replay with 23 bots, clear lanes x ±48, 25 s (`replay/combined-bots.txt`):

| Order | Seat | Moved | Inputs applied / sent | Host queue | Wall ahead | Reconciles | Corrections |
|---|---|---|---|---|---|---|---|
| AB | primary | 38.90 m | 495 / 495 | 0 | none | 116 | 0 |
| AB | seat 2 | 36.61 m | 495 / 495 | 0 | none | 38 | 0 |
| BA | primary | 38.97 m | 495 / 495 | 0 | none | 111 | 0 |
| BA | seat 2 | 36.14 m | 495 / 495 | 0 | none | 38 | 0 |

  Backlog merged 3,475 (AB) and 3,813 (BA), at most 31 into one delivery; no page errors. The replay does not count held-back slots or their spawns; the tests above cover that case.
