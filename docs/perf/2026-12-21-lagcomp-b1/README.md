# LAGCOMP-ROUND, prototype B1: judged where the shooter last saw them (report, 2026-12-22)

**Does it help more than it takes?** In plain words: a player shooting has shots at what their screen shows counted
more often, without aiming ahead; a player running for cover is hit after reaching it more often, and at 30 frames a
second up to a thirtieth of a second later than today (at 60, up to a sixtieth, and only with late snapshots).

**It is for every player, online ones too, not only a shared screen.** Hits on a target already fully behind cover, a
run to cover, longest in brackets:

| Online, delay down + up | 30 fps, today → B1 | 60 fps, today → B1 |
|---|---|---|
| 50 ms + 0 | 151 → 207 (183 → 183 ms) | 152 → 185 (200 → 200 ms) |
| 50 + 50 ms | 234 → 302 (233 → 267 ms) | 245 → 287 (250 → 250 ms) |
| 100 + 50 ms | 292 → 374 (267 → 300 ms) | 340 → 390 (300 → 300 ms) |

Of 100 shots at the body on their screen, target still in sight on the host, an online player gets 90 to 91 counted in
every row, from 82 to 84 today at 30 fps and 87 to 88 at 60.

**1. What it gives.** Of 100 shots placed on the target's body where the shooter's screen showed it (its edges too),
before the target was behind cover on their own screen, the host counts:

| Split screen, both seats | Today | B1 | B1, at most 9 ticks back |
|---|---|---|---|
| 30 fps, on time | 81.0 (5,454 of 6,736) | 90.2 (6,076) | 90.2 (6,076) |
| 60 fps, on time | 87.5 (5,906 of 6,749) | 91.2 (6,157) | 91.2 (6,157) |
| 30 fps, late snapshots | 82.9 (5,604 of 6,762) | 90.2 (6,100) | 85.2 (5,760) |
| 60 fps, late snapshots | 87.0 (5,932 of 6,815) | 90.9 (6,196) | 90.2 (6,149) |

What is won is arms, legs and torso at the body's edge; heads hardly change (shared screen, on time and late together: 1,754 → 1,778 at 30
fps, 1,784 → 1,786 at 60). And it takes a handicap away more than it gives an edge: today a player at 30 fps gets 81 of
100 such shots and one at 60 fps 87.5; with B1, 90 and 91.

**2. What it takes.** Of 100 shots at a target already fully behind cover on their own screen, but still in sight on the
shooter's, the host counts (and so many hits a run to cover):

| Split screen | Today | B1 | B1, at most 9 ticks back | Online at 50 ms, today |
|---|---|---|---|---|
| 30 fps, on time | 57.5 (100) | 82.8 (144) | 82.8 (144) | 64.0 (151) |
| 60 fps, on time | 70.3 (88) | 84.8 (106) | 84.8 (106) | 72.2 (152) |
| 30 fps, late | 63.6 (146) | 89.3 (205) | 63.6 (146) | 68.4 (162) |
| 60 fps, late | 68.2 (121) | 82.5 (146) | 82.3 (146) | 77.2 (160) |

Counted a run, a split seat with B1 is level with online play or under it, except at 30 fps with late snapshots (205 to
162), and against a 50 ms trip that is all on the way up (30 fps: 144 to 120). **Counted per 100 shots it is above online
play in every row**, by 5 to 21: the online player gets more hits because the target stays on their screen longer, not
because more of their shots count. Both are true; the first is what the target feels, the second what the shooter does.

**The two seats** gain the same on a target in sight (first 81.4 → 89.9 of 100, second 80.6 → 90.5, 30 fps). Behind
cover the second seat gets more a run, today already: 124 against 76, with B1 180 against 108 (60 fps: 98 against 78, then
118 against 95). B1 doesn't make that, and part of it is the count's own: the match moves the first player before the
second in each tick, and the script asks where the target is in between, so for the first seat "behind cover" starts a
tick late. At 60 fps that is all of it. At 30 more is left; its cause is open and being looked at apart from B1.

