# N01/N02: the ordered command events of both seats (12-23, split-screen session)

The last question left open: not totals, but the events themselves, in order, cut at the same command on both sides, with repeats and discards counted. St. Jasper's (`st_johns`), two players on one screen, both seat orders (AB, and BA with the lanes changed over), 25 s each. The game's code is main's (04b5b43ac). No game code changed.

**Answer: both seats behave alike, and nothing is lost, repeated or put out of order.** What each seat sent is what arrived, in that order; what arrived less what the queue's cap dropped is what was applied, in that order. The two seats' commands also arrive in the order the page sent them, taken together.

| Run | Seat | Sent | Arrived | Refused (repeats) | Dropped by the cap | Applied | Order |
|---|---|---|---|---|---|---|---|
| AB, calm | 1 / 2 | 315 / 315 | 315 / 315 | 0 / 0 | 0 / 0 | 315 / 315 | same |
| BA, calm | 1 / 2 | 510 / 510 | 510 / 510 | 0 / 0 | 0 / 0 | 510 / 510 | same |
| AB, trouble on purpose, 9 bots | 1 / 2 | 390 + 15 again / the same | 390 / 390 | 15 / 15 | 13 / 13 | 377 / 377 | same |
| BA, trouble on purpose, 9 bots | 1 / 2 | 525 + 15 again / the same | 525 / 525 | 15 / 15 | 43 / 43 | 482 / 482 | same |

Trouble on purpose, so that a zero means something: one message of each seat sent twice; the match taking no command of either for 200 ticks (its queue holds 32, the oldest go); both players down with 15 commands waiting. The log finds all of it: the repeats are refused, not applied; the cap takes a run of the oldest from both seats alike; the 15 waiting at a death are still taken in order, none twice.
Acknowledgements: none goes back, and none names a command that was neither applied nor dropped. Seat 2 reads fewer (20 to 36 against 78 to 99): `seats` rides with its snapshot and only the newest is read, as intended (N01/N02, option A).

**How it is cut:** from the first command that both logs hold to the last one that was sent, arrived and settled. Whatever was under way at either end is outside on both sides.
**Limits:** the match on the same page, not over a network; software drawing, so about 15 commands go in one message. Commands dropped at the match's end (`dropInputs`) didn't occur.

Raw logs `*.json.gz`; `node compare.mjs <run.json> ...` makes [compare.txt](compare.txt).
