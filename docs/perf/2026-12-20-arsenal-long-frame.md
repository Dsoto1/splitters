# ARS-F1: the arsenal's 38–41 s "worst frame" (diagnosis)

Lane B weapons session, 2026-12-20, on main 0336accaa. The claim is in HANDOFF on wip/notes-b, and the lead gave the go at 11:00 UTC. This is a diagnosis only: no test, gate or timeout changes. Lane A owns the arsenal flow's waits and the FLAKES entries.

## Answer

**No 38–41 s frame happens. The number is wrong, because of how F3 starts measuring.** The overlay starts its frame probe partway through a frame:

1. `session.ts` checks `perfProbe.on` at the start of the frame (≈ line 5382). It is still off, so `beginFrame` doesn't run.
2. Later in the same frame, `this.perf.visible = this.showStats` (≈ line 5943) turns the probe on.
3. At the end of the frame, `perfProbe.on` is now true, so `endFrame(end)` runs (≈ line 5957).
4. `frameStart` was never set for this frame. It is still 0 if the probe has never run on this page. If it ran before, it holds the start of the last frame measured then.
5. So the first frame the probe records is `end − 0`, which is `performance.now()`, the page's age. Its "game" time is that number minus render.

Later readings have the same fault. Turning F3 off and on again gives a first frame as long as the time the overlay was hidden.

`perfProbe.use()` already resets `lastFrame` and `pending` when the probe turns on, after the M1 Pro recordings that opened with 99 s and 139 s "frames". It doesn't reset `frameStart`, and it doesn't cover the probe turning on between `beginFrame` and `endFrame`.

## (1) Where it falls in CI

The F3 check is the arsenal flow's first step: load, in play, then F3. Its reading is the only one in the flow. The F3 key is pressed again right after the report, which turns the overlay off.

| run · job | previous flow ended | F3 read | page age at F3 (about) | worst | frames in window |
|---|---|---|---|---|---|
| 50591926909 · e2e 12/16 | 06:51:04 | 06:51:47 | ≈ 42 s | 41 451 ms | 2 (avg 21 502) |
| 50598104970 · e2e 13/16 | 09:32:00 | 09:32:40 | ≈ 39 s | 38 104 ms | 2 (avg 19 817) |
| 50591888504 · e2e 11/16 | 07:35:04 | 07:36:01 | ≈ 56 s | 3 006 ms | ≥ 3 (avg 1 670) |

What the table shows:
- The reading is always at the same point, and there is one bad frame per run.
- "worst" tracks the page's age at the moment F3 is pressed.
- When the check reads the overlay on the second measured frame, the window holds two frames: the bogus one and a real one. The real one works out to about 1.5 s: 2 × 21 502 − 41 451 ≈ 1 553 ms, and 2 × 19 817 − 38 104 ≈ 1 530 ms.
- When the check reads later, the bogus frame has left the 5 s window, so the worst shown is a real one (3 s, run 50591888504). The "hitches in the last minute" count still includes it.
- So "every arsenal run shows ~40 s" holds only when the overlay is read on its second frame.

## (2) Local reproduction and attribution

Setup: SwiftShader (headless Chromium, `CHROMIUM=/opt/pw-browsers/chromium`), main's client build, Rockfall Canyon offline, `weapons=standard&test=1&god=1`, the same URL and viewport as the flow. The page keeps its own `requestAnimationFrame` interval log as the ground truth. Scripts: `docs/verify/2026-12-20-arsenal-long-frame/f3probe.mjs` and `gives.mjs`.

| wait after in play | F3 pressed at page age | overlay worst (1st reading) | longest real frame (rAF) | F3 off 15 s, on again: overlay worst |
|---|---|---|---|---|
| 0 s | 47 157 ms | **48 221 ms** | 4 200 ms | 18 242 ms |
| 20 s | 62 932 ms | **63 759 ms** | 3 100 ms | 17 112 ms |

- The first reading equals the page's age within about 1 s (the frames between the keypress and the read), and it grows with the wait.
- The second reading equals the time hidden, plus the keypress and the wait.
- The page's own frame log never had a frame over 4.2 s. That frame was during the load, before F3.
- Shader compiles, gun loads, texture uploads, freezes and GC don't explain it: the long "frame" was never drawn.

Real frames while the flow's 12 guns are given and fired one at a time (3 s each, rAF intervals):

| step | frames | median | p95 | max |
|---|---|---|---|---|
| idle 5 s | 6 | 883 | 1 217 | 1 217 |
| oil slicker → repulsion (12 guns) | 5–7 each | 717–1 133 | 850–1 450 | **850–1 450** |

Giving a gun costs no more than the page's normal ~1 FPS under software rendering. The worst was 1.45 s, on the railgun, against 1.2 s idle.

## (3) Real hardware

- **The bogus frame happens on real hardware too, at full size.** It is a timestamp bug, not a slowdown.
  - Every first F3 reading on a page shows a "worst" equal to the page's age.
  - Every re-opening shows a "worst" equal to the time it was closed.
  - At 60 FPS the 5 s window drops it after about 5 s. The "hitches over 50 ms in the last minute" count, and the frame list in the copied performance report (Pause → Settings), keep it for a minute.
  - So an owner's report copied within a minute of opening F3 carries a fake frame tens of seconds long. It is probably the same family as the M1 Pro recordings' 99 s and 139 s openers.
- **No real hitch from many guns at once:** under the software renderer, giving 12 guns adds nothing measurable above the base frame. The flow gives them one at a time, as a pickup would.
- The match recorder and the trace turn the probe on from a menu or a key event, between frames. Only the overlay turns it on inside a frame, so recordings aren't affected by this path. They had their own `lastFrame` fix.

## What this means for the arsenal draw-check flakes

The "one ~40 s frame against a 30 s wait" idea in docs/FLAKES.md ("Noted by hand") and QUEUE is ruled out: no such frame happens. The drop check and the mix-up check each waited the full 30 s at about 1 FPS (about 30 frames). Their cause is somewhere else: the host's swap, the receive and apply path, or the draw itself, as GPT's CI02/04 note asks lane A and lane B to trace. That stays lane A's, and its FLAKES entry is lane A's to update.

## (4) Proposed fix (not built)

**XS, client only, a few lines plus one unit test.** Owner: the perf session (`perfProbe.ts` and `perfOverlay.ts`), or this session if the lead assigns it.

- **(a) Close only a frame that was opened.** `perfProbe` keeps an `open` flag: `beginFrame` sets it, `endFrame` returns early when it isn't set, and `use()` clears it when the probe turns on. The first frame after F3 is then not recorded, and the next one is measured from its own start.
  - Cost: one field, two lines.
  - It also protects any future caller that turns the probe on inside a frame.
- **(b) Or move `this.perf.visible = this.showStats` to before the `perfProbe.on` check** at the top of the frame. That is smaller, but only fixes this one caller.

Recommendation: (a).

Test: `perfSplit.test.ts` or a new `perfProbeOpen.test.ts`. Turn the probe on between `beginFrame` and `endFrame`, at `performance.now()` ≈ 40 s. With the bug, the first recorded `dt` is about 40 000 ms, so the test fails on main. With (a), no frame is recorded until a whole frame has run.

- Reduce flashing: not affected.
- The arsenal flow's F3 check doesn't change, because it only checks that the lines exist.
