# Phase 4 · Reconnects and reused slots

[Phase 4](PHASE4.md) · [Upload and prediction](PHASE4-NETWORK.md) · [Original controls](ARCH-RECOVERY.md)

## Integrated recovery checks

**19 December 2026 · [Main d6d5677b5](https://github.com/Dsoto1/splitters/commit/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4) · N07 and N08 controls.** N07 and N08 are in the [integrated history](https://github.com/Dsoto1/splitters/compare/16500426c294e6a869b9d9dc9a52b2f6e7a53676...d6d5677b5e77b224b8dd4c60667cfdcddb888ce4). The [server](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/server/src/server.ts#L656-L698) checks the incoming player before displacing the old link. The [retry policy](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/rejoinPolicy.ts#L9-L22) keeps recovery and travel clocks separate. All connections used isolated loopback fixtures with disposable identities.

**Admission and retry controls · 11:41:02 UTC.** All ten cases below ran against the integrated server in memory. Both close orders passed, including capacity, a distinct third player, return after a genuine drop and a refused replacement. The old connection closed once with 4010 and the replacement reason on transfer. The six synthetic clock cases exercised the integrated transport and extracted application callbacks. Loss retried at 1 s and a delayed wake at 59 s. Replacement, refusal, expiry at 60,001 ms and cancellation made no attempts. No retry timers or wake listeners remained. The close-only replacement signal also stopped retrying. This does not measure physical tab suspension.

**Browser links · 11:46:55–11:47:44 UTC.** Chromium 156.0.8078.79 opened independent WebSockets on one local page. At every stage each surviving peer had to answer a new ping, receive a later snapshot and match the roster. All 229 checks passed across 32 stages. Protocol 5, map format 79. Of 51 hellos, 40 were accepted and 11 refused. Nine transfers closed the original link. Distinct guests, refused replacements, same synthetic account with a different key and the reverse, disconnects and reclaims all preserved the expected identities.

| Path | Peer checks | Loss and return |
|---|---:|---|
| Dedicated test room, seed 42, cap 2 | 18 / 18 | Clean disconnect, reclaimed |
| Dedicated Jasper, seed 42, cap 16 | 130 / 130 | Clean disconnect, reclaimed |
| Jasper MatchHost, 10 guests plus local host, seed uncontrolled | 81 / 81 | Forced adapter interruption, reclaimed |

The dedicated listener used real sockets. MatchHost ran in Node behind a WebSocket adapter. These tests cover the handoff and observed close reasons. They do not establish WebRTC behavior, physical network loss, identity-provider behavior or the timing of a suspended browser tab.

### N09 · Old pose reappears on slot reuse

**Before the fix · main d6d5677b5 at 11:41:15 UTC.** The [queue](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/docs/QUEUE.md#L306) at that revision listed N09 for a fix. The [held-slot search](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/interpolation.ts#L220-L237) skipped intervening frames where the player was absent. In the 96-slot example, slot 1 correctly disappeared at sample 11. The viewer then saw the previous occupant at 180 m on holds 12–14 before the replacement at 190 m arrived at 15. The new occupant eventually appeared. No duplicate poses were seen.

| Population | Reuse cases with a stale pose | Stale samples |
|---|---:|---:|
| 32 | 0 / 20 | 0 |
| 33 | 10 / 20 | 16 |
| 64 | 10 / 20 | 16 |
| 96 | 10 / 20 | 16 |

The protocol below drove **2,320 ordered WebSocket messages** on a real loopback connection through the integrated snapshot codec and interpolator. Positions, sample clock and population were synthetic. The 80 reuse cases crossed start indices 12–15 and distances 59, 60, 149, 150 and 190 m. All 100 fresh starts and five controls including continuous holds and never-occupied slots passed. The first reader also flagged 60 empty samples at 32 players. Rechecking the stored data showed exactly the expected three-sample interpolation delay in each of those 20 unthinned cases, followed by the correct new pose. No stale sightings were removed.

**Live dedicated Jasper · 11:49:04–11:49:35 UTC.** A new guest took slot 1 after a clean departure. With 33 connected players and a distant replacement, the slot was absent at snapshot indices 68–71. The old position (194, −46.64) reappeared at **72, 73 and 74**, after the departure tick even on the delayed rendering clock. The new position (−42.96, 109.37) appeared at 75 and persisted through 80. Both actual arrival times and a steady 30 Hz replay agreed. Neither the 32-player distant control nor the 33-player nearby control showed a stale return after rejoin. Both received a full update immediately. Earlier transitions across 32 can still show a delayed sample from before departure. Indices are server tick divided by two. This is a controlled socket schedule with fixed starting positions, not an estimate of match frequency or visible frame duration.

**Recovery closeout · 19 December 2026, 20:03:25–20:04:33 UTC.** Verified [Lane A’s N09 fix](https://github.com/Dsoto1/splitters/commit/6c46c0ed2e69806c5e6aec2f89c8007870ce2ebc) in [main 13707caad](https://github.com/Dsoto1/splitters/commit/13707caad1f79f2e9afcf17e77d10f4833d6b222). The [interpolator](https://github.com/Dsoto1/splitters/blob/13707caad1f79f2e9afcf17e77d10f4833d6b222/packages/client/src/game/interpolation.ts#L220-L244) now stops looking back at an empty slot and continues across explicit holds. The isolated Node 24.22.3 server and client modules ran from a clean detached sparse checkout. All 986 checked-out blobs matched the Git tree, including St. Jasper’s. The lockfile and package manifests matched the earlier frozen install. Only the N09 tests changed revision.

- **0/80 reuse cases returned an old pose**, down from 30/80. The identical ordered loopback sweep had 2,320 messages, zero stale samples (previously 48), zero duplicate poses and no other mismatches. All 100 fresh starts and five controls passed, including ordinary continuous holds. In the 96-player example the slot stayed empty through holds 12–14. At 15 it showed the new 190 m position.
- **Three live dedicated Jasper tests passed.** The server assigned the replacement the vacated slot 1 in every case. With 33 players at distance, snapshot 63 was empty. Holds 64–66 stayed empty on both actual arrival and steady 30 Hz clocks. Both showed the replacement at 67 through 72. The nearby 33-player control had a full update at 64. The 32-player control received the update at 72 and showed it at 75 after the usual six ticks. Neither control showed the former occupant.

These results close the tested reconnect and identity cases alongside the earlier N07 and N08 evidence. Immediate replacement without a transmitted empty slot remains untested. The [local network closeout](PHASE4-NETWORK.md) covers separate load and prediction measurements. Keep the empty-slot and continuous-hold pair for regressions. Internet loss, production rollout and hardware presentation remain outside this result.


## Offline preparation · 15 December 2026

**The fixture caught five deliberately introduced faults.** Preparation used synthetic connections, scripted clocks and archived pose samples. The following controls predate the live checks above. These checks complement [the owners’ regression tests](https://github.com/Dsoto1/splitters/blob/2e61a896aad6b36bd8ed934f5ebbbd410499ed1b/docs/perf/2026-12-15-gpt-arch-review.md) and do not execute branch code.

## N07 · Preserve one responsive connection per occupied place

Use a two-person test room. Open the first player, add a second where specified and request a transfer, refusal or ordinary rejoin. Run every case twice. Deliver the transport close callback inline once and after the new hello returns once. Compare the roster on both sides of the delayed callback. Check that each surviving connection answers a fresh ping.

| Setup | Expected outcome |
|---|---|
| One occupied place, same player returns | Welcome in the original slot, previous connection closes once |
| Two occupied places, same player returns | Same result with two distinct slots still occupied |
| Two occupied places, a third player joins | Explicit refusal and close, both existing players remain active |
| Two occupied places, first link closes before return | The first player reclaims the held place |
| One occupied place, incoming connection fails admission | Refusal, original connection still responsive and unchanged |

All ten clean model cases passed. The following counts are failed model cases out of ten after one fault was injected at a time. These are test sensitivity checks.

| Injected fault | Cases caught |
|---|---:|
| Full check blocks a valid transfer | 2 |
| Failed admission disconnects the incumbent | 2 |
| Successful transfer gets the wrong slot | 4 |
| Delayed close removes the new occupant | 2 |
| Surviving connections stop answering | 10 |

A silent hello is incomplete evidence. Never accept a missing response as a successful refusal.

## N07 and N08 · Follow the old tab and the retry clock

Feed the observed replacement signal and any explicit refusal into the [transport close path](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/netTransport.ts#L50-L77) with the [session callback](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/session.ts#L1644-L1656), [retry policy](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/rejoinPolicy.ts#L5-L29) and [application retry logic](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L1075-L1122) on a deterministic clock. Keep host travel on its separate 120-second policy.

Require no automatic attempt after replacement, refusal, cancellation or a hidden wake after 60,001 ms. A genuine loss retries once in the one-attempt control. A wake at 59 seconds retries once. After success, cancellation or expiry, require no pending timer or [wake listeners](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/main.ts#L1244-L1254). All six model paths passed. The analyzer distinguished six good from nine faulty schedules, including duplicate calls, overdue attempts and stale listeners. The fake transport does not cover actual browser tab suspension.

## N09 · Retain the new occupant and ordinary holds

Use a viewer at the origin and 96 slots. At snapshot indices 4–7 slot 1 was at 180 m. It disappeared for 8–11. A replacement at 190 m was held at 12–14 before arriving in full at 15. At the known six-tick delay the prior pose had already vanished by 11. Verify [the transmitted state and hold list](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/net/interest.ts#L152-L189) before testing [the sampled slot](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/interpolation.ts#L208-L250). Demand no stale pose, no duplicate, and an eventual new pose. Test a continuous held player separately so suppressing every held slot cannot pass.

The reader found the old 180 m pose precisely at 12, 13 and 14 in the archived reuse case. It found none in the archived never-occupied and 32-slot controls. The scripted continuous case rejected a dropped pose. Missing frames and an absent slot substituted for a hold were both rejected. These results use [the earlier evidence](ARCH-RECOVERY.md) from `6842bdc8`. Repeat across the original phase and distance sweep after integration.

## Original fixture handoff · 15 December

In local `work/p4/recovery` run `node selftest.mjs` for the offline checks. The dry run also parsed the [repository room fixture](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/test/server.test.ts#L9-L40), four page methods and the session callback with TypeScript 5.9.3. The future runner stopped at the common preflight on the preparation pin. No server or game started.

After source and fix review on integrated main, set `MAIN_TREE` and `MAIN_SHA` and use `"$MAIN_TREE/packages/server/node_modules/.bin/tsx" integrated.mts --live` from this directory. It is designed for [the real server with no listener](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/src/server.ts#L72-L84) and [in-memory connections](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/src/server.ts#L199-L228), a separate page clock and an ordered codec-to-interpolator replay. Require complete output from each. Recheck the extracted callbacks if the interfaces change. The integrated tests above now cover browser sockets and the 16-place server. A direct WebRTC comparison would still need the [browser-host path](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/matchHost.ts#L894-L918).
