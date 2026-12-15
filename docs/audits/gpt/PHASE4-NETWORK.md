# Phase 4 · Hosted upload and prediction

[Phase 4](PHASE4.md) · [Reconnect checks](PHASE4-RECOVERY.md) · [Upload baseline](ARCH-NETWORK.md) · [Prediction baseline](ARCH-RECOVERY.md) · [Control source 6842bdc8](https://github.com/Dsoto1/splitters/tree/6842bdc8ba80bcee9e5d90aa4a61658d440963ad)

**Offline reader ready. Integrated evidence pending.** The controls replayed archived codec measurements and modeled input events with Node 24.22.3. No game, server, browser or live connection ran. The two main checks are whether upload includes peers who leave before the sample closes and whether a correction follows a confirmed queue discard.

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

## Execution boundary

The local diagnostic runs with `node selftest.mjs`. It rejected 13 malformed or mislabeled cases. After Phase 4 preflight, capture ordered JSON Lines with a pinned run header, consecutive event numbers and a final event count. Use `node read.mjs trace.jsonl FULL_MAIN_SHA` per upload run or prediction generation. Preserve the trace digest and review missing windows and unresolved sequences. The reader checks the supplied pin and trace structure. Capture provenance, actual UI observations, live transport counters and gameplay incidence remain open. Diagnostic files stay in audit scratch under the documentation-only publication rule.
