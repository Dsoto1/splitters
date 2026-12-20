# N01/N02: split screen's reconcile imbalance (2026-12-20, lane B)

Investigation only: nothing here changes what the game does. Probe and test live on `wip/n01-split-reconcile`; the remedy at the end is a proposal for the lead and a GPT review, not a change.

## What GPT saw (PHASE4-SPLIT.md, AB order)

In a two-seat couch match the session's own player (the primary seat) reconciled about 280 times as often as the second seat (6,221 against 22 in ordinary play; 37,822 against 122 with induced stalls), while both sent the same 330 inputs. GPT measures the reversed order (BA); this note does not repeat it.

## Cause

Four pieces of code, read together:

1. **The host sends `seats` after every snapshot.** `MatchHost` (packages/client/src/game/matchHost.ts:450): `if (this.seats.size) this.sink.local({ t: 'seats', tick: match.tick, s: this.seatStates(match) })`, right after the snapshot of that tick. Solo play has no seats and sends none.
2. **The coalescer flushes before any non-snapshot message.** `SnapshotCoalescer.push` (packages/client/src/game/snapshotMerge.ts:138): a message that isn't a snapshot first delivers what is held, then itself. The first snapshot of a burst goes straight through and arms the flush; later ones are merged. With a `seats` after every snapshot, nothing is ever held long enough to merge: in split screen **every snapshot is delivered on its own**, however far behind the page is.
3. **The session reconciles its own player before any non-snapshot message.** `Session.onMessage` (packages/client/src/game/session.ts:3063): `if (msg.t !== 'snapshot') this.reconcileLocal();`. The snapshot case only stores `toReconcile` (reconciling at once only for a fresh life, an alive/dead change, a vehicle). So the stored reconcile runs at the next `seats`: **once per snapshot** for the primary.
4. **A SeatPlayer reconciles once per frame.** `SeatPlayer.state` (packages/client/src/game/seatPlayer.ts:388) pairs the `seats` half with the snapshot half of the same tick and stores the newest; `SeatPlayer.frame` reconciles it (line ~752). So the second seat reconciles **once per frame** whatever the backlog.

So the imbalance follows the **role** (the session's own player against a SeatPlayer), not the screen slot: nothing on this path reads the slot. In solo play the same primary reconciles once per frame, because nothing flushes the coalescer between snapshots.

The deterministic test `packages/client/test/n01Coalesce.probe.test.ts` feeds the real `SnapshotCoalescer` 30 snapshots in one burst, with and without a `seats` after each, and models the session's rule: solo delivers 2 and reconciles the primary once; split delivers all 30 and reconciles it 30 times.

## Measurements

The probe flow (`n01probe` in e2e/run.mjs on this branch only, not for landing) starts a grand_marquee match with bots, solo or with a second seat, walks every seat forward (`KeyW`) and wraps each seat's `LocalPlayer.reconcile` and the transport's `onMessage`. Phases: warm (match start), ordinary (N s), stalls (N s with a 250 ms busy loop every second), done. Per seat and phase: reconcile calls, time spent in them, distinct ACKs, corrections (error over 1 cm while alive), mean and largest error, inputs pending; per phase: frames, delivery time per message kind; the coalescer's counters (`__sim.backlog`).

Machine: this container's SwiftShader, about 1 frame a second with two views (the page is always behind, which is the case GPT's numbers describe). The counts scale with how far behind the page is; the ratios are what carry over.

### 30 s, 7 bots, walking (one run each)

| | seat | phase | reconciles | ms in them | ms per call | distinct ACKs | corrections |
|---|---|---|---|---|---|---|---|
| solo | primary | warm | 3 | 0.1 | 0.03 | 1 | 0 |
| solo | primary | ordinary | 71 | 8.8 | 0.12 | 42 | 0 |
| solo | primary | stalls | 91 | 17.1 | 0.19 | 79 | 0 |
| split | primary | warm | 311 | 580.5 | 1.87 | 44 | 0 |
| split | primary | ordinary | 1,256 | 318.7 | 0.25 | 154 | 0 |
| split | primary | stalls | 945 | 122.3 | 0.13 | 131 | 0 |
| split | seat 2 (slot 6) | warm | 6 | 11.9 | 1.98 | 6 | 0 |
| split | seat 2 (slot 6) | ordinary | 29 | 4.3 | 0.15 | 28 | 0 |
| split | seat 2 (slot 6) | stalls | 27 | 2.5 | 0.09 | 27 | 0 |

