# A server started by hand changes maps: who is in it, and who joins afterwards (SERVER-SHRINK's last open point, 2026-12-23)

Lane B's lead, 21:14 to 21:19 UTC, on `wip/lane-b-next-9` e56aa89af (its server and hub code is main's, d776f57f8). A hub, a server
(`pnpm --filter @tiletrigger/host start`, asked for 20 players, three-minute matches, Crossroads then Ironworks, no vote) and two pages that join from the
game browser. Headless Chromium 158, software rendering, Low, 800 x 450. No hardware numbers here.

**8 of 8 checks right, no page errors:**

| Time | What happened | Players in the match |
|---|---|---|
| 0:09 | the server stands on the hub's list | 20 bots |
| 0:39 | the first page is in, from the game browser | 20: 19 bots, 1 person |
| 3:50 | the server goes on to Ironworks | 20 |
| 4:15 | the first page plays there without doing anything ([left picture](pages.jpg)) | 20: 19 bots, 1 person |
| 4:27 | the second page joins, from the game browser, which shows "Ironworks, 1/20" | 20: 18 bots, 2 people |
| 5:08 | its loading screen goes, the match runs on screen ([right picture](pages.jpg)) | |
| 5:34 | it walks, 23 m from where it stood | |

The match keeps the number it was asked for. Together with the sizes on real servers (docs/verify/2026-12-23-admin-sizes/) nothing of SERVER-SHRINK is open.

**Seen beside it:** in a window this small the list of who downed whom lies over the right-hand team's score (QUEUE, MODE-SCREEN's small ones).

Again: copy `change.mjs` to a folder inside a checkout that has `node_modules`, serve a build, then
`node change.mjs <checkout> <page> <hub port> <control port> <new folder> [asked players]` (about 6 minutes).
