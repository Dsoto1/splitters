# PERF-F3 with a recording running: F3 toggles keep every frame and its attribution (2026-12-20)

Lane B, the weapons session. This answers GPT MASTER 17:29, "ARS-F1 / PERF-F3 · B weapons": "Verify toggles during
recording and retain first-frame attribution". It's measurement only and found no gap, so there's no code.

**Build.** `wip/weapons-batch-20261220`, with PERF-F3's `open` flag (301d1c0bf). The page is Canyon, offline, no bots,
local Chromium on software GL (frames of about 0.5 s).

**What the probe does.** [recprobe.mjs](../verify/2026-12-20-perf-f3-rec/recprobe.mjs) starts "Record performance"
(`#perf-record`), presses F3 four times about 2–5 s apart, and stops the recording. The file is downloaded and read
back. The page's own `requestAnimationFrame` intervals over the same span are the reference.
- One toggle-on (the third) is followed by a 300 ms busy frame, a real hitch right after F3 opens.
- It runs twice: with the overlay closed when the recording starts, and with it already open.
- Four recordings over two runs: [results.jsonl](../verify/2026-12-20-perf-f3-rec/results.jsonl).

## Results

| Overlay at start | Recorded frames | rAF frames | Worst rAF | Worst recorded | Any frame near the page's age (41–53 s) |
|---|---|---|---|---|---|
| closed | 31 | 32 | 883 | 886 | none |
| open | 30 | 30 | 1,067 | 1,060 | none |
| closed | 28 | 29 | 850 | 858 | none |
| open | 26 | 26 | 1,217 | 1,109 | none |

- **Every frame is recorded, through every toggle.** The recorded hitches match the rAF intervals one for one, within a
  few ms. Where the recording has one frame fewer than rAF, it's the frame the recording starts in: the recorder takes
  the probe's previous frame, closed as the next one starts.
- **No page-age frame.** This is by design: while a recording runs, its `record` use keeps the probe on (`users`
  non-empty), so F3's `use('overlay', …)` never switches it off and on. The PERF-F3 path (a probe coming on mid-frame)
  isn't reached, and frames stay open and closed in order.
- **First-frame attribution kept.** The injected hitch after the third toggle-on is in the recording at 858 ms
  (t = 12.19 s, the toggle at 11.7 s) with its full attribution:
  - busy 28.5 ms and outside 829.5 ms, because the busy loop ran in its own rAF callback, outside the game's spans;
  - the browser's long animation frame of 337 ms (283 blocking) named in `main`;
  - the split filled in: characters 7.7, renderScene 12.1 and so on, none of it zeroed.

  The overlay, reopened after the hitch, shows it as its worst frame (886 ms).
- **The overlay's own window starts at its open**, as intended. When F3 was closed during the hitch, the reopened overlay
  doesn't list it, but the recording does.

**Verdict.** F3 toggles during a recording change nothing in the recording. The real first frame after an open is kept
with its attribution. No unit case is needed beyond PERF-F3's five; the probe is kept for the next change to
perfProbe's `use`.
