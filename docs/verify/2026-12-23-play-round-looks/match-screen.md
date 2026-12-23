# The play round, joined (b96a99778): the results card with the vote, and Breakthrough with two players

The split-screen session, 12-23. This machine, software drawing, Low. Nothing built or changed.

## 1. Card and vote
[card-and-vote.jpg](card-and-vote.jpg): 5, 1 and 0 new things; rows: 1280 x 720 one player, two on a screen, 844 x 390 one, two; last row the Chat button on a touch screen.

| | 1280 x 720 | 844 x 390 |
|---|---|---|
| Card clear of the vote (one and two players; 5, 1, 0) | 18 px between them, all six | 26 px, all six |
| "Next" line clear of the cards | yes | yes |
| Card on the screen | yes; the rest of its list scrolls | yes; the rest scrolls |
| Chat clear of the board's title (touch) | yes, 197 px left of it | yes, 27 px right of it |

`intermissionvote` 21 of 21 and `unlocks` 16 of 16, each once, first try.
(The cards were laid in by script, five from a match that gave four. At 1280 x 720 on a touch screen "Streak 2" stands behind the Jump pad; not looked into.)

## 2. Breakthrough, two pages, no bots
Iron Coast, hosted, a friend by the join code; the friend attacks alone, the host defends. Respawn 4 s. The pages drew only for pictures, so that they kept up.
Sides, places (three a side) and reinforcements were set by script. Raw: [breakthrough-two-pages.txt](breakthrough-two-pages.txt).

| Case | Reinforcements | What the friend reads | Right? |
|---|---|---|---|
| (a) falls with 2, Spectate, Join game | 2 → 1, charged once | Respawning…, again after Join; stands 4 s after Join | yes |
| (a) falls with 1, Spectate, Join game | 1 → 0, charged once | the same: never "Out of reinforcements" | yes |
| (a) falls with 0 | 0 | no waiting line: "The line held" at once, the defenders win | yes |
| (b) falls with 1, reloads the page, respawn 4 s | 1 → 0, once | nothing wrong is seen: they stood before their page was in | yes |
| (b) the same, respawn 15 s | 1 → 0, once | **"Out of reinforcements" from 5.9 s to 15.0 s, then they stand** | **no** |
| (c) the attack left empty, 5 left | stay 5 | clock stands at 3:58 for 13 s; who comes back pays one, 5 → 4 | yes |
| (c) the attack left empty, 0 left | 0 | the defenders win 9.95 s after | yes |

So (b): the old line stands for **what is left of the respawn once the page is in**, not for a fixed 5 s (I said "up to 5 s"). With the usual 4 s it wasn't seen here.
Whether the loading screen still lay over it wasn't settled (this run didn't draw).

**Who watches reads "Defend"**, also the one who just left the attack: a watcher is on no side and the strip knows only the two. Not touched.

## 3. Left alone while the clock stands
The picture says nothing: the timer just stops. The place I'd put the line: the strip under the score, last in the row, where "Targets: 0 of 2 destroyed" stands.
Steady, no colour of its own, gone when somebody attacks. With nobody defending: "Nobody defends: the clock waits".
[nobody-attacks-place.jpg](nobody-attacks-place.jpg) is a mock: the words were laid into the running page.
