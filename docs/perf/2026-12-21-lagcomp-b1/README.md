# LAGCOMP-ROUND, prototype B1: judged where the shooter last saw them (measurements still running, 2026-12-22)

**WITHDRAWN: every online row marked 50, 100 or 150 ms, or late, from before 12:45 UTC on 2026-12-22, here or anywhere else. Don't count them; the new runs carry their measured delay in ticks.**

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

**Corrected (2026-12-22): the two-machine runs had no wire.** `trace-remote.mjs` held snapshots back by replacing the
transport's `onMessage`, which a shared screen's transport has and a joined player's lacks, so online its LINK and
DELAY did nothing. Every online row marked 50 ms or late was really 0 ms and on time: in the trace of 2026-12-21
(`wip/diag-lagcomp`, 48 shots) and in today's `remote-b1friend-oldhost.json` and `remote-oldfriend-b1host.json`. What
those show at 0 ms stands (the one-frame gap online, old and new versions together both ways). What they said of the
wire and of late snapshots online ("the wire doesn't move the judged target") was never measured. The shared-screen
rows are not affected. Both scripts now hold back what the joined page receives, and
stop if they can't.

**Corrected again (2026-12-22, 12:25 UTC): the first delayed runs were labelled wrong.** Held messages went at the
shooter's next drawn frame, on that frame's old clock, so "50 ms" was 4 to 5 ticks on the way down and 5 to 6 on the way
up instead of 3. "The stamps are 3 ticks further back, as they should be", written here at 10:45, was not a proof. Those
files are removed. `cover-frames.mjs` now counts the delay in the match's own ticks and writes on every row what it
measured each way (`down`, `up`). `trace-remote.mjs` still releases by frame: don't use its delays.
