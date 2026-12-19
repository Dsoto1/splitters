# Phase 4 · Hosted upload and prediction

[Phase 4](PHASE4.md) · [Reconnect checks](PHASE4-RECOVERY.md) · [Upload baseline](ARCH-NETWORK.md) · [Prediction baseline](ARCH-RECOVERY.md) · [Control source 6842bdc8](https://github.com/Dsoto1/splitters/tree/6842bdc8ba80bcee9e5d90aa4a61658d440963ad)

**Network closeout · 2026-12-19 21:00 UTC.** The local load and prediction checks are complete. [Recovery](PHASE4-RECOVERY.md) verified the empty-slot N09 fix separately on [13707caad](https://github.com/Dsoto1/splitters/commit/13707caad1f79f2e9afcf17e77d10f4833d6b222). Rechecking the archived traces required no new game runs. The tested `server.ts`, `host.ts` and `net/interest.ts` on d6d5677b5 matched those at [46c995bfb](https://github.com/Dsoto1/splitters/commit/46c995bfbe33257113b04db930e791725d946f14). Keep the test revisions separate.

**Live measurements · 19 December 2026 · [Main d6d5677b5](https://github.com/Dsoto1/splitters/commit/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4).** After [recovery controls](PHASE4-RECOVERY.md), all tests used Node 24.22.3 on Linux with isolated local connections. N05 reproduced an accounting error. N06 measured controlled snapshot traffic. N10 distinguished input trimming from pure delay. These tests kept the viewer identities stable during the load and prediction runs.

### N05 · Host upload was low in four of seven intervals

**11:57:46–11:58:01 UTC.** A dedicated local host on phase0_arena used 0 bots, isolated signaling, the real peer compressor and loopback WebSockets. The probe sampled [host status](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/host/src/host.ts#L396-L402) at each flush and summed all accepted compressed messages by connection, including joins and spectators. It observed 10,804 bytes across 342 accepted sends in 344 attempts. Each rate below is KiB/s rounded once to one decimal. The launcher labels this value KB/s.

| One-second window | Humans / links at end | Accepted bytes | Omitted at flush | Status | Send total per second |
|---|---:|---:|---:|---:|---:|
| Join | 2 / 2 | 4,071 | 0 | 4.0 | 4.0 |
| Steady | 2 / 2 | 1,113 | 0 | 1.1 | 1.1 |
| Switch to spectator | 1 / 2 | 1,088 | 0 | 0.5 | 1.0 |
| Steady spectator | 1 / 2 | 982 | 0 | 0.5 | 1.0 |
| New guest takes old slot | 2 / 2 | 2,980 | 234 | 2.6 | 2.9 |
| Both leave | 0 / 0 | 570 | 570 | 0.0 | 0.6 |
| Empty | 0 / 0 | 0 | 0 | 0.0 | 0.0 |

Two effects matter. The [server](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/server/src/server.ts#L1053-L1063) totals only slotted links still present at flush. Host status multiplies the average by the number of humans. Counting current connections alone would still miss 804 bytes here. Accumulate accepted bytes at send time and divide by elapsed time once. Preserve turnover and final-empty controls for the fix.

**Evidence limit.** The driver expected one refusal but saw two. The preserved trace shows the deliberately rejected notice to B and a snapshot to departing A immediately afterwards (events 280–281). Both contributed zero bytes. Independent readback verified the seven closed windows including the final empty control. The first assertion stopped the separate drain and clock-detail export. Rates use the recorded window durations, inferred from surviving bytes and the server rate where available and otherwise from flush times. These are host status and accepted sends. Browser display rendering and receiver drain totals remain unverified.

### N06 · Snapshot payload and TCP egress

On a two-CPU quota Linux host, 16 real loopback WebSocket recipients each decoded 30 warm-up and 300 measured [snapshot updates](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/src/net/interest.ts#L196-L211) per case. A synthetic moving population occupied a 52 m or 3 m lattice. The 16–96 counts are simulated actors, with the same 16 recipients throughout. Codec order reversed by density and population. Each matched pair sent equal UTF-8 byte totals and had equal hold counts. The receiver checked the tick, ACK, private data, score and transmitted positions. The two short 96-actor calibration cases are excluded.

Each transport column gives **compressed bytes / TCP bytes sent / TCP segments out**, summed over 16 senders for 300 rounds. Peer compression used a binary WebSocket carrier. The second path used WebSocket per-message deflate. TCP counts come from per-socket Linux TCP_INFO around the drained traffic interval, excluding handshakes and closes.

| Actors and layout | UTF-8 bytes per path | Peer z1 | WS deflate |
|---|---:|---:|---:|
| 16 spread | 5,015,403 | 909,185 / 928,385 / 4,800 | 1,030,227 / 1,049,427 / 4,800 |
| 16 packed | 5,014,133 | 915,466 / 934,666 / 4,800 | 1,035,778 / 1,054,978 / 4,800 |
| 32 spread | 8,793,947 | 1,515,003 / 1,534,203 / 4,800 | 1,759,255 / 1,778,455 / 4,800 |
| 32 packed | 8,792,677 | 1,521,514 / 1,540,714 / 4,800 | 1,764,915 / 1,784,115 / 4,800 |
| 64 spread | 7,739,007 | 1,445,592 / 1,464,792 / 4,800 | 1,659,837 / 1,679,037 / 4,800 |
| 64 packed | 16,356,165 | 2,831,562 / 2,850,762 / 4,800 | 3,312,137 / 3,331,337 / 4,800 |
| 96 spread | 10,037,876 | 1,871,128 / 1,890,328 / 4,800 | 2,161,292 / 2,180,492 / 4,800 |
| 96 packed | 23,917,733 | 4,148,148 / 4,167,348 / 4,800 | 4,852,658 / 4,871,858 / 4,800 |

**11:58:27–12:01:28 UTC.** The 16 cases ran serially for 9.999372–10.000415 seconds each at 29.999–30.002 Hz. The 76,800 measured deliveries totaled 171,333,882 UTF-8 bytes, 32,733,697 compressed bytes and 33,040,897 TCP payload bytes including WebSocket framing. No retransmitted bytes, unsent data or unacknowledged segments at the boundaries. Each cell produced 4,800 outgoing kernel TCP segments. These are socket counters. Physical packets, encryption overhead, relay traffic and WebRTC egress remain unmeasured.

At 96 actors, packed positions cost **2.22×** the spread payload with the peer codec and **2.25×** with deflate. The highest case averages were 3.8821 Mbit/s compressed and 3.8975 Mbit/s at TCP. Layout matters when sizing a future live test. This isolates snapshots and does not establish a real match bandwidth ceiling.

**Per recipient · 19 December, 20:38 UTC readback.** All 16 trace digests matched. The UTF-8 lengths matched by recipient and by update in all 38,400 paired deliveries. Below are minimum and maximum compressed bytes over 300 updates for one recipient among 16.

| Actors and layout | Peer z1, bytes | WS deflate, bytes |
|---|---:|---:|
| 16 spread | 56,514–57,377 | 63,761–64,991 |
| 16 packed | 57,033–57,378 | 64,259–65,073 |
| 32 spread | 94,395–95,237 | 109,658–110,406 |
| 32 packed | 94,921–95,283 | 110,026–110,559 |
| 64 spread | 89,190–91,153 | 102,561–104,687 |
| 64 packed | 176,803–177,173 | 206,803–207,226 |
| 96 spread | 116,291–117,620 | 134,440–135,970 |
| 96 packed | 259,082–259,514 | 302,995–303,766 |

The sender sampled TCP_INFO after draining the warm-up traffic and after a final 70 ms drain outside the timed send window. Rates use the 300-round window. Each of the 256 socket windows independently accounted for **300 outgoing TCP data segments and exactly 1,200 bytes beyond compressed payload**, consistent with four bytes of WebSocket framing per update. The excess totaled 307,200 bytes. All 76,800 outgoing segments carried data. These Linux counters exclude IP and link headers. Physical packet counts cannot be inferred from this loopback result.

### N10 · The burst lost six inputs even though the final acknowledgment was 38

**11:58:01–11:58:11 UTC.** A single on-foot guest sent 38 forward commands at a target of 60 Hz through a real loopback WebSocket to the integrated server. Same test room, seed 42 and no opponents in each run. The harness delayed application admission after socket receipt. One trial released each command 640 ms late. The other released all 38 together after the last arrival at a target of 640 ms from the start. Neither simulated packet loss. Each connection stayed open for at least 1.7 seconds from the first command. Reconciliation logging ended at ACK 38.

| Delivery | Sent / received / queued | Applied / discarded | Peak pending / host queue | Queue p95 ms | Advancing ACK p95 ms | Replay calls | Max correction |
|---|---|---|---|---:|---:|---:|---:|
| Ordinary | 38 / 38 / 38 | 38 / 0 | 2 / 1 | 12.48 | 16.15 | 0 | 0 m |
| Delayed | 38 / 38 / 38 | 38 / 0 | 38 / 2 | 8.59 | 650.84 | 727 | 0 m |
| Burst | 38 / 38 / 38 | 32 / 6 | 38 / 33 | 257.84 | 516.64 | 495 | 0.522 m |

The archived transport and application logs agree by sequence. In each trial all 38 commands were sent, flushed, received, released and enqueued. Each was either applied or explicitly removed. All three trials drained through cumulative ACK 38 with no unresolved commands. The [host queue](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/src/sim/match.ts#L2693-L2701) removed sequences 1–6 in the burst. The first advancing ACK jumped to 10 with 28 pending. The [predictor](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/prediction.ts#L1213-L1226) replayed 28 moves then. Its pre-smoothing correction was 0.522 m, matching the distance difference between the burst (2.753 m) and both controls (3.275 m). The trace establishes removal from queue operations, independently of the ACK. No client eviction, end-of-round discard or life change occurred.

Queue residence covers applied commands only and starts at admission. ACK age uses the latest sequence on each advance (19, 19 and 8 observations). Replay counts include repeated ACKs. These are controlled episodes. They do not estimate how often bursts occur in play. Keep the burst and delayed-only pair together when checking any queue change.

**Follow-up.** Check N05 against the same turnover and spectator controls after the accounting change. Preserve both refusals and export drain and raw clock details even if a control fails. For N06 compare matched layouts before interpreting rates. For N10 preserve queue removals alongside cumulative ACKs. Physical network loss and client display delay remain outside these tests.

## Original offline preparation · 15 December

The controls replayed archived codec measurements and modeled input events with Node 24.22.3. No game, server, browser or live connection ran. The two main checks are whether upload includes peers who leave before the sample closes and whether a correction follows a confirmed queue discard.

## N05 · Count bytes at send time

The [host display](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/host/src/host.ts#L386-L401) uses the human count. The [server total](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/src/server.ts#L1023-L1036) includes only slotted connections present at flush. Replaying ten one-second windows with eight humans and eight spectators reproduced 285.68 KiB/s in peer snapshot payload and 142.84 under the baseline display formula. One spectator produced 24.27 and 0.00 respectively.

**A connected-count fix alone still fails the turnover control.** In the first synthetic window both final connections are human. Replacing the human multiplier with the final connection count leaves the same 1.1 KiB/s estimate.

| Host interval | Accepted payload | Lost by filtering at close | Baseline formula | Expected display |
|---|---:|---:|---:|---:|
| 0–1 s | 2,300 B | 1,200 B | 1.1 KiB/s | 2.2 KiB/s |
| 1–2.25 s | 800 B | 800 B | 0.0 KiB/s | 0.6 KiB/s |
| 2.25–3.25 s | 0 B | 0 B | 0.0 KiB/s | 0.0 KiB/s |

Reproduce with A playing on slot 0 and B spectating on slot 1. Send 1,000 B to A and 300 B to B. Mark A away, send A 200 B, refuse one send to B, then close A. Open C on slot 0 and send C 700 B. B starts playing and receives 100 B of other traffic. Flush, send C 800 B at that same timestamp, then close both before the next flush. Count C separately from A. The reader flagged a deliberately wrong first display and accepted both later expected values.

For acceptance, compare the observed host value to the sum of [accepted compressed pieces](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/host/src/peerConn.ts#L68-L90) across **all** outbound messages divided by actual elapsed seconds and 1,024, rounded once to the displayed precision. Require agreement for every aligned window including zero recipients. Preserve role at send, connection identity across slot reuse and refused sends.

## N06 · Separate snapshot payload and packet egress

The reader checked 43,500 archived receiver messages on both compression paths, including the spectator cases above. Reconstruct the [original motion and encoding controls](ARCH-NETWORK.md) with 16 recipients, 52 m spread and 3 m packed. Keep samples 30–329, group by 30 and sum each transport independently. The table gives modeled aggregate snapshot Mbit/s at that cadence.

| Combatants | Peer spread | Peer packed | WS spread | WS packed |
|---:|---:|---:|---:|---:|
| 16 | 0.73 | 0.73 | 0.82 | 0.83 |
| 32 | 1.21 | 1.22 | 1.41 | 1.41 |
| 64 | 1.16 | 2.27 | 1.33 | 2.65 |
| 96 | 1.50 | 3.32 | 1.73 | 3.88 |

Later, capture the same population and density pairs on a dedicated host, including actual cadence and per-recipient bytes. Keep UTF-8 text, compressed payload and independently scoped packet egress separate. [WS send](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/src/server.ts#L1206-L1214) lacks a compressed byte return. Sample the compressor or leave that field open. The reader kept a fabricated 3,000 B IP counter delta distinct from the 2,300 B payload and rejected a counter reset and misaligned window. Real wire rates require a dedicated outbound counter with a stated layer, interval and traffic scope.

## N10 · Separate delayed input from discarded input

Three controls produced the same first acknowledgement of 8.

| Script | Host evidence | Reader disposition |
|---|---|---|
| Eight commands, delayed drain | Applied all eight, two per batch after 400, 416, 432 and 448 ms | Zero trims |
| Burst of 38 before drain | Discarded 1–6, applied 7–8 before first ack | Six trims and 30 replayed |
| Eight predictions, host evidence only for 7–8 | No trace of the first six on host | Six unresolved and zero confirmed trims |

The reader matched all 11 [fixed-step controls](ARCH-RECOVERY.md). At 121 commands it separated 89 [host trims](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/match.ts#L2520-L2540) from one [client eviction](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/prediction.ts#L621-L623). A duplicate and [round-end discard](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/match.ts#L3808-L3821) counted separately.

On integrated main, replay identical on-foot input under ordinary, delay-only and burst conditions through queue drain. Record each queue operation by connection generation, slot and sequence. Measure queue residence on the host and prediction-to-ack age on the client. Record pending depth, actual replay calls and [correction before visual easing](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/prediction.ts#L1187-L1246). Require explicit removal evidence to attribute a trim. Resolve missing events before drawing causal conclusions.

## Original fixture boundary

The local diagnostic runs with `node selftest.mjs`. It rejected 13 malformed or mislabeled cases. After Phase 4 preflight, capture ordered JSON Lines with a pinned run header, consecutive event numbers and a final event count. Use `node read.mjs trace.jsonl FULL_MAIN_SHA` per upload run or prediction generation. Preserve the trace digest and review missing windows and unresolved sequences. The reader checks the supplied pin and trace structure. The live measurements above extend this fixture. Real gameplay incidence and physical network costs remain open. Diagnostic files stay in audit scratch under the documentation-only publication rule.
