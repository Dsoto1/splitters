# LAGCOMP-ROUND, prototype B1: judged where the shooter last saw them (measurements still running, 2026-12-22)

Not the report yet: it comes with the paired runs below. Prototype `proto/lagcomp-b1` (never merges), on main 3dcd041de7.

**Withdrawn (2026-12-22): "17 to 24 of 24 heads" and "17.0 to 4.1 cm"**, the first player's shots on main against B1
(`trace-main-first.jsonl`, `trace-b1-first.jsonl`; so too the second player's 22 to 24, `trace-*-second.jsonl`, and the
aim led a frame, 6.3 to 11.3 cm). They are averages of two separate runs whose frames fall at different points between
ticks: shot by shot, 0.12 against 0.71 of a tick at 30 fps with a late snapshot, second phase; 0.18 against 0.65 at
60 fps on time, second phase. Part of each difference is that timing, not the stamp. Don't build on them.

In their place, **the same bullet judged at both stamps** by the match's own code, so nothing else can differ:
- `trace-pair.mjs` (proto branch): both seats, 30 and 60 fps, snapshots on time and late, running and jumping. To run.
- `cover-frames.mjs` (proto branch): a target running behind cover, asked at every frame until 0.6 s after it is gone,
  on a shared screen and for one player online at 0, 50 and 100 ms. To run.
- `cover-b1.json` was already made that way (96 passes, 36 aims each) and stands. It never fires once the target has
  left the shooter's screen, so it can't say how late the last hit comes.