**3. What a cap would do** (reckoned from the same rounds; nothing built). An online player at 50 ms is judged 8.0 ticks
back on average at 30 fps and 8.7 to 8.8 at 60. Capped at **9** for split seats, on time every hit of (1) stays and none
of (2) goes: B1 never reaches past 9 there. With late snapshots at 30 fps every added hit of (2) goes (205 back to 146,
under online's 162), and 156 of the 496 hits won back in (1) stay; at 60 fps 217 of 264 stay, and 2 of the 102 added in (2)
go. Capped at **8**, late shots are counted less often than today at both frame rates (81.0 and 85.3 of 100), and at 30
fps on time 102 of 622 won back are lost. So a cap doesn't keep nearly all of (1) in the one case that needs it, and 9
was picked after seeing the numbers. It may also seldom matter: a shared screen that runs its own match has no network
to be late over (reasoned, not measured), and one that joined another host has that trip in its rewind too, where 9
would cut into its on-time shots.

**Recommendation: B1 as it is, tried by people on real machines before it reaches main.** The alternatives:
- *Leave it:* nobody loses anything new; aiming ahead by a frame stays needed (17 cm at 30 fps, 9 at 60).
- *B1 with the cap of 9 on split seats:* the late case falls back to today's cost, and to a third of its gain.
- *B1 only while the target is in sight on the host:* no added hits after cover at all, and the gains in the open stay;
  costs a change in the host's logic and a sight check for such rounds, neither built nor measured.

All of it is software rendering, stepped frames and a local wire: no real network, no graphics card, nobody playing, and
nothing here says how matches would end.

Prototype `proto/lagcomp-b1` (B1 is 713572f59; never merges) on main 3dcd041de7. Client only: the input's stamp is the
last frame drawn, not the frame that reads the input. Protocol, host logic and the 18-tick rewind limit are unchanged.

## 1. A split seat with B1 beside a player online on main today

The same bullet judged at both stamps by the match's own code. A target runs 5.2 m/s behind cover; at every input of the
shooter, 36 aims across the body their screen last showed (only those their camera could see). Hits at a target fully
behind cover on the host, per run behind cover; in brackets the median, 95 % and longest time since full cover, ms.

| | 30 fps | 60 fps |
|---|---|---|
| Split seats, main | 100 (50, 150, 150) | 88 (67, 133, 167) |
| **Split seats, B1** | **144 (83, 150, 183)** | **106 (67, 133, 167)** |
| Online, main, no wire | 93 (50, 117, 150) | 83 (50, 117, 150) |
| Online, main, 50 ms (all down) | 151 (50, 150, 183) | 152 (67, 150, 200) |
| Online, main, 50 ms (all up) | 120 (67, 133, 167) | 156 (67, 167, 200) |
| Online, main, 100 ms (50 + 50) | 234 (100, 200, 233) | 245 (83, 200, 250) |
| Online, main, 150 ms (100 + 50) | 292 (100, 233, 267) | 340 (100, 233, 300) |
| *one snapshot in 15 is 120 ms late:* | | |
| Split seats, main | 146 (83, 150, 183) | 121 (67, 150, 183) |
| **Split seats, B1** | **205 (83, 183, 217)** | **146 (67, 167, 200)** |
| Online, main, 50 ms (all down) | 162 (50, 150, 183) | 160 (67, 150, 200) |

- On time, a split seat with B1 is under online play on main at 50 ms by 5 % at 30 fps (level, for two to four passes)
  and 30 % at 60, and far under it at 100 and 150 ms. Against 50 ms all on the way up at 30 fps it is above: 144 to 120.
- Late, at 30 fps it is **above** by 27 %, and its longest hit is 33 ms later. At 60 fps it is under.
- Against a player with no wire at all it is above in every row (+55 % at 30 fps, +28 % at 60).
- A shared screen that hosts its own match has no network to be late over. Late snapshots should matter to split seats
  that joined somebody else's game. That is reasoning; how often it happens was not measured.
- B1 raises the online player too: at 50 ms down, 151 to 207 and 152 to 185. It is not a couch-only change.

**The wire, proved.** Each online pass first checks its delay, on the match's own ticks, or stops:
`{"check":"wire","who":"100/50","fps":60,"age":6,"asked":6,"up":4,"askedUp":4}` (an input takes 1 tick with no wire).
Then every row carries it. 50 ms is 3 ticks. Mean ticks at 60 fps, change against no wire:

| Asked (down/up) | Snapshot age | Input on its way | Rewind, main | Rewind, B1 |
|---|---|---|---|---|
| 0/0 ms | 0.50 | 1.01 | 5.61 | 6.68 |
| 50/0 | +3.02 | 0.00 | +3.05 | +3.04 |
| 0/50 | 0.00 | +3.01 | +3.15 | +3.25 |
| 50/50 | +2.99 | +3.01 | +6.18 | +6.28 |
| 100/50 | +6.00 | +3.01 | +9.17 | +9.26 |
| 100/100 | +5.99 | +6.02 | +11.96 | +12.11 |

Inputs lost on the way: none in any set. Taken two to a tick: 3 to 5 % at 60 fps; half at 30, which is its normal
rhythm (two inputs a frame).

## 2. Both prices together, split seats

| | 30 fps, main → B1 | 60 fps, main → B1 |
|---|---|---|
| Target in the open: hits over aims | 81.4 → 90.0 % | 87.7 → 90.8 % |
| Partly in sight | 78.8 → 91.4 % | 86.4 → 93.5 % |
| Fully behind cover | 57.5 → 82.8 % | 70.3 → 84.8 % |
| Longest after full cover | 150 → 183 ms | 167 → 167 ms |
| *late snapshots:* open | 83.4 → 90.3 % | 87.1 → 90.7 % |
| partly | 80.5 → 89.7 % | 86.9 → 91.8 % |
| behind | 63.6 → 89.3 % | 68.2 → 82.5 % |
| longest | 183 → 217 ms | 183 → 200 ms |

Aims, all split passes together: 22,608 in the open, 4,454 partly in sight, 2,825 fully behind cover. Of those in the
open, 2,512 were at the very centre of the drawn target: 99.7 % hit on main, all of them with B1. The aims in the open
that miss are at the body's edges. 60 fps gains less because the frame it gives back is half as long.

## 3. The caps, by reckoning

Besides the cap on the rewind above: **capping B1 at main's own longest time after cover removes at most 3 %** (144 to
141, 205 to 199; nothing at 60 fps), since almost all the added hits land inside the time main already allows. Using B1
only while the target is in sight on the host leaves hits after cover exactly as on main.