Frames: solo 39 ordinary, 65 stalls; split 29, 28. Coalescer: solo merged 1,757 snapshots by the end of warm and 3,615 by the end; split merged 29 by the end of warm and **still 29 at the end** (nothing merged in play), with late deliveries 5 → 45.

### Delivery time by message kind (8 s split run, 7 bots)

| phase | snapshots | their time | seats messages | their time (includes the primary's reconcile) |
|---|---|---|---|---|
| warm | 256 | 6.0 ms | 256 | 298.4 ms |
| ordinary | 360 | 27.7 ms | 360 | 55.2 ms |
| stalls | 290 | 17.6 ms | 290 | 39.6 ms |

### 30 s per phase, 7 and 23 bots, walking (second matched set, one run each)

| bots | | seat | phase | reconciles | ms in them | ms per call | distinct ACKs | inputs pending (mean) | corrections (largest) |
|---|---|---|---|---|---|---|---|---|---|
| 7 | solo | primary | ordinary | 68 | 4.5 | 0.07 | 46 | 9 | 0 |
| 7 | solo | primary | stalls | 85 | 15.4 | 0.18 | 66 | 13 | 0 |
| 7 | split | primary | warm | 263 | 293.0 | 1.11 | 36 | 83 | 0 |
| 7 | split | primary | ordinary | 1,025 | 90.4 | 0.09 | 143 | 4 | 0 |
| 7 | split | primary | stalls | 939 | 234.4 | 0.25 | 125 | 8 | 3 (2.8 m) |
| 7 | split | seat 2 (slot 6) | ordinary | 29 | 1.5 | 0.05 | 29 | 18 | 0 |
| 7 | split | seat 2 (slot 6) | stalls | 25 | 2.7 | 0.11 | 25 | 18 | 0 |
| 23 | solo | primary | ordinary | 63 | 1.7 | 0.03 | 31 | 7 | 0 |
| 23 | solo | primary | stalls | 72 | 13.8 | 0.19 | 53 | 13 | 0 |
| 23 | split | primary | warm | 623 | 1,286.7 | 2.07 | 64 | 120 | 0 |
| 23 | split | primary | ordinary | **1,780** | **1,947.7** | 1.09 | 210 | 71 | 2 (7.2 m) |
| 23 | split | primary | stalls | 936 | 244.7 | 0.26 | 103 | 10 | 0 |
| 23 | split | seat 2 (slot 22) | warm | 15 | 31.6 | 2.11 | 15 | 120 | 0 |
| 23 | split | seat 2 (slot 22) | ordinary | 36 | 46.8 | 1.30 | 36 | 82 | 3 (29 m) |
| 23 | split | seat 2 (slot 22) | stalls | 22 | 8.2 | 0.37 | 20 | 18 | 2 (2.4 m) |

Frames (ordinary/stalls): 7 bots solo 39/56, split 29/28; 23 bots solo 31/43, split 35/22. Coalescer merges by the end: solo 3,273 and 3,345; split 25 and 29 (the same as at the end of warm: nothing merged in play). Late deliveries (over 1 s old) at the end: solo 20 and 39, split 42 and 33.

Delivery time, 23 bots split, ordinary: 1,780 snapshots in 216.5 ms; 1,780 `seats` in 1,963.2 ms, almost all of it the primary's reconcile. Solo at 23 bots delivered 103 (merged) snapshots in 126.2 ms over the same phase.

With 23 bots the seats were shot at: both moved off their straight line (positions per phase), so the corrections there come from hits, deaths and respawns as well as prediction; the probe doesn't tell them apart.

## Answers

- **Why the seats differ:** `SnapshotCoalescer.push` flushing on the host's per-tick `seats`, and `Session.onMessage` reconciling before every non-snapshot message, against `SeatPlayer.frame`'s once-a-frame reconcile (above).
- **Primary slot or role:** role. The second seat in these runs had slot 6 and the session's player slot 0; nothing on the path reads the slot. GPT's BA run tests the same thing from the other side.
- **Is the CPU real:** it depends on how many inputs are pending, which grows with how far behind the page is. With 7 bots in ordinary play it is small (0.05–0.25 ms a call; 90–320 ms over 30 s). With **23 bots it is real: the primary spent 1.95 s of a 30 s phase reconciling (1,780 calls, 71 inputs pending on average), seat 2 47 ms and solo play 1.7 ms**; at match start (warm) the primary spent 0.3–1.3 s against seat 2's 3–32 ms. Each extra reconcile replays the whole pending list, so the cost is calls × pending, and both rise together when the page falls behind: the extra work arrives exactly when the page can least afford it.
- **The bigger cost is lost coalescing:** in split screen every backlog snapshot is handled in full (scenario, players, events) instead of being merged; the solo run merged 3,615 in the same time the split run merged none. The coalescer's catch-up is simply off in split screen.
- **Prediction error:** none excessive from prediction itself. Walking unhindered (7 bots, ordinary) every seat had 0 corrections and both moved the same distance. The corrections seen came where the seats were in the fight (7 bots stalls: primary 3, largest 2.8 m; 23 bots: primary 2, largest 7.2 m; seat 2 5, largest 29 m, which is a respawn's size), so they are hits and deaths, not one seat predicting worse than the other. Seat 2 reconciling once a frame did not show more error than the primary reconciling per snapshot.
- **Ordinary against induced stalls:** the ratio holds in both (primary ≈ snapshots delivered, seat 2 ≈ frames); stalls lower the primary's per-call cost because fewer inputs are pending between snapshots that arrive together.

## Remedy (proposal; needs the lead's go and a GPT review before any change)

Smallest safe change: **let `seats` ride with its snapshot through the coalescer** instead of flushing it.

- In `SnapshotCoalescer.push`, a `seats` message whose tick equals the snapshot just pushed (held or delivered) is held beside it: while snapshots are merging, keep only the newest `seats`, and deliver it right after the merged snapshot on flush. Any other non-snapshot message still flushes first, as now.
- Result: in a backlog the primary reconciles once per delivered (merged) snapshot, as in solo; the coalescer merges in split screen again.

What it must keep:

- **Authoritative state and tick pairing:** `SeatPlayer.pair` matches the `seats` half to the snapshot half by tick. A merged snapshot carries the newest tick, and the newest `seats` has that same tick, so pairing holds; older `seats` are only dropped when their snapshot was merged away (the seat would have taken only the newest anyway).
- **Vehicles:** the snapshot case's immediate reconcile in a vehicle is untouched; a merged snapshot still carries the vehicle state.
- **Respawn facing (N03) and intermission (N04):** fresh life and alive/dead changes still reconcile at once in the snapshot case; `mergeSnapshots` already keeps life changes and the phase. Needs an e2e check of both in split screen.
- **ACKs:** each seat's ACK comes from the newest `seats` (seat) or snapshot (`msg.ack`, primary); merging keeps the newest, which is what reconcile uses.
- Events: `mergeSnapshots` already keeps or historicises events as in solo.

Alternative, smaller but narrower: skip `reconcileLocal()` for `seats` in `Session.onMessage` (the frame reconciles). It removes the extra reconciles but leaves coalescing off in split screen, so it fixes the cheaper half.

Tests the change would carry: n01Coalesce turned into a real test (split delivers one merged snapshot and one `seats` with the same tick), the splitscreen e2e flows, couch respawn facing and intermission.

## Limits

- One run per cell on SwiftShader at about 1 fps; the counts depend on how far behind the page is. Real GPUs at 60 fps would see the same pattern only when behind (a hitch, a tab switch, match start).
- Walking straight gives no prediction error to correct; turning, jumping and collisions were not measured.
- Message age wasn't timed per message; the coalescer's late count (deliveries over 1 s old) stands in.
- BA order is GPT's run; not repeated here.

## Raw output and how to run it again

`docs/perf/2026-12-20-n01-split-reconcile/`: `results-a.jsonl` (first matched set, 7 bots), `results-b.jsonl` (second set, 7 and 23 bots, with delivery times and positions), `split-8s-delivery.log` (the 8 s run). The probe flow is `n01probe` in e2e/run.mjs on `wip/n01-split-reconcile` only (it is not meant to land):

    N01_BOTS=23 N01_SEATS=2 N01_SECS=30 N01_WALK=1 E2E_ONLY=n01probe node e2e/run.mjs

(`N01_SEATS=1` for solo, `N01_STALL_MS` for the stall length, `N01_MAP` for another map.)

## Per-command delivery, paired per seat (2026-12-20, GPT MASTER 601da3b19)

GPT asked to pair sent, applied and discarded command IDs per seat in the same tick window, where the earlier replay read the host and the client separately. The `n01replay` flow (0f848c57e and after) now logs, on one clock (`performance.timeOrigin + now()` in the page and in the match worker):

- **sent:** each seat's sequence numbers as they leave the page (`transport.sendInputs`, per seat).
- **arrived:** each command reaching `Match.queueInputs`, with the match tick. Marked as queued, pushed straight out by the 32-input cap, or stale or repeated (seq not past the last).
- **applied:** each command `Match.applyInputs` takes, with the tick.
- **dropped:** a command removed by the cap or by `dropInputs` (match end).
- **acknowledged:** each ack the seat's prediction reconciles to.

Human seats get no command from the host itself (the host-made inputs in match.ts are bots' only). So any gap between sent and applied would be a loss, a drop or a stale arrival.

Setup: Grand Marquee, 23 bots, clear lanes x ±48 from z 13, 25 s of walking, both seat orders, main 280252986 against the candidate 185d49319 (main + N01). Two rounds; the second adds the same-frame comparison. Commands sent in the last second are left out (still in flight). Raw lines in `2026-12-20-n01-split-reconcile/commands/`.

| Build | Order | Seat | Commands | Applied | Dropped / lost / stale / repeated / gaps | Queue wait, ticks (median / 95 % / max) | Sent to ack, ms (median / 95 % / max) |
|---|---|---|---|---|---|---|---|
| main | AB | primary | 675 | 675 | 0 / 0 / 0 / 0 / 0 | 4 / 8 / 8 | 633 / 795 / 854 |
| main | AB | seat 2 | 675 | 675 | 0 / 0 / 0 / 0 / 0 | 4 / 8 / 8 | 632 / 808 / 858 |
| main | BA | primary | 630 | 630 | 0 / 0 / 0 / 0 / 0 | 4 / 8 / 8 | 645 / 1066 / 1153 |
| main | BA | seat 2 | 630 | 630 | 0 / 0 / 0 / 0 / 0 | 4 / 8 / 8 | 660 / 1079 / 1174 |
| cand | AB | primary | 660 | 660 | 0 / 0 / 0 / 0 / 0 | 4 / 8 / 8 | 662 / 773 / 816 |
| cand | AB | seat 2 | 660 | 660 | 0 / 0 / 0 / 0 / 0 | 4 / 8 / 8 | 681 / 787 / 822 |
| cand | BA | primary | 675 | 675 | 0 / 0 / 0 / 0 / 0 | 4 / 8 / 8 | 640 / 786 / 797 |
| cand | BA | seat 2 | 675 | 675 | 0 / 0 / 0 / 0 / 0 | 4 / 8 / 8 | 644 / 787 / 799 |

The first round (no same-frame comparison) agrees: 585–720 commands a seat, all applied, none dropped, lost, stale or repeated.

- **Every command is delivered and applied once, in order, for both seats, on both builds and in both orders.** No tick had a seat's commands waiting and none applied.
- **Both seats wait the same in the queue.** Median 4 ticks and at most 8 at 60 ticks/s, because the page sends a frame's commands at once (about 23 a second here) and the host applies at most 2 a tick.
- **Sent to ack is the same for both seats**, within 1–19 ms at the median. It is long, about 0.65 s at the median, because this is software rendering at a few frames a second: an ack reaches the page with the next delivered snapshot. Its spread is narrower on the candidate (95 % 773–787 ms against 795–1079 on main). One run per case, so that is a lead, not a result.

**The same frame's commands, seat 2 against the primary.** Each seat-2 command is paired with the primary's sent in the same frame (within 8 ms, the k-th of each). Then their arrival tick and apply tick are compared (seat 2 minus primary):

| Build | Order | Pairs | Same tick | Seat 2 one tick later | Apply difference = arrival difference |
|---|---|---|---|---|---|
| main | AB | 540 | 435 | 105 | yes, every pair |
| main | BA | 600 | 345 | 255 | yes |
| cand | AB | 495 | 315 | 180 | yes |
| cand | BA | 600 | 480 | 120 | yes |

(5–14 frames a run had no partner within 8 ms or a different number of commands, and are left out.)

Seat 2's command never arrives before the primary's, nor more than one tick after. The session sends the primary's commands first in its frame and the seat's after (session.ts, then seatPlayer.ts). These are two messages to the worker, and the host can run a tick between them. The apply ticks differ by exactly the arrival difference in every pair, so the queue treats the two seats alike; the one tick (16.7 ms) is set at sending. It is the same on main and on the candidate: N01's change is downstream, in how snapshots and seat states come back.

## Baseline on main with N01 (0336accaa, 2026-12-20 ~11:30 UTC)

The lead asked for the same measurements on main itself once N01/N02 landed (train 095719), so GPT's reversed-seat run has a main baseline. This branch with main 0336accaa merged (48c03ac90) differs from main only in e2e flows, docs and a probe test: the client is main's. One run per case, this machine, software rendering. Raw lines in `2026-12-20-n01-split-reconcile/main-0336accaa/`.

**Primary reconciles (`n01probe`, Grand Marquee, 30 s, walking; the spawn lanes, so a seat can stop at a wall):**

| bots | | primary reconciles | primary ms | seat 2 reconciles | seat 2 ms | merged (end) |
|---|---|---|---|---|---|---|
| 23 | main 0336accaa, ordinary | 86 | 18.1 | 24 | 1.5 | 3,770 |
| 23 | branch 185d49319 (above), ordinary | 84 | 32.3 | 22 | 0.9 | 4,030 |
| 23 | main 0336accaa, stalls | 79 | 22.5 | 17 | 0.7 | |
| 7 | main 0336accaa, ordinary | 88 | 23.9 | 26 | 0.6 | 3,752 |
| 7 | branch 185d49319 (above), ordinary | 97 | 37.7 | 30 | 2.2 | 3,828 |
| 7 | main 0336accaa, stalls | 120 | 27.9 | 34 | 1.3 | |

No corrections and no prediction error in any phase. Before N01, main read 1,780 reconciles / 1,948 ms (23 bots) and 1,025 / 90 ms (7 bots), and merged 25-29 snapshots.

**Clear lanes and per command (`n01replay`, 23 bots, x ±48 from z 13, 25 s):**

| Order | Seat | Moved | Reconciles | Corrections | Commands | Applied | Dropped / lost / stale / repeated / gaps | Queue wait, ticks | Sent to ack, ms (median / 95 % / max) |
|---|---|---|---|---|---|---|---|---|---|
| AB | primary | 35.0 m | 132 | 0 | 495 | 495 | 0 / 0 / 0 / 0 / 0 | 4 / 8 / 8 | 928 / 1357 / 1758 |
| AB | seat 2 | 32.9 m | 44 | 0 | 495 | 495 | 0 / 0 / 0 / 0 / 0 | 4 / 8 / 8 | 943 / 1371 / 1771 |
| BA | primary | 39.0 m | 140 | 0 | 540 | 540 | 0 / 0 / 0 / 0 / 0 | 4 / 8 / 8 | 770 / 1193 / 1739 |
| BA | seat 2 | 36.1 m | 47 | 0 | 540 | 540 | 0 / 0 / 0 / 0 / 0 | 4 / 8 / 8 | 776 / 1193 / 1748 |

Same frame, seat 2 against the primary: AB 285 pairs, 180 on the same tick and 105 one tick later; BA 510 pairs, 375 and 135; the apply difference equals the arrival difference in every pair. Host queue 0, no seat stood still. Merged snapshots 3,629 (AB) and 3,889 (BA).

- **Main behaves as the branch did:** every command applied once and in order for both seats; both seats wait the same in the queue; sent to ack within 6-15 ms between the seats at the median; seat 2's command on the primary's tick or one after, never other.
- **Slower machine this time, not a change:** fewer commands in the same 25 s (495-540 against 630-675) and longer sent to ack (770-943 ms against 632-681 ms) for both seats alike, the page drawing fewer frames. The seat-to-seat comparison is what holds; the absolute times are this machine's.
