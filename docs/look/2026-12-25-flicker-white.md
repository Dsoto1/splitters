# FLICKER-WHITE: a cut to a new view is not a white-out (25 December 2026)

Measured only; no limit changes yet. The lines below are decided on the next full run's numbers.

## Two lines proposed (Reduce flashing on; off, they only report)
Both look at each player's own view, not the whole screen, and at what changes within 0.25 s, up or down.

| | Fails when | Meant for |
|---|---|---|
| **A** | half of a view changes by 0.4 or more, its bright end at 0.7 or more | a solid white |
| **B** | 80 % of a view changes by 0.25 or more, wherever it ends | a half-transparent white, felt most in a dark room |

They add to WCAG's rule, which stays as it is. (Brightness is linear, 0 black to 1 white.)

## Why 80 % of a view tells an effect from a cut
A sheet of white covers a view evenly. A cut, even into snow at noon, brings trees, sky, walls and shade with it.

**Cuts, recorded** on Whiteout Station at 30 frames a second, dark room to the brightest view found among 152:

| | A: share of the view | B: change over 80 % |
|---|---|---|
| line | 0.50 | 0.25 |
| respawn into snow, noon, High | **0.27** | 0.00 |
| the same, Low | 0.00 | 0.01 |
| the same, second of two players, High (own view) | 0.00 | 0.00 |
| over to watching the killer, noon, High | 0.13 | 0.00 |
| the killer's view, noon and midnight | 0.00 | 0.00 |
| a round's start, noon High / Low, midnight | 0.07 / 0.02 / 0.01 | 0.00 / 0.02 / 0.01 |
| map screen opened and shut, noon and midnight | 0.00 | 0.00 |

So cuts need no exception. The most a cut could give, **from pure black** into any view of a map: B 0.21 (Qasr Medina, 236 views).
That is close to 0.25, but no room in the game is pure black. Between any two of 114 pictures: A 0.28, B 0.18.

**My first line was wrong.** It failed at 20 % of the screen; the respawn into snow on High reaches 27 %. I had only measured Low then.

**Effects** (27 moments on this machine, four of them in split screen): with the setting on, B at most 0.004 on a whole screen and 0.013 in one view of four; A at most 0.006.
With it off, `inside` gives 0.12 and 0.33.

**White laid over 114 pictures** (the recorded cuts and the maps' menu pictures), how many are caught:

| White | A | B | either |
|---|---|---|---|
| solid | 100 % | 100 % | 100 % |
| 80 % | 32 % | 99 % | 99 % |
| 60 % | 0 % | 96 % | 96 % (all 59 dark ones) |
| 50 % | 0 % | 43 % | 43 % |
| 40 % and less | 0 % | 0 % | 0 % |

## Not caught
- A white of 40 % or less, or one that covers less than half of a view.
- One that takes longer than 0.25 s to come up.

## What is built
`oneChangeByView` (e2e/flicker.mjs) measures each player's view; the `FLICKER-WHITE` line in the log carries it as `view` in split
screen. The boxes come from the players' own displays on the page, and the flow checks that each one lies in the frame.

## Not checked
- Halcyon Station's cuts (it has no day cycle, which the recording needs); Pump Tower's and Serene City's (stopped to save time).
- The flows not run here with the measure: the full run gives those.
