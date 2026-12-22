# Hosted joins: a link that says "open" twice (real game pages, 22 Dec 2026)

Evidence only; this branch is never merged. Core-feel for lane B, for lane A's cure (`peerLink.ts`, `linkLog.ts`).

**Answer.** With "open" said twice on the host's page, today's client throws out every friend (0 of 20 stayed); lane A's keeps every one (20 of 20). A really new link still replaces the old one on lane A's client, also with "open" doubled: same seat, same body, score kept, never two bodies at once (8 of 8).

## Clients
- "today's": built from c80ec8ac4, whose hosting files (peerLink, linkLog, matchHost, netProbe) are main's of 22 Dec.
- "lane A's": 6311a378f. Its peerLink, linkLog, matchHost and rejoinPolicy are the same files as in fc408ba35 and 76defa2bd (compared by git blob).

## How
`tools/net/double-open.mjs`: a hosted match on one page, friends on others, each its own browser context, by the join link; client and hub on 127.0.0.1, small arena map. The wrapper calls a data channel's `onopen` handler again 3 ms later (peerjs 1.5.4 sets `dataChannel.onopen`). Before a new link the friend's body is marked on the host and given 7 kills and 3 deaths; the host's match is then asked which seat, body and score the friend has, and every 0.7 s how many bodies carry the name. The table is `tools/net/double-open-table.mjs` over `records.jsonl` beside this page.

| Client | "Open" twice | Joins | In play after 20 s | Hellos a friend sent | Times in the host's match | What the friend was told |
|---|---|---|---|---|---|---|
| today's | host's page | 10 | 0 | 1 | 0 | Disconnected: lost the connection to the host |
| today's | no | 10 | 10 | 1 | 1 | nothing |
| lane A's | host's page | 10 | 10 | 1 | 1 | nothing |
| lane A's | both pages | 10 | 10 | 1 | 1 | nothing |
| lane A's | friend's page | 10 | 10 | 1 | 1 | nothing |
| lane A's | no | 10 | 10 | 1 | 1 | nothing |
| today's | friend's page | 10 | 10 | 2 | 1 | nothing |
| today's | both pages | 10 | 0 | 2 | 0 | Disconnected: lost the connection to the host |

| Client | "Open" twice | What happened | Runs | Back in play | New links | Same seat | Same body | Score kept | Most bodies at once | What the friend read |
|---|---|---|---|---|---|---|---|---|---|---|
| lane A's | no | page reloaded | 3 | 3 | 1 | 3 | 3 | 3 | 1 | not seen |
| today's | no | page reloaded | 3 | 3 | 1 | 3 | 3 | 3 | 1 | not seen |
| lane A's | no | second tab | 3 | 3 | 1 | 3 | 3 | 3 | 1 | old tab: You joined this game from another tab or window, so this one left it. |
| today's | no | second tab | 3 | 3 | 1 | 3 | 3 | 3 | 1 | old tab: You joined this game from another tab or window, so this one left it. |
| lane A's | no | browser offline 6 s | 2 | 2 | 0 | 2 | 2 | 2 | 1 | not seen |
| today's | no | browser offline 6 s | 2 | 2 | 0 | 2 | 2 | 2 | 1 | not seen |
| lane A's | no | network cut 6 s | 2 | 2 | 0 | 2 | 2 | 2 | 1 | not seen |
| today's | no | network cut 6 s | 2 | 2 | 0 | 2 | 2 | 2 | 1 | not seen |
| lane A's | no | network cut 30 s | 2 | 2 | 1 | 2 | 2 | 2 | 1 | not seen |
| today's | no | network cut 30 s | 4 | 4 | 1 | 4 | 4 | 4 | 1 | Reconnecting to host… | The connection to the host dropped. Trying to get back in. |
| lane A's | both pages | page reloaded | 3 | 3 | 1 | 3 | 3 | 3 | 1 | not seen |
| lane A's | both pages | second tab | 3 | 3 | 1 | 3 | 3 | 3 | 1 | old tab: You joined this game from another tab or window, so this one left it. |
| lane A's | both pages | network cut 30 s | 2 | 2 | 1 | 2 | 2 | 2 | 1 | Reconnecting to host… | The connection to the host dropped. Trying to get back in. |

(`Score kept`: kills and deaths no lower than before; the match plays on, so they may grow. "New links" 0: the old link itself came back. "not seen": nothing recorded; the reconnect screen was only recorded from the later runs on, so those rows do not say that nothing was shown.)

## Reading it
- **Host's page or both pages, today's client:** the host's record is "friend N: replaces this browser's earlier link" and "closed, 0.0 s after it opened": the link replaces itself.
- **Friend's page only, today's client:** nobody is thrown out, but the friend sends two hellos (and starts two ping timers, by the code). Lane A's sends one.
- **Second tab:** the new tab is the one in the match; the old one leaves and says why.
- **Page reloaded:** the page closes its own old link as it goes, so the old link is no longer open when the new one comes. The second tab is the case with the old link truly open.
- **Browser offline:** proves nothing. The browser's offline switch does not touch a running game link.
- **Network cut** drops all UDP on the machine's own loopback. After 6 s the same link recovers; after 30 s it is dead and a new one is made.

## The time to give the host up
After the 30 s cut the friend's page gave the host up some 55 s after the path went, on both clients, though the code says 20 s once the connection is down (`hostSilence.ts`). Explained: the page restarts that clock when it has itself stalled for over 3 s, and these software-drawn pages stall all the time. In the four runs that recorded stalls it gave up 20 to 21 s after the last one. A machine that draws normally does not stall like that; not measured on one.

## Not covered
One machine, software drawing, one browser (Chromium), no relay, no real network between the two; 2 to 4 runs in each new-link row. The doubled "open" is forced here; how often a browser does it by itself is not measured.
