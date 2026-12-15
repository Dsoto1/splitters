# Hosted multiplayer · What leaves the host

[Audit status](STATUS.md) · [Late joins, prediction and reconnects](ARCH-RECOVERY.md) · [Measured main commit 6842bdc8](https://github.com/Dsoto1/splitters/tree/6842bdc8ba80bcee9e5d90aa4a61658d440963ad)

**Fix the upload readout before using it for capacity decisions.** Spectators receive every player in each snapshot, but the Host Service can display zero upload when only spectators are connected. On a synthetic 96-combatant grid, the same 16 links cost **1.50 Mbit/s spread, 3.32 Mbit/s packed** for snapshot payloads alone. Replacing playing clients with spectators can raise traffic while the displayed total falls.

## N05 · Spectators count in the average and disappear from the total

**P1 · High confidence in the arithmetic · Small change · Impact depends on who is watching.** The [server](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/src/server.ts#L1023-L1036) divides outgoing bytes by connected slots and elapsed time. It reports human combatants separately. [Spectating](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/src/server.ts#L736-L744) keeps the connection’s slot while [removing its combatant](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/match.ts#L2387-L2399). [The Host Service](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/host/src/host.ts#L386-L401) reconstructs aggregate upload by multiplying that per-connection average by human combatants. The displayed fraction of the total for stable membership is approximately human combatants divided by connected slots.

The fixture took compressed peer payloads from the 96-combatant spread grid below, counted bytes in ten one-second windows, ran the actual [StatsWindow.flush](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/src/stats.ts#L48-L67) and replayed the checked source formulas for the server average and host display. Each row averages ten windows. The UI labels its value KB/s, with a divisor of 1,024. This was a calculation using measured messages, without launching a host or its UI.

| Connected viewers | Mock payload KiB/s | Current formula KiB/s | Using connected count KiB/s |
|---|---:|---:|---:|
| 16 playing | 182.73 | 182.71 | 182.71 |
| 8 playing and 8 spectating | 285.68 | 142.84 | 285.67 |
| 1 spectating | 24.27 | 0.00 | 24.28 |

**Recommendation.** Pass aggregate bytes per elapsed second directly to the Host Service. A local host stats callback could avoid a protocol change. Sum accepted payload bytes throughout the window, including bytes for peers that disconnect before the boundary. The current end-of-window filter also misses those departed clients. Preserve the existing meaning of human combatants for gameplay. If the fix uses a count instead, pair the exact divisor with the same time window. The last column tests this narrower arithmetic correction for fixed membership.

Verify mixed spectators, all spectators, an idle takeover, a disconnect mid-window and zero clients against a counting connection. Match aggregate application bytes within display rounding. Keep transport labels separate. [Snapshot stats](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/src/server.ts#L798-L816) count serialized text length. The [general send counter](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/src/server.ts#L451-L454) takes the peer’s compressed byte count when available. [The WebSocket adapter](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/src/server.ts#L1206-L1214) returns no byte count, so that path falls back to text length before compression. Neither metric includes packet overhead.

## N06 · Size the upload by recipients, crowd density and scenario

**P2 · High confidence for the fixture · Actual link capacity remains open.** The [browser policy](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/constants.ts#L1-L25) normally allows 64 combatants with up to ten friends. The [Host Service default](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/host/src/config.ts#L71-L74) is 16 people. Bots contribute state but require no extra connection. Use a dedicated host for the 96-combatant cases.

The matrix uses receiver slots 0–15 and the same movement across both layouts. Each row contains 4,800 measured receiver messages. The entries column counts players sent per receiver. The text, peer and WS columns report mean bytes per snapshot except for the peer p95. Rates use the actual byte sums for all 16 peer streams, with decimal Mbit/s.

| Combatants | Layout | Entries | Text B | Peer B | Peer p95 B | WS B | Peer KiB/s each | 16 peers Mbit/s |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 16 | Spread | 16.0 | 1,044.9 | 189.4 | 200 | 214.6 | 5.55 | 0.73 |
| 16 | Packed | 16.0 | 1,044.6 | 190.7 | 202 | 215.8 | 5.59 | 0.73 |
| 32 | Spread | 32.0 | 1,832.1 | 315.6 | 331 | 366.5 | 9.25 | 1.21 |
| 32 | Packed | 32.0 | 1,831.8 | 317.0 | 333 | 367.7 | 9.29 | 1.22 |
| 33 | Spread | 15.3 | 1,082.2 | 204.7 | 229 | 232.8 | 6.00 | 0.79 |
| 33 | Packed | 33.0 | 1,881.1 | 325.9 | 342 | 377.3 | 9.55 | 1.25 |
| 64 | Spread | 24.6 | 1,612.3 | 301.2 | 329 | 345.8 | 8.82 | 1.16 |
| 64 | Packed | 64.0 | 3,407.5 | 589.9 | 616 | 690.0 | 17.28 | 2.27 |
| 96 | Spread | 32.7 | 2,091.2 | 389.8 | 420 | 450.3 | 11.42 | 1.50 |
| 96 | Packed | 96.0 | 4,982.9 | 864.2 | 900 | 1,011.0 | 25.32 | 3.32 |

The [interest selector](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/net/interest.ts#L150-L189) sends everyone up to 32 combatants. At 33 or more, living viewers receive others at 30 Hz below 60 m, 15 Hz from 60 to below 150 m, and 7.5 Hz farther out. A viewer whose character is dead or absent receives everyone at 30 Hz. Consequently, adding the 33rd actor **reduced** mean compressed bytes on the spread grid from 315.6 to 204.7 while the packed grid grew from 317.0 to 325.9. At 64 combatants the first ten links summed to 0.73 and 1.42 Mbit/s respectively, a browser-scale example.

**Delta encoding pays off even after compression.** With 96 combatants spread out, sending full player entries without a SnapshotStream, still applying interest and compression, cost 1,051.5 B versus 389.8 B. Packed, it cost 2,917.7 B versus 864.2 B. That comparison includes remote quantization and repeated fields. The first compressed delta message with empty history averaged 1,162.4 B spread and 2,033.5 B packed. The separate [local binary v9](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/net/snapshotBinary.ts#L4-L20) measured 7,897 used bytes in either case, carrying all players at full fidelity in memory.

**Preserve held slots.** For receiver 0 with 96 combatants spread out, removing only `hold` from the encoded JSON before compression removed 196.57 text bytes per snapshot but saved just 10.58 compressed bytes. On message three the [decoder](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/net/interest.ts#L87-L114) rejected slot 6’s delta because its base had been forgotten. A packed control never emitted `hold` and had identical byte counts before and after. This deliberate negative control ran separately from the passing round trips.

### What changes a single stream

Use one viewer at slot 0 on the spread grid with 96 combatants, except for the spectator at slot 96. For the mixed telemetry test above, use slots 0–7 and 96–103. Keep the 96 player entries throughout.

| Condition | Entries | Peer B | Peer p95 B | Peer KiB/s |
|---|---:|---:|---:|---:|
| Moving | 32.6 | 391.3 | 408 | 11.46 |
| Static | 32.5 | 25.1 | 27 | 0.74 |
| One score changes twice per second | 32.6 | 413.7 | 628 | 12.12 |
| All sprint flags change every third snapshot | 32.6 | 413.7 | 432 | 12.12 |
| Add 32 moving NPCs | 32.6 | 799.4 | 826 | 23.42 |
| Dead viewer | 96.0 | 864.4 | 899 | 25.32 |
| Spectator | 96.0 | 828.4 | 865 | 24.27 |

**Next experiment.** Keep the current delta path and admission limits. Include spectators, tight crowds and NPC-heavy scenarios in the same capacity check. [Player interest applies only to players](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/net/interest.ts#L196-L228). In the NPC case every copy included all 32 rows and the peer payload more than doubled. First measure the contribution of those rows on representative maps using actual movement and events. If it persists, compare a versioned NPC delta experiment with the existing stream. Cost is medium to high because absent rows, deaths, re-entry and late join must remain unambiguous for old and new readers. Require lower measured payload after compression, bounded decode cost and no loss of state before considering a format change.

## What was measured

These are offline payload measurements and modeled rates. The fixture called the encoders and decoders in memory, with a fake data connection and no server, simulation, browser or remote traffic. It used Node 24.22.3, tsx 4.23.15, pako 2.1.0 and ws 8.22.0. No inference about playability, input latency, CPU cost or sustained line speed follows.

- **Peer** counts every byte returned by [Host Service `peerConn.send`](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/host/src/peerConn.ts#L42-L91) on an open, uncongested mock with compression negotiated. This includes the piece flag. [Browser hosting](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/matchHost.ts#L1322-L1350) uses the same [level 6, persistent deflate stream](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/net/peerZip.ts#L7-L41) per compressed guest. The host’s own page receives a transferable local snapshot or an object, which costs no upload.
- **WS** measures the same delta text through the installed ws package's `PerMessageDeflate` with [server options](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/src/server.ts#L1187-L1190), a default extension offer, level 3, server dictionary retained, one final fragment per message. Across 18 cases, all 60,390 delta messages passed inflation and text checks on both paths, including 54,900 after warm-up. Negotiation or different settings can change the result.
- **Text** counts UTF-8 bytes. All test strings are ASCII. Excluded are transport headers, encryption, retransmissions, relay traffic, client inputs, handshake, map, other messages and their influence on compression history. The per-second model assumes the [nominal 30 snapshots/s](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/constants.ts#L27-L34). The p95 is the nearest rank over all receiver messages in a row, independent of their timing.

### Reproduction

1. Enumerate integer lattice points by expanding square rings with radii 0 through 5. For each ring, iterate x then z from −r to +r and emit when `max(abs(x),abs(z)) == r`. Assign the first N points to slots 0 through N−1. Multiply x and z by grid spacing D. Use 52 m for spread and 3 m for packed. These synthetic layouts isolate interest bands without map geometry.
2. For sample j from 0 through 329, set tick to 1200 + 2j. For slot s use `a = 2.4*(s+1) + j*(0.05+0.003*(s%9))`. Add `(2*cos(a), 0, 2*sin(a))` to its point. Use yaw `2*sin(0.7*a)` and pitch `0.2*cos(1.4*a)`, each rounded to three decimals. In the idle case replace j by zero only in a. Use the following objects in the order shown. The fixture deliberately omits optional AI states, events, map effects and detailed private state to isolate the codec. All combatants use the same basic fields.

```js
const p = {s, p: [x,0,z], vy: 0, g: 1, yaw, pitch, hp: 100, ar: 0, alive: 1, w: 1, pu: 0}
const score = players.map(({s}) => ({s, k: 0, d: 0}))
const body = {tick, phase: 'playing', timeLeft: 0, players, score, ev: [], pr: [], pk: [], np: []}
const me = {inv: [[1,20,60,0]], rl: 0, rs: 0, sp: 0, dm: 0}
```

3. Use one new [SnapshotStream](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/net/interest.ts#L196-L258) per viewer at the start of each case. Call `encodeSnapshots(body, viewers)` once per round with slot, ack equal to tick, me and stream. Spectators have a slot outside the player list, zero ack and no me. Repeat without stream for the full-entry comparison. Run a separate persistent compressor per case, variant, transport and viewer. Measure the first snapshot separately. Keep rounds 30–329 as ten nominal seconds. Decode each peer message with its own persistent SnapshotDecoder and compare tick, ack, private state, scoreboard, NPCs, hold list and sent entries against interestFor and the fixture. Require exact XZ for self and at most 0.005 m per XZ axis for other players, allowing floating-point tolerance.
4. For the NPC variant, append 32 [compact rows](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/match.ts#L9301-L9311) to np. Use the same motion as slots 64–95 and rows `[1000+i, x, 0, z, yaw, pitch, 100, 0, 0, 1, 1]` with x and z rounded to two decimals. The positions intentionally share that motion to isolate extra state. In the score variant change only slot 0’s k to `floor(j/15)`. The sprint variant sets sr to 1 for three rounds, omits it for three and repeats. The dead-viewer variant sets slot 0’s hp and alive to zero and retains its motion for the protocol control.