## 4. Who pays: the target's own screen

A target's own view runs ahead of the match: by 30 to 33 ms at 30 fps and 0 to 8 at 60 (their camera against the match,
measured on a shared screen). So on their own screen they are safe that much earlier.

| Hits B1 adds | Already behind cover on own screen | For how long: median, worst | Worst on main |
|---|---|---|---|
| Split, 30 fps | 20 % (176 of 872) | 97 ms, 197 ms | 163 ms |
| Split, 60 fps | 18 % (73 of 397) | 58 ms, 158 ms | 158 ms |
| Split, 30 fps, late | 27 % (236 of 872) | 100 ms, 230 ms | 197 ms |
| Split, 60 fps, late | 24 % (102 of 424) | 83 ms, 175 ms | 175 ms |
| Online 50 ms down, 30 / 60 fps | 26 / 32 % | 75 / 91 ms, 167 / 180 ms | 167 / 180 ms |
| Online 50 + 50 ms, 30 / 60 fps | 34 / 39 % | 158 / 125 ms, 247 / 230 ms | 217 / 230 ms |
| Online 100 + 50 ms, 30 / 60 fps | 38 / 45 % | 158 / 141 ms, 280 / 280 ms | 250 / 280 ms |

The shares belong to this drill (a run to cover and 0.4 s after it), not to a match; the times don't depend on that.
Online the target here is the host. A target who is a joined player adds their own delay, which is not in these numbers.

**The host shooting at a joined player** (60 fps, no wire and 50 + 50 ms on the target's link): 78 hits after cover a run
on main, 96 and 98 with B1, the longest 167 ms in all four; much like a split seat's 88 to 106. The rewind is the same
with the wire and without (7 to 8 ticks), since the shooter has no trip. The wire was on: the target's moves reached the
match 3 ticks later (hidden after 50 ticks, not 47). For that target every hit lands later on their own screen by their
own trip up, 50 ms here, under both stamps; that last step is reckoned, not measured.

## 5. Where the 18-tick limit cuts

| Round trip | B1's rewind asked (median, 30 / 60 fps) | Open, main → B1, 30 fps | 60 fps | Behind cover |
|---|---|---|---|---|
| 150 ms | 16 / 16 | 83.9 → 89.7 % | 88.2 → 90.1 % | 70.5 → 90.3 %, 79.6 → 91.6 % |
| 200 ms | 20 / 19 | 84.3 → 87.6 % | 88.2 → 89.3 % | the same on both |
| 250 ms | 22 / 22 | 79.3 → 79.3 % | 82.3 → 82.3 % | the same on both |

B1 is whole at 150 ms, mostly gone at 200 (nothing added behind cover) and gone at 250. Main reaches the same limit at
200 ms (median 18). Past it, neither judges what the shooter saw, and B1 is no worse than main.

## 6. Paired shots: is it the drawn body now?

Real rounds, each judged at both stamps; "off" is how far the aimed spot was from the body judged, along its run.

| Both seats, on time (shots) | Heads, main → B1 | Off by, main → B1 |
|---|---|---|
| Aimed at the drawn head, 30 fps (12) | 8 → 12 | 23 → 6 cm |
| Aimed at the drawn head, 60 fps (12) | 12 → 12 | 10 → 1 cm |
| Aimed a frame ahead, 30 fps (12) | 12 → 10 | 6 → 12 cm |
| Aimed a frame ahead, 60 fps (12) | 12 → 12 | 2 → 7 cm |

Half of each line the target runs, half it runs and jumps. The build's own stamp gave the same zone as the match's real
round in all 48. What is left with B1 at 30 fps is the first player's view, drawn a little past the newest snapshot (up
to 12 cm); B1 doesn't touch that. Late snapshots were not paired this way: section 1's rows are paired, and hold them.

