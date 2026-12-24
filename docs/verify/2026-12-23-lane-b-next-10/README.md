# HUD-FOUR, MSG-NO-ADDRESS and PARTY-ONE-SIDE joined, played in pages (lane B's lead, 23 December 2026)

`wip/lane-b-next-10` e2ab316b7: main d776f57f8, `wip/fix-msg-address` 8a1e96806 (which holds HUD-FOUR c1de8129c) and `wip/fix-party-one-side`
4e5bcf852. A build of its own, real pages over a local hub, software drawing, 22:18 to 22:27 UTC. HUD-FOUR gets its own check; this branch is only
for playing the three together, and becomes the next play round once HUD-FOUR is on main.

| Case | What was played | Result |
|---|---|---|
| `party.words` | Two players at the host's screen, a friend in a page of their own, classes on | "Sentry up" shows in the view of whoever built it and nowhere else: for the host, the second player and the friend. "Bulwark is full on your team" the same for the two at the host's screen; for the friend it couldn't come up (nobody else on their side) |
| `party.four` | Four at one screen, 1280 x 720 | Both lines in the player's own quarter alone, all four in turn. A line for everybody stands once, at the seam |
| `party.twice` | A screen of two, Ann and Bo by the invite link; two changes of map by vote; then Ann loads her page again | Two against two and the screen together at the start, after each change and after Ann's return, on the side she had before |
| `party.breakthrough` | Breakthrough without bots, two friends one after the other | The host waits; the first friend comes against the host and the round begins; the second makes it two against one |

29 checks, 28 right at the run; the 29th was the script's own mistake (it wanted the friend told that a class was full with nobody beside them) and is
corrected in the script; played again so on the same build at 00:05 UTC on 24 December: 7 of 7 looks of `party.words` right. No page error. How: `scripts/cases.patch` on `docs/verify/2026-12-23-handover/scripts/handoff-modes.mjs`.

**Seen on the way, for HUD-FOUR before its check** ([class-screen.jpg](class-screen.jpg)): with four players the number and role badge covers the class
screen's title in views 1 to 3; in view 4 it covers the first card and the strip covers the title; the ninth class runs out of every quarter at the
bottom (older than HUD-FOUR). Asked of the split-screen session at 22:33 UTC.

**Today's build beside it** (LANE-B-NEXT-9's, without the repair; 23:25 to 23:26 UTC, `party.words`): "Sentry up" and "Bulwark is full on your team" stand in
all three views, whoever built or asked: six of six. With the repair they stand in the one view concerned.
