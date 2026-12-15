# Phase 4 · Reconnects and reused slots

[Phase 4](PHASE4.md) · [Upload and prediction](PHASE4-NETWORK.md) · [Original controls](ARCH-RECOVERY.md)

**The fixture caught five deliberately introduced faults.** Preparation used synthetic connections, scripted clocks and archived pose samples. There is no verdict on the pending reconnect or interpolation fixes. These checks complement [the owners’ regression tests](https://github.com/Dsoto1/splitters/blob/2e61a896aad6b36bd8ed934f5ebbbd410499ed1b/docs/perf/2026-12-15-gpt-arch-review.md) and do not execute branch code.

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

## Handoff

In local `work/p4/recovery` run `node selftest.mjs` for the offline checks. The dry run also parsed the [repository room fixture](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/test/server.test.ts#L9-L40), four page methods and the session callback with TypeScript 5.9.3. The future runner stopped at the common preflight on the preparation pin. No server or game started.

After source and fix review on integrated main, set `MAIN_TREE` and `MAIN_SHA` and use `"$MAIN_TREE/packages/server/node_modules/.bin/tsx" integrated.mts --live` from this directory. It is designed for [the real server with no listener](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/src/server.ts#L72-L84) and [in-memory connections](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/server/src/server.ts#L199-L228), a separate page clock and an ordered codec-to-interpolator replay. Require complete output from each. Recheck the extracted callbacks if the interfaces change. The production adapter has not run. A later transport comparison still needs genuine browser and server links, a full 16-place host and the [browser-host path](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/matchHost.ts#L894-L918).
