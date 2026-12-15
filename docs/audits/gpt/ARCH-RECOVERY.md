# Hosted multiplayer · Late joins, prediction and reconnects

[Status](STATUS.md) · [Upload and compression](ARCH-NETWORK.md) · [Split-screen queues](ARCH-SPLIT.md) · [Main at 6842bdc8](https://github.com/Dsoto1/splitters/tree/6842bdc8ba80bcee9e5d90aa4a61658d440963ad)

**A player returning to a full host can be refused while their own old connection still occupies the slot.** Below capacity, two visible tabs that share a player key can keep taking the same place back from each other. Address both outcomes in one policy decision. A separate interpolation issue can bring back the previous occupant’s position after a slot has disappeared from the sampled poses.

These are deterministic module results. All connections, clocks, payload populations and input schedules were synthetic. No sessions connected to a real service. The tests cannot estimate incident rates, visual impact, packet loss or hardware performance.

## N07 · One player, two connections

**P0 · High confidence in the server and WebSocket decisions · Medium effort across client and server.** The [default Host Service cap](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/host/src/config.ts#L72-L74) is 16 people. The [server’s hello handler](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/src/server.ts#L592-L665) enforces that cap before it checks if an old connection already occupies this player’s place. When room exists, a matching connection can replace the old one. An [ordinary close](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/src/server.ts#L765-L774) first removes the old connection from the count and tries to hold its place. This explains why the order matters.

| Host limit | Count before hello | Incoming player | Result | Count afterward |
|---:|---:|---|---|---:|
| 16 | 15 | Same as slot 0, old connection present | Old connection closed with 4010, incoming welcome for slot 0 | 15 |
| 16 | 16 | Same as slot 0, old connection present | Rejected as full, old connection untouched | 16 |
| 16 | 15 | Same player after the old connection closed | Welcome for slot 0 | 16 |
| 1 | 1 | Same or different player, old connection present | Both rejected as full | 1 |
| 1 | 0 | Same player after the old connection closed | Welcome for slot 0 | 1 |
| 2 | 1 | Different player | Welcome for slot 1 | 2 |

**Why replacement can repeat.** Tabs with shared local storage normally have the same [browser key](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/playerKey.ts#L1-L21). The [WebSocket adapter](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/src/server.ts#L1205-L1213) can deliver 4010 with the replacement reason. [NetTransport](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/netTransport.ts#L50-L77) forwards the reason. The [session](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/session.ts#L1649-L1659) classifies this close as a lost connection once welcomed, unless a refusal was received. The [policy](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/rejoinPolicy.ts#L16-L30) schedules another attempt via [afterOnline](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L1075-L1118). An explicit [server refusal](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/session.ts#L3213-L3219) ends the retry.

- Feed 4010 and the actual replacement reason to a welcomed WebSocket client. It requested a retry at 1,000 ms, just like a 1006 connection loss. A locally closed client, a client before welcome and one marked rejected made zero retry calls.
- Join A then B with the same key on an otherwise empty 16-place host. Pass each displaced connection’s emitted code and reason into the client fixture. If a retry fires, reconnect that tab and model a successful welcome as [ready](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L1015-L1035). Stop after four retries. Observed slot 0 welcomes in order **A, B, A, B, A, B**, one connected player at the end. Two distinct keys yielded **A on 0, B on 1** and no replacement. This bounded sequence assumes both pages stay visible and each new session becomes ready before the next collision. It does not establish an infinite loop.
- The [browser host](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/matchHost.ts#L894-L918) also checks capacity before replacement. Treat this as a source observation. The close tests exercised the WebSocket path only.

**Proposed decision and acceptance test.** Give a deliberately replaced connection an explicit terminal outcome, so the displaced tab explains the handoff and waits for manual action. Preserve automatic retry for genuine loss. For a reconnect at capacity, decide whether an eligible handoff can use the existing place or should wait for the old transport to expire. Preserve admission and address limits, check eligibility before retiring the incumbent, and never count a guest key as proof of identity. Test a full host, a refused newcomer, overlapping closes, a normal drop, a deliberate handoff and travel. Require at most one active occupant, a single successful transfer and no automatic attempt by the displaced tab. Verify each transport’s signal independently.

## N08 · Retry deadlines and cleanup

**P2 · High confidence in callback behavior · Small client change.** [The regular retry budget](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/rejoinPolicy.ts#L5-L14) is 60 seconds. Following a map change gets 120 seconds. [The page](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L1075-L1122) checks time when scheduling a retry. The actual callback checks state, whether the attempt already ran and whether the page is visible. The deadline can pass between those two decisions.

| Clock control for ordinary link loss | Observed retry callbacks |
|---|---|
| Hide before the first 1 s timer, then wake at 59,000 or 60,000 ms | One at each tested wake time in separate runs |
| Same setup with wake at 60,001, 120,000 or 3,600,000 ms | One at each tested wake time, even an hour after loss |
| Visible, fail each attempt immediately | 15 calls at 1, 3, 6, 10, 15 and then every 5 seconds through 65 s |
| Wake at 500 ms or at the 1,000 ms timer | One attempt per run, no duplicate |

These are calls to try again. Host admission, [simulation-time place retention](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/match.ts#L9738-L9755), [expiry and reclaim](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/match.ts#L9804-L9830) and [reload checks](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/liveMatch.ts#L90-L95) have separate conditions.

Each scheduled attempt attaches [one online and one visibility listener](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L1244-L1255). Success or cancellation on the fifth attempt left five of each attached. Exhaustion left 15 of each. Ten independent one-try successes on one page left ten pairs, as did ten immediate cancellations with zero retry calls. A later visible event released all observed pairs with no extra attempts. This shows temporary retention. The fixture did not measure retained bytes.

**Recommendation.** Check the deadline when an attempt fires and define the exact endpoint consistently. Release the timer and both listeners together on success, cancellation, expiry, or when superseded. Require zero stale listeners without needing a future wake, a single callback on a timer and wake racing, and no regular retry beyond the budget. Preserve the separate travel window.

## N09 · A reused slot can resurrect a departed pose

**P0 · High confidence in returned poses, unknown rate in matches · Medium effort.** [The simulation can reuse a free slot](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/match.ts#L2219-L2227). [The decoder](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/net/interest.ts#L68-L116) drops a slot’s delta base when it is absent from both the player and hold lists. [Interpolation](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/interpolation.ts#L208-L250) can still consult [two seconds of frames](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/interpolation.ts#L112-L135) for a held slot. That search skips intervening frames without a pose, including ones that explicitly showed the player had left.

**Fresh join control.** For each population, place a live viewer in slot 0 at the origin and all other players at the same controlled distance, with no motion. [Interest management](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/net/interest.ts#L152-L189) starts above 32. A hold marks a player who is still present but whose current pose was omitted. [Encode](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/net/interest.ts#L223-L254), parse, decode, push and sample eight consecutive messages per run. The table counts distinct sampled slots including self across four starting phases. The viewer received its own position in each message.

| Population | 59 m, first message | 60–149 m, messages 1 and 2 | 150–180 m, messages 1 through 4 |
|---:|---:|---|---|
| 16 | 16 | 16, 16 | 16, 16, 16, 16 |
| 32 | 32 | 32, 32 | 32, 32, 32, 32 |
| 33 | 33 | 17, 33 | 9, 17, 25, 33 |
| 64 | 64 | 32–33, 64 | 16–17, 32–33, 48–49, 64 |
| 96 | 96 | 48–49, 96 | 24–25, 48–49, 72–73, 96 |

All 100 fresh starts had every slot by the fourth message. At 30 messages per second the three intervening intervals total 100 ms. Dead and spectator controls both returned 96 poses immediately. A brief initial gap is expected under the policy. The failure below requires prior history.

**Reuse test.** Keep 96 total slots when populated. Put the old slot 1 at x = 180 m from message 4 to 7, omit it entirely from 8 through 11, then reintroduce slot 1 at x = 190 m at message 12. Other remote slots stay at 170 m. At message 11 the old pose had already disappeared. In the next three samples it came back.

| Message index | Server tick | Sampled render tick, rounded | Slot 1 on wire | Sampled x |
|---:|---:|---:|---|---|
| 11 | 22 | 16 | Absent | No pose |
| 12 | 24 | 18 | Held | 180 m |
| 13 | 26 | 20 | Held | 180 m |
| 14 | 28 | 22 | Held | 180 m |
| 15 | 30 | 24 | Full, 190 m | 190 m |

Vary the return index over 12–15 and the new distance over 59, 60, 149, 150 and 190 m. Count an error only when a held slot yields the old x after the observed gap. At **33, 64 and 96** players, **10 of 20** cases per population had this result, with 16 stale samples per population. At **32** players, zero of 20 did. The sweep weights each boundary equally. It cannot estimate prevalence. Starting without the previous occupant or delaying the return to index 68 beyond the history window removed the stale position. No packet loss, out-of-order frames or delta errors were necessary.

**Recommendation.** Make a confirmed absence a boundary for pose lookup. Keep the old frames for the delayed timeline before the departure. Once past the gap, require a fresh pose before drawing that slot again. Continue carrying poses across ordinary holds. Test a quick return and a long return, near and far, both with and without snapshot merging. The [session feeds this buffer](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/session.ts#L3272-L3276) and [uses its poses for drawing and HUD updates](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/session.ts#L5553-L5598). Pixel output, actual slot turnover and real-world frequency remain open.

## N10 · Queued input loss and reconciliation

**P2 diagnostic · High confidence in the queue boundary · Small instrumentation change.** The host [retains 32 inputs and applies at most two per tick](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/match.ts#L154-L167). The client [keeps up to 120](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/prediction.ts#L621-L623). The different limits have separate purposes. [Queue trimming](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/match.ts#L2520-L2540) can discard predicted steps before the host applies them. An acknowledgement jump alone does not tell the client how many were discarded.

Use an empty queue, generate N consecutive commands via the local predictor and pass each through [input parsing](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/net/clientMessages.ts#L76-L95) and the host queue without draining. Model the [first two retained commands](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/match.ts#L3816-L3821) as applied and [reconcile](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/prediction.ts#L1187-L1246) with their last sequence. Replace movement with a fixed 0.05 m step so the discrepancy has an exact expected value. The model does not simulate physics, the live transport or a real player’s travel.

| N sent | Pending before ack | First retained sequence | First modeled ack | Replayed | Correction magnitude in model |
|---:|---:|---:|---:|---:|---:|
| 32 | 32 | 1 | 2 | 30 | 0.00 m |
| 33 | 33 | 2 | 3 | 30 | 0.05 m |
| 38 | 38 | 7 | 8 | 30 | 0.30 m |
| 60 | 60 | 29 | 30 | 30 | 1.40 m |
| 120 | 120 | 89 | 90 | 30 | 4.40 m |
| 121 | 120 | 90 | 91 | 30 | 4.45 m |

The correction was exactly the discarded count times the step size to the precision shown. The predictor smoothed the 33 and 38 cases and did not smooth 60, 120 or 121. The final acknowledgement left zero pending and exact agreement in all 11 runs, including 3, 6, 15, 30 and 48. **Next step.** Distinguish queue drops, pending evictions, acknowledgement age and replay counts in a controlled link trace before changing either bound. Keep existing per-tick limits and the input carry-forward rules in regression coverage.

## Reproduction boundaries

- Detached main `6842bdc8ba80bcee9e5d90aa4a61658d440963ad`. Node 24.22.3 and tsx 4.23.15. Ignore CSS and supply an empty client build environment in Node. No production edits.
- **N07–08.** Extract the pinned TypeScript functions `accept`, `humans`, `send`, `broadcast`, `awayKey`, `afterOnline`, `stopRejoin`, `reconnected`, `followTravel` and `onceBack`. Transpile with the repository TypeScript compiler. Supply in-memory connections, real parser, rate limiters and message guard, distinct synthetic guest keys, default admission and stubbed roster, join, hold and reclaim. The stubs assign slots in order and remember a held slot by key. Thus the server checks verify the decision and requested handoff, without verifying the full bot simulation. On the client use the real transport close handler, the session’s exit classification and retry policy. Replace UI, time and connection attempts with event targets, a controllable timer queue and call counters. Drive the [refusal](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/session.ts#L3213-L3219) and close states separately. No browser event loop, account flow or real sockets were used.
- **N09.** One fresh `SnapshotStream`, `SnapshotDecoder` and `Interpolator` per case. Use `tick = 2n` and `now = n × 1000 / 30` ms. Push the decoded players, empty projectile list and hold list before sampling at the same time. Fresh start indices 12–15 at distances 59, 60, 149, 150 and 180 m. Check unique sampled slots, the self position, held plus transmitted counts and arrival of delta records. Reuse tests change only slot 1 against the fixed background described above.
- **N10.** Generate forward-only inputs, no buttons, no look change. Use the actual `LocalPlayer.tick`, `Match.queueInputs` on a single human slot, and `LocalPlayer.reconcile`, with an inert collider, movement stub and no firing. Model a first host x of 0.10 and a final x of 0.05 times the number retained. Assert replay count, displacement and final pending count. The host’s simulation loop was not run.
