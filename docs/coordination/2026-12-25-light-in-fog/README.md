# The flashlight in fog, in one to four views (18:45 UTC 12-25, split-screen session)

Build: `wip/rail-light-join` a7541d786, a neutral test house in fog; own light and others', switched on and off, High and Low.
`sheet.jpg`, left to right:

1. One view, High: your light and another player's on.
2. Third person: your own beam is drawn as strong as anybody's, round the crosshair (performance session).
3. Two views, High: all switched off; nothing stays lit in either.
4. Two views: only Player 1's on. Player 2 sees that beam and what it lights, none of their own.
5. Two views, all on, Player 1 in third person: their beam grows 3.6 times as strong for Player 2 (against 4; performance session).
6. Low: only one player carries a light.
7. Three views, High, all on.
8. Four views, High, all on.
9. Four views, Low, on and off again.
10. One view, just after switching off: the haze is brighter first (performance session).
11. Four views in a 640 x 360 window, before: the news of the switch over health and rounds.
12. The same with `wip/rail-light-small-views` 56c9e2361.

## Your own beam, mended (19:25 UTC 12-25, performance session)

`wip/rail-light-fog` 5c7a2765b, `own-beam.jpg` (the same house, High; "before" is the old rule put back in the same build).
How strong the haze is drawn: switched off in first person, on then 2, 6 and 10 frames later, 0.042, 0.146, 0.099, 0.040
before and 0.042, 0.040, 0.027, 0.011 now; third person 0.154 before and 0.042 now. In third person the view says of nobody
that they are its own, so the light asks the session whose it is (one line in `session.ts`). `flashing10` and
`flashingSplit5` pass, with Reduce flashing on and off.

**Lead, 19:23 UTC 12-25:** `wip/rail-light-fog` 5c7a2765b read whole and own-beam.jpg looked at: right. The haze only falls after switching off, and one's own beam is the thin one in third person too. Two commits for the split-screen session's joined light round; left is a look at two players in third person on one screen.
