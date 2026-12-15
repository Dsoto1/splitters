# Simulation worker failure and recovery

[Master list](MASTER.md) · [Findings](FINDINGS.md) · [Main 3a2b25e9](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1) · 15 December 2026 UTC

**The worker can still accept input after the simulation stops.** In three controlled failures, the last snapshot stayed at tick 6 even as later input and Ready callbacks ran. A separate error outside the simulation left the clock advancing normally. A recovery decision needs evidence of simulation progress.

These are failure-handling tests. The faults were injected in isolation. They establish what happens under those conditions, without showing how often a player hits them or explaining any recorded Mac stall.

## WK01 · P1 · A stopped simulation can leave the session connected

The [host loop](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L386-L414) calls `step()` before [scheduling its next wake](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L483-L493). Once welcomed, the [page relays a worker exception](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/localTransport.ts#L309-L324) as an error. [Crash reporting](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/crashReport.ts#L35-L40) can show it to the player. This path never calls the [transport failure callback](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/localTransport.ts#L456-L460) that [the session uses to exit](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L1648-L1659).

Use the real scheduler with a controlled tick source. After the welcome, sample the last delivered tick about 320 ms later, send input 4 and Ready, wait another 2.15 seconds, then sample again. Each row had three independent Chromium pages.

| Condition | Snapshot ticks at the two reads | Later input and Ready dispatched | Automatic exit |
|---|---|---|---|
| Throw from step with tick at 7 | 6 → 6 in all three | Both in 3/3 | 0/3 |
| Throw in a separate timer at 80 ms | 20 → 150 twice, 22 → 152 once | Both in 3/3 | 0/3 |
| Worker closes itself at 75 ms | 4 → 4 twice, 6 → 6 once | Neither in 3/3 | 0/3 |

The step and timer exceptions both reached the page error listener. Silent worker exit produced no page error. In all stalled cases the transport remained open, with its guest-link interval and hooks installed until explicit teardown. No evidence here that an ordinary worker exception always kills the worker.

**Recommended regression.** Surface a terminal loop exception once through the normal failure path. For silent loss, check advancing host ticks alongside visibility, legitimate pauses, startup and transitions. A responding message handler alone cannot establish progress. Preserve the healthy timer-error control. Offer a clear return or recovery path, and never silently start a second authoritative match after welcome.

## WK02 · P1 · A dispatch exception drops the following command

The [worker’s promise queue](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/simWorker.ts#L29-L48) handles the previous rejection on the following message. For a regular message, that handler returns without dispatching the new command. This differs from a lost packet or input coalescing.

In the local fixture, inject one synchronous exception inside the receiver of input 1. Record every attempt at the receiver and the commands posted by the page. The first input in the table reached its handler before it threw. The trailing Ready is an explicit probe of recovery.

| Page posted in order | Worker callbacks in order | Repeats |
|---|---|---|
| 1, Ready, 2, 3, 4, Ready · control | 1, Ready, 2, 3, 4, Ready | 3/3 |
| 1 throws, Ready, 2, 3, 4, Ready | 1, 2, 3, 4, Ready | 3/3 |
| 1 throws, 2, 3, 4, Ready | 1, 3, 4, Ready | 3/3 |

Ticks continued in every trial. The [host dispatch](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L1392-L1406) handles input and Ready separately. The real client [sends Ready after loading](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L4182-L4197). The controlled ordering above proves the loss of the next message. It does not establish that live players sent these commands in that order.

**Recommended regression.** Handle rejection in the same queue item. Continue with the next item exactly once if the failed action is recoverable. If state is unsafe, fail the transport explicitly. Test Ready and a seat change after a fault. Retain the missing-core error response.

## WK03 · P2 · A pending startup keeps waiting

The [worker preloader](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/localTransport.ts#L53-L80) can issue a navigation warm-up before start. [The worker serializes it with start](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/simWorker.ts#L13-L34). [Local launch](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/main.ts#L783-L803) has a different path from the [optional deadline on joining a friend](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/main.ts#L876-L902).

- Delay the worker’s core module HTTP response on localhost by 36 seconds. At 32.14 seconds there was no welcome or failure. One synthetic connected peer had produced 18 replay entries including link updates. Once the response arrived, welcome and snapshots followed by 37.35 seconds and the replay list cleared.
- Separately hold the navigation warm-up promise pending, then hold host startup pending in a second run. After at least 31 seconds each, the first had entered warm-up only, the second had entered start. Neither welcomed, closed or raised an error. The [pre-welcome queue](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/localTransport.ts#L383-L391) held 19 and 18 messages respectively with [one connected guest](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/localTransport.ts#L475-L485). Both cancelled cleanly at the transport boundary.
- The slow-success control is important. A fixed 30-second automatic abort would have discarded a recoverable start. Add progress and cancellation, distinguish prewarming from active loading and coalesce redundant link-state reports without reordering player commands. The two held promises were deliberate. No natural indefinite hang or measured memory leak is claimed.

## Startup and teardown controls

The primary matrix covered 14 conditions × 3 fresh pages. The nine dispatch trials and nine post-welcome failure or error-control trials above account for 18 of 42. The other 24 were as follows.

| Condition | Observed outcome |
|---|---|
| Normal startup | 3/3 workers welcomed and progressed |
| Worker constructor throws, entry HTTP 404, entry initialization throws | 9/9 switched to the page, welcomed once and progressed. One queued guest and its first message were present exactly once in each page host. |
| Core HTTP 404 or host start rejects | 6/6 closed once with a reason. No duplicate welcome. |
| Navigation warm-up rejects | 3/3 continued to start in the worker |
| Cancel after entering delayed startup | 3/3 terminated before welcome. Double close caused no second termination. |

The [fallback before welcome](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/localTransport.ts#L290-L355) and [explicit failure](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/localTransport.ts#L435-L459) both handled their tested cases. An entry failure and a dynamic core failure follow different paths.

**Disposal control.** In a separate page, create and close three transports including two strongly held reference controls, then release them. Run two batches of five sequences. Each sequence cancels a worker, closes another, starts a replacement, then calls the retired handler with a late welcome and failure. Only the ten replacements delivered welcome. No stale failure reached the page. The [receive guard](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/localTransport.ts#L393-L400) and [cleanup](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/localTransport.ts#L569-L601) held.

Across 33 constructions, 33 worker termination calls and 33 synthetic link closes were observed. All 11 workers that Chromium exposed as running also closed. Some were cancelled before a worker target appeared. Transport visibility and page-hide listener balances, live intervals and the global test hook returned to zero. Two explicit collections per batch kept the two positive controls while referenced, then found zero earlier worker wrappers or transports via weak references after each batch. This says nothing about the lifetime of a rendered scene or the intentionally prewarmed unused worker.

## Scope and reproduction

Chromium 156.0.8078.79 on Linux, Node 24.22.3, esbuild 0.28.2, ephemeral loopback server, isolated browser contexts. Bundle [LocalTransport](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/localTransport.ts) and [MatchHost](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts) from the pinned source, using its matching shared modules. Transpile the [worker entry](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/simWorker.ts) as a module, preserving dynamic import. Serve the core with the production host, sink and dispatch functions. Use synthetic initialization in place of game content, real inputs at the transport API and a controlled single-slot tick source that supplies the scheduler’s minimal methods. Disable binary snapshots with `?perfoff=snapbin`. The fixture counted callbacks and ticks, without rendering or running a game. No external service, physical device, operating-system crash, actual multiplayer disconnection or integrated Phase 3 measurement was involved.
