# The results card on a page that is behind its match (CARD-BEFORE-VOTE, 2026-12-23)

Lane B's lead. Headless Chromium 158, software rendering, Team Deathmatch on `arena`, the map vote on. No hardware numbers here.

**What GitHub saw.** `intermissionvote` failed there with "no board, the results card in its place" (run 51349696894, its first attempt, and two runs before it):
the final scoreboard, with who won, never showed; the results card stood there for the whole vote.

**Why.** When a match ends, its page asks for the vote and gets the answer as a message of the match. The page works those messages off in
order, so on a page that is behind, the answer waits behind older ones that still say "5 seconds left", and the card takes its turn from
the match's own clock. What counts is how far behind the page is, more than 2 s and less than 6; how slow it is doesn't matter (its
processor slowed 10 and 20 times: not shown).

**The rule now** (`packages/client/src/game/cardTurn.ts`, `packages/client/test/cardTurn.test.ts`, `wip/fix-card-before-vote` 4387eeb69): a page
that has asked for a vote counts it as open from then on (if none ever comes, the card is up 10 s later); a card that is up already goes back
when the vote opens.
The vote's countdown isn't held for anybody.

| the page | | the final scoreboard | the card | the card while the vote had more than 5 s to go |
|---|---|---|---|---|
| quick | without | as it should be | as it should be | 5 of 219 pictures |
| quick | with | 11.3 s | 4.6 s | 5 of 279 pictures |
| 1.5 s behind | without | 13.2 s | 4.6 s | as on a quick page (count not kept) |
| 1.5 s behind | with | 13.1 s | 4.6 s | 5 of 53 pictures |
| **2.5 s behind** | **without** | **2.3 s** | **14.7 s** | **37 of 48 pictures** |
| **2.5 s behind** | **with** | **14.2 s** | **2.9 s** | **3 of 49 pictures** |

(A few pictures at the turn itself: the clock is shown in whole seconds.) No page errors in any run.

**The browser test** (`intermissionvote`) has a vote that opens late in it now, its layout checks are the same ones as before. On the build
without the rule it fails with GitHub's own words, with one player at 1280 x 720 and at 844 x 390 (15:47 to 15:50 UTC, 156 s); with it all
22 checks pass at the first try (16:04 to 16:07 UTC, 120 s; LANE-B-NEXT-8's build 7525a794f).

Again: `SITE=<address of a served build> OUT=<folder> CASE=behind BEHIND=2500 node scripts/card-vote.mjs` (copy it into a checkout with
`playwright`; `CASE=quick`, `CASE=throttle RATE=20`).