The aim led by a frame, which makes up for the lag on main, now overshoots by that frame. A player used to leading
slightly has to stop.

## 7. The flows without their aim compensation (seats both ways)

SP01's flows as they are on main, retries off. "Lead" is the one-frame lead they aim with today to make up for the lag.
Four rounds at the chest and four at the head in each.

| | Seat 2 shoots seat 1 (`splitpose`) | Seat 1 shoots seat 2 (`splitposereverse`) |
|---|---|---|
| **B1, no lead** | **passes: 4 torso, 4 head** | **passes: 4 torso, 4 head** |
| Main's stamp, no lead (the uncompensated control) | fails: 4 torso, 2 head and 2 torso | fails: 4 torso, 4 misses |
| B1, lead left in | passes | passes |

So with B1 the lead can go from these flows. They catch a frame of lag; they don't catch a frame too far ahead (the third
row should overshoot, and section 6 measures that it does). If B1 lands, they need a check that does.

## 8. The other cases

- **First frames.** The first two frames send 0 (no stamp) under both, as today.
- **Stalls** (100, 250, 500, 1000 ms, split): the round is off by 0, 0.24, 1.43 and 3.83 m with B1 against 0.46, 1.19,
  2.37 and 4.80 on main. Main rewinds 6 ticks; B1 asks for 12 and then meets the limit of 18.
- **Reconnect.** The new session's stamps are its own; none is carried over from the old one.
- **A slot reused at once.** An aim at the new body is never judged at the old one. An aim at the old body can hit the new
  player for 3 frames (main 2). A bot's slot taken again 20 m away; with players, two seats and a 40-player join it is
  N09-R2, not done here.
- **Mixed versions, with no wire** (B1 713572f59, main 3dcd041de7). B1's client on an old host: 24 of 24 heads, judged
  within 0.5 cm. An old client on B1's host: as today, one frame behind (17.5 cm at 30 fps, 8.5 at 60), 21 of 24 heads.
- **Rewind used,** split, median and most: 7 → 9 (most 9) at 30 fps, 7 → 8 (8) at 60; late, most 13 and 11.
- **Cost a frame:** one number kept and one more rounding of the view's clock, no allocation. In Node alone about 70 ns.

## 9. Measured, and still missing

| Case | Split seats | Joined player shoots, target on the host | Host shoots, target joined |
|---|---|---|---|
| 50 ms moves the judged moment by 3 ticks | no wire exists | yes, down and up | measured: it doesn't move it, and shouldn't (section 4) |
| Late snapshots | yes, both seats | yes, at 50 ms | nothing to be late: the host has the match |
| Jumps | yes, both seats, on time | **missing** | **missing** |
| Stalls | yes | **missing** | **missing** |
| Reconnect | no such thing | yes, with no wire | not needed: the stamp is the shooter's |
| First shots after a slot is reused | yes, a bot's slot, 20 m away | **missing** (N09-R2) | **missing** (N09-R2) |
| Mixed versions | same page, can't mix | yes, with no wire; with one: **missing** | **missing** |

Can't be measured in software at all: how it feels, a real network's jitter and loss, and frame times on real graphics.
Two joined players shooting each other through a host was not run.

## What was withdrawn on the way

- The separate averages of main and B1 ("17 to 24 of 24 heads", "17.0 to 4.1 cm", the second player's 22 to 24, the led
  aim's 6.3 to 11.3 cm; `trace-main-*.jsonl`, `trace-b1-*.jsonl`): two runs whose frames fell at different points between
  ticks. Part of each difference was that. The pairs above take their place.
- Every online row marked 50, 100 or 150 ms, or late, from before 12:45 UTC on 2026-12-22. In the trace of 2026-12-21
  (`wip/diag-lagcomp`) and the first mixed-version runs the delay never reached the joined page, so those rows are 0 ms
  and on time; what they show at 0 ms stands. In this report's first online runs it came at the wrong time (4 to 6 ticks
  for 3), and one later set got no snapshots at all. None of it is counted here.

Scripts, on the prototype branch in docs/perf/2026-12-21-lagcomp-b1/: `cover-frames.mjs` (sections 1 to 5),
`cover-give-take.py`, `cover-verdict.py` and `cover-payer.py` (the tables), `trace-pair.mjs` (6), `edges.mjs`, `reconnect.mjs`,
`trace-remote.mjs` (8; only at no wire). Data beside this file. A pass is one run behind cover; 4 a cell for split seats,
2 online, 1 at 200 and 250 ms.
