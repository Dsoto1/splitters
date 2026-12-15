# Browser interruptions · Returning to play

[Master list](MASTER.md) · [Findings](FINDINGS.md) · [Tested main 3a2b25e9](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1) · 15 December 2026 UTC

**A queued action survived a three-minute freeze.** Movement stopped correctly when the tab lost focus. The first sample after the browser returned pointer lock still sent the earlier jump. Releasing the key before taking the mouse back also reproduced the problem in separate short trials.

The input results are reproducible at the client sampling boundary. The timing tests below use an injected clock or a controlled message queue. Neither establishes the frequency of a problem in a live match.

## BR01 · P1 · An action can cross a focus change

Start with pointer lock. Deliver a keydown immediately before changing tabs or minimizing the window, with no input sample in between. Wait for the browser to report hidden and unfocused. Sample twice there and twice again after returning to a visible, focused page without pointer lock. Click to take the mouse back and read twice more. Each read calls `frame(1/60)` then `sample()`. In the primary set the keyup follows both reads.

| Input before loss of focus | First read after tab return and lock | First read after minimize and lock | Second read |
|---|---|---|---|
| Space · Jump | 3/3 sent 1 | 3/3 sent 1 | Clear |
| F · Use | 3/3 sent 16 | 3/3 sent 16 | Clear |
| V · Dodge | 3/3 sent 262144 | 3/3 sent 262144 | Clear |
| W · held movement | 0/3 moved | 0/3 moved | Clear |
| No key | 0/3 acted | 0/3 acted | Clear |
| Space sampled before leaving | 0/3 repeated | 0/3 repeated | Clear |

All 36 trials were neutral while hidden and while focused without the lock. **Release control** · In another 12 trials, one per row and mode, send keyup once visible and before clicking. All six previously unconsumed actions still fired exactly once. All six control sequences stayed neutral. This distinguishes a queued action from a held or repeating key.

**Long interruptions** · In separate runs, first confirm W produces forward 1, then queue Space and switch tabs. Freeze the hidden page with Chromium’s lifecycle command for 30 or 180 seconds, resume, foreground and take back pointer lock. The measured intervals including resume and foreground handling were 30.159 and 180.163 seconds. Both recorded freeze and resume events. Both returned forward 0, buttons 1 then 0 on the two locked reads. These were real elapsed waits under a browser page freeze. OS sleep and hardware wake behavior remain untested.

[Blur](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/input.ts#L295-L307) clears held input. [Action handling](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/input.ts#L425-L460) queues these commands separately. [Unlocked reads](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/input.ts#L1138-L1189) return early. A subsequent locked read consumes the queue. [Session polling](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L5266-L5281) masks commands in waiting, countdown and intermission. We did not observe a server accepting an action or bypass that mask.

**Acceptance** · Invalidate unconsumed gameplay actions on deactivation and check the pause and focus paths together. Repeat with keyup before and after relock. Require neutral first and second reads, one action for a fresh press, and intact menu selections. Include a second seat whose device remains connected. The narrow pre-sample timing is intentional.

## BR02 · P2 · Cancelling a centre touch commits a tap

The [pointer tracker](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/touchControls.ts#L163-L193) routes release, cancellation and lost capture through one end handler. The [centre gesture](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/touchControls.ts#L305-L360) turns a short end into Jump.

Using Chromium touch input on a 200 × 200 pad starting at (80, 80), press (180, 180) and cancel promptly. **4/4 cancellations emitted Jump**, matching 4/4 ordinary taps. Cancel at (180, 120) instead and 4/4 movement gestures stopped with no jump. Browser pointer cancellation was observed. Test cancellation separately from a deliberate lift. Clear timers and movement on both paths and commit a tap only on a valid lift.

In 12 more drag trials (four tab switches, four minimizations, four short hidden freezes of 150 ms), no lift or cancellation was sent until after returning. Forward remained +0.6 for two samples in all 12, then cleared on cancellation. This describes a continuing contact. Whether a real device can lose the lift and leave movement stuck requires a phone test. Verify release during the interruption on touch hardware.

## BR03 · P2 investigation · Counting merged snapshots can miss a long delay

Two mechanisms affect the work after an interruption. Their clocks and limits differ.

**Host clock** · Run the unchanged [host loop](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L386-L429) with injected clock and wake scheduling, tick-only steps, no remote seats and a counting sink. Exclude the start tick. These counts exercise scheduling limits without simulating the actual cost of a step.

| Wake pattern | Elapsed seconds | Ticks executed | Largest batch | Snapshots | Reported dropped ticks |
|---|---|---|---|---|---|
| Hidden, once per second | 30 / 180 | 1,799 / 10,800 | 61 / 61 | 900 / 5,400 | 0 / 0 |
| One wake, still hidden | 30 / 180 | 150 / 150 | 150 / 150 | 75 / 75 | 1,649 / 10,649 |
| One wake, visible | 30 / 180 | 4 / 4 | 4 / 4 | 2 / 2 | 1,795 / 10,794 |

Catch-up is deliberately bounded. The last column is the loop’s counter with rounding and accumulator reset, so it is approximate. A longer control with 480 one-second hidden wakes produced 28,799 steps, and diagnostics stopped growing at 20,000 samples. See [host reporting](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L456-L478) and [transport](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/localTransport.ts#L394-L420).

**Page queue** · In a single synthetic turn feed the [snapshot coalescer](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/snapshotMerge.ts#L74-L137) 900 or 5,400 ordered snapshots, ticks increasing by two, one `land` visual and one `msg` per snapshot. Hold scheduled callbacks until all input is enqueued. Alternate between no intervening messages and one `stats` message every 30 snapshots. This isolates the effect of ordering. It does not predict browser scheduling or assert that all these messages wait together in practice.

| Intervening messages | Snapshot deliveries | Largest merged group | Late groups | Visuals forwarded |
|---|---|---|---|---|
| None | 2 / 2 | 899 / 5,399 | 1 / 1 | 2 / 2 |
| Stats every 30 | 31 / 181 | 30 / 30 | 0 / 0 | 900 / 5,400 |

All messages survived and the final ticks were 1,800 and 10,800. An intervening message flushes the group. Exactly 30 snapshots stay below the late condition of **more than 30**. [Session handling](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L3454-L3458) separately skips visuals while hidden. The case to check is delivery after visibility returns. No live burst, visible stall or memory leak has been established.

**Next evidence** · With the existing T04/N11 recorder work, compare oldest queued timestamp, visibility at delivery, tick gap and visual count on the first visible frames. Keep ordered state changes and messages intact. Require a measured problem before changing the threshold.

## Reachability and limits

- In a separate Chromium fixture, create input and touch objects, switch tabs, return, dispose both, remove their parent and clear the event log. Five pairs held by strong references stayed reachable. Release them, then run 20 and another 60 cycles. After two explicit collections per batch, zero old inputs and zero old touch controls remained reachable via weak references. Both batches ended at 71 DOM nodes and 110 listeners.
- Keep each flushed coalescer alive. Sample every tenth input envelope and its message. Across the four cases, 0 of 1,260 sampled envelopes and 0 of 1,260 sampled messages remained reachable after collection. These checks cover the fixtures only. They do not measure natural allocation survival, a full game session or Phase 3.
- Chromium 156.0.8078.79 on Linux, headless Ozone, disposable localhost pages, real browser focus and visibility changes, same-window tabs, browser minimization and DevTools Protocol input. The fixture bundled main’s `InputState`, `TouchControls` and `SnapshotCoalescer` with their shared constants. No production modifications, game launch, online peers, external traffic to a match or hardware performance estimates.
