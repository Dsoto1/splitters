# CQ01-FIRST-SHOT: the first shot that shows 6-7 frames late (2026-12-22, lane B weapons; investigation only)

**For anyone writing a frozen-clock probe: wait for an empty input queue (`match.slots[s].queue.length` down to 1 or 0) before the first shot.**

**It is our probe, not the game players run.** Main f96af5d8a, without R1 or R2. Probes and recordings: branch
`proto/cq01-recoil-combined`, `docs/core-feel/2026-12-22-cq01-first-shot/` (`first.mjs`, `backlog.mjs`).

## What is late

The match reaches the shot late; the event, the clip and the body are then on time. A player's inputs wait in a queue in
the match, which takes at most 2 a tick (`MAX_INPUTS_PER_TICK`). At the first shot that queue was still emptying: 32
waiting (its limit) when the clock was frozen, one fewer each frame, 13 left as the trigger was pulled at frame 20.

| Fresh page, clock frozen, first shot | Spent on the page | In the match | Others see the clip | Later shots |
|---|---|---|---|---|
| Balam, seat 2, third person (2 runs) | f20 | f26 | f27 | 1 frame |
| Balam, seat 2, first person | f20 | f26 | f27 | 1 |
| Balam, seat 2, a shot fired and 3 s waited in real time first | f20 | f26 | f26 | 1-2 |
| Balam, seat 1 | f20 | f26 | (main plays none: R1's bug) | 1 in the match |
| Brannock, seat 2 / seat 1 | f20 | f26 | f27 / none | 1 |
| **Balam, seat 2, 120 frames waited after the freeze** | f120 | **f121** | **f121** | 1 |

So: not the seat, the character, the camera or a first-use load (a warm-up shot doesn't help; waiting for the queue does).

## Why the queue was full, and when play could do it

The probe runs the match on the page's own thread (`sim=main`, to read it frame by frame). There one wake runs at most 4
ticks (`MAX_CATCH_UP_TICKS`) and drops the rest, so at most 8 inputs are taken a frame, while the page makes up to 15.
Drawing in software here at about 1 frame/s, the queue stood at 32 the whole time (median 32 in both real-time runs).

Players get the match in its own worker, which keeps 60 ticks/s whatever the page draws. Sampled every 8 ms for 30 s:

| Match in its worker (the default) | Frames/s here | Ticks/s | Inputs waiting: median / 95% / most |
|---|---|---|---|
| Solo, small and Low | 7.4 | 60 | 0 / 8 / 15 |
| Solo, the page frozen 300 ms every 3 s | 8.0 | 60 | 0 / 7 / 15 |
| Two seats, 1280x720 | 1.2 | 60 | 0 / 11 / 15 |
| Two seats, the page frozen 300 ms every 3 s | 5.8 | 60 | 0 / 9 / 15 |

It never stands: a long frame hands over its inputs at once (15 at most) and the match clears them before the next.

**A running clock, first shots measured** (`running.mjs`; main, match in its worker, seat 2, small and Low, about 6
frames/s; three fresh pages). From the round leaving on the player's page to the clip on their character: first shots
184, 166 and 187 ms; the later ones 101-190 ms. That is the next drawn frame each time. (8 rounds only: at 6 frames/s the
probe's short taps were often missed, and this machine can't show 60 frames/s.)

What is left in real play, by the code rather than measured on a fast machine:
- Just after a hitch of 250 ms or more, a shot can reach the match (and other players) up to about a quarter second late.
  That is the hitch being caught up. The shooter's own gun shows it at once, and with R1 so does seat 1's body.
- A browser without module workers runs the match on the page. Its queue would stand full only below about 7.5 frames/s.

## Recommendation

1. **No change to the game.** Raising either limit would trade this for bigger steps in one tick, for a case below 8 frames/s.
2. **Probes with a frozen clock and `sim=main`: step until the seat's queue is empty before the first shot** (120 frames
   did it). Earlier CQ01 results stand: they were read from the clip's own frame, and only first rounds were late.
