# One mission, from the Atlas to the save and back (STORY-RIDE)

Lane B's performance session, 24 Dec 2026, 01:55 to 06:04 UTC. Main 9f8429ea4 as built, nothing changed in it. Lockdown's first
mission, Runway Nine (Team Deathmatch, 10 against 10, first to 150, 15 minutes at most).

**How it was played.** Every match on the page to its own end; no score, clock or save was set. A script held the mouse and the keys
(it stands or runs, turns to an enemy in sight and shoots). It leaves through the page's own buttons. **Device:** headless
Chromium drawing in software in a container, Low, 960 x 540 unless said, a few frames a second in play: nothing here says
anything about frame rate or about how hard the mission is for a person. The page ran with `?test=1&maplocks=1&vote=1&unlocks=1`:
the locks, the vote and the unlocks on, as players have them. The account is a made-up one on a hub on the same machine.

## A guest

| Step | Seen | Evidence | Missing |
|---|---|---|---|
| The Atlas, fresh | Lockdown Available 0 / 3, Runway Nine Next with Launch, the other two locked | text of the page | |
| Match 1, standing still | lost 131:150 after 12.7 min, by score | match state, card | |
| After the loss | career +1 match; no Story progress; Runway Nine still Next | the browser's saves | the card doesn't say "lost" (STORY-RETURN) |
| Match 2 | **won 150:134** after 12.3 min, by score | match state, card | |
| The reward | the card shows Pvt. Hank Dowling as unlocked; saved: the map won, the character | card, saves | |
| The Atlas after it | Runway Nine Won with Replay, Midnight Keel Next with Launch, In Progress 1 / 3 | text of the page | |
| The page closed and opened again | the same, after every one of the 8 matches | saves, Atlas | |
| Matches 3 to 8 | all lost, 130 to 143 against 150; the career counts each; the win, the character and Midnight Keel stay | saves, Atlas | |
| Match 9, **won a second time**, 150:142 after 8.5 min | the career counts it (9 matches, 2 wins); Story stays as it was: the one mission, the one character. The card's three unlocks are level 2's own (Roulette, Iron Knight, Shotgun); Pvt. Hank Dowling isn't given again | card, saves, Atlas | |
| A vote on ordinary maps after a match | never shown | the vote's panel | |
| Leaving the card | the main menu, Story in focus, not the sector's page | the focused button | STORY-RETURN |
| The earned character (1280 x 720) | picked with a click on the Characters page; in the menu, in the match (portrait, sleeves) and still chosen after closing and reopening | pictures, saves | |
| One whole match with him | lost 146:150 after 9.3 min; the career counts it | match state, saves | |

The bots of the first three matches were Easy, from the fourth on Normal: the new player's rule, as meant.

## Signed in, the network cut during play

| Step | Seen | Evidence | Missing |
|---|---|---|---|
| Lost without a network, 133:150, 11 min | the match waits in the browser | saves | |
| Online again, no reload | on the hub within 2 s, nothing waiting | the hub's own answer | |
| After two reloads | still counted once | the hub's own answer | |
| **Won without a network, 150:145**, 11.6 min | the card shows the win, level 2 and five unlocks, Pvt. Hank Dowling among them | card | |
| Online again, no reload | the career is on the hub: 2 matches, 1 win; **the Story win is not yet** | the hub's own answer | see 2 below |
| The menu loaded again | the hub has the mission won and the character | the hub's own answer | |
| Loaded once more | the same: 2 matches, 1 win, one mission, one character; the Atlas opens Midnight Keel | the hub's own answer, Atlas | |

No page error in any run.

Four signed-in matches before these prove nothing about the hub: the page's address didn't name one, a mistake in the test. They
did show point 1.

## What was found

1. **Signed in with the page opened while the hub is out of reach, the account counted as a new player:** level 1, and what its
   career had earned locked again. Nothing was lost. Repaired on `wip/career-last-known` (CAREER-LAST-KNOWN).
2. **A Story win made without a network reaches the account later than the match does:** the match goes as soon as the network is
   back, the Story win with the next load of the menu (by the code also on opening Story). Until then only this browser knows it: a
   second device doesn't open the next mission. Nothing is lost. Repaired on `wip/career-last-known` (SV14).
3. **The card didn't say won or lost, and led to the main menu:** STORY-RETURN.
4. **The card's buttons lay below its edge at 960 x 540 with five unlocks.** They stay in sight on `wip/story-return`
   (pictures in `2026-12-24-story-return/`: `before-five-unlocks-960x540.jpg`, `three-unlocks-960x540.jpg`).
5. **Without a network the card's weapon pictures are the browser's broken-picture frames;** the characters fall back to a letter.
   They fall back to a letter too on `wip/story-return`.
6. **The Characters page at 960 x 540:** the Choose button stood outside its panel and a click didn't reach it. The drag-to-turn
   strip (`.char-spin`) takes the click there. At 1280 x 720, 844 x 390 and 390 x 844 (touch) it works.

## Files

`2026-12-24-guest-after-first-win.json`: the guest's saves right after the first win (Playwright's `storageState`, made for
`http://127.0.0.1:9190`; change the origin to use it elsewhere). A made-up player: no account, no token.

## The two save repairs, in a browser

`2026-12-24-saves.mjs` (beside this page; it needs a sign-in key of its own, `key.mjs`, not kept here), the branch `wip/career-last-known` as built from 1cf485e3c (1a64dc9b6 after it changes tests only) and main
9f8429ea4 for comparison, a hub of our own on the same machine, 1280 x 720, headless Chromium drawing in software. **Here the match's
end is set** (150:140, then the match's own end); all after it is the game's. "Away": the page's calls to the hub are refused while
the browser counts as online. The account starts with ten matches, which earn Hazel Hexley.

| Case | Main | The branch |
|---|---|---|
| Opened away, the account seen here before | Hazel Hexley locked | open |
| Opened away, nothing kept here | locked | locked, as before |
| Another account opened away, then the first again | locked, locked | the other's locked, the first's open |
| Won away: the card | Level 1, 75 / 400 XP | Level 2, 475 / 500 XP |
| The hub back, no reload: the Story win on the account | not in 90 s (the match: yes) | after 18 s, with the match |
| A second device then, the first not reloaded | Runway Nine still Launch, Midnight Keel locked | Runway Nine Replay, Midnight Keel Launch |
| After two reloads of the first | 11 matches, 4 wins, one mission | the same, once |
| Won with no network at all, then online | the Story win not in 60 s | after 3 s |
| The same with the browser's storage full | not in 90 s | after 17 s |
| Story reset on another device before the win gets through | the match counts; no mission, there or here after a reload | the same: the old win doesn't come back |

No page errors in the two cases that looked for them. That the kept career is in nothing that is sent is a unit test
(`careerLastKnown.test.ts`), not one of these cases.
