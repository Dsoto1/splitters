# MODE-SCREEN in the page (2026-12-23)

`wip/fix-mode-screen` 86331373f, headless Chromium with software rendering, Graphics Low. The states were set in the
match itself (`window.__sim`); the lines and pictures are the page's own. "Click to fight" is there because nobody
clicked in the headless page. Looked at by the split-screen session.

| Picture | What to look for |
| --- | --- |
| [last-round-bomb-two.jpg](last-round-bomb-two.jpg) | "Time's up: last round" in both halves; the match timer is blank and the round's clock (1:45) runs on |
| [last-round-hostage-one.jpg](last-round-hostage-one.jpg) | The same for one player in Hostage Rescue (2:23) |
| [last-round-hostage-four.jpg](last-round-hostage-four.jpg) | The same in four views; before 86331373f only view 1 had the line |
| [respawn-line-four.jpg](respawn-line-four.jpg) | "Under fire: respawn in 1 s" in view 4 only, the player who pressed |
| [ordinary-line-hill-one.jpg](ordinary-line-hill-one.jpg) | An ordinary line, one player at 1280 x 720: in its old place. The hill is on the minimap |
| [ctf-flag-away-four.jpg](ctf-flag-away-four.jpg) | The longest pick-up line on one row, clear of the crosshair, and right by seat |
| [ctf-minimap-one.jpg](ctf-minimap-one.jpg) | Your base and your taken flag on the minimap; "Get your flag back first" at your base |
| [ctf-short-page-640x360.jpg](ctf-short-page-640x360.jpg) | 360 px high: the line under two status rows and above the crosshair |

**The hill's calls:** Bunker Cross, 15 bots, 134 s of match: a side took the hill 22 times; the page showed 6 lines
about who holds it (and 2 "The hill has moved!").

**A line for one player:** sent to Player 2 it showed in Player 2's view only, sent to Player 1 in Player 1's only.

**The respawn line gives way:** with "Your flag has been taken!" on the line, a press under fire left it there.

**Seen, not changed:** while the message is up it covers objective markers that lie behind it (view 3 of the four-view
hostage picture), and the "spotted" eye lies behind it for one player. The dark shapes in the hill picture come from my
script, which held the players on one spot.

## The final board, the waiting lines and overtime (`wip/fix-mode-screen` ba61ee2ed)

| Picture | What it shows |
|---|---|
| [final-board-vote.jpg](final-board-vote.jpg) | The final board with the vote up: one, two and four views at 1280 x 720 and 844 x 390, twelve players. Every seat's own row is in view |
| [final-board-no-vote.jpg](final-board-no-vote.jpg) | Without a vote: a tie-break's end with one, two and four views and four at 844 x 390; Zombies' "Overrun on wave 1" as the board's top line, its title whole |
| [waiting-lines.jpg](waiting-lines.jpg) | Elimination with two and four views, Player 2 a newcomer ("You join at the next round"), the fallen "Out until the next round"; Zombies "Down: back at the next wave" |
| [overtime-ctf-four.jpg](overtime-ctf-four.jpg) | Capture the Flag's overtime, four views, the flag times in the status |
| [overtime-forts.jpg](overtime-forts.jpg) | Fort Wars: "Overtime" with its clock on the panel |
| [respawn-controller.jpg](respawn-controller.jpg) | The respawn line with a controller |

**Hidden on purpose:** under 520 px of height, while the vote is up, the board leaves out the profile card and "Voting on
the next map". With four players, the vote and the awards up, the profile card is one line.

**Awards:** no sheet has the awards panel up; its room with and without the vote is covered by the checks in
`intermissionvote` and `splitscreen11`.

**Seen, not changed:** a newcomer who has to wait still reads "Back in the game" for a moment; the kill cam's box lies over
the round's status in four views.

## The mode batch's rows on the joined build (`docs/coordination/2026-12-23-mode-batch-looks.md`)

Built: cf7b5f189 with 07ed9a5e5; the chain's end on 7f8e49a92 with the results card's styles on top (they don't touch the board).

| Row | Picture | Seen |
|---|---|---|
| 4 | [joined-row4.jpg](joined-row4.jpg) | Bomb and Hostage Rescue, one and four views: the clock is over, "Time's up: last round", the round plays on. The end that follows it was not awaited here |
| 9, 11 | [joined-row9-11.jpg](joined-row9-11.jpg) | The flag dropped and back: lines and markers right by seat. Countdown, round calls and waiting lines each in its own view |
| 10 | [joined-row10.jpg](joined-row10.jpg) | The final board: Zombies with one, two and four views, a tie-break with four, 844 x 390 with the vote. No message beside it |
| 12 | [joined-row12.jpg](joined-row12.jpg) | The menu's status line whole at 390 x 844 and 600 x 900 (the text was put in by the script) |
| chain | [joined-chain-end.jpg](joined-chain-end.jpg) | A co-op win that names a next map: "On to the next map…" on the board, one and two players; the next map then ran |

**Small things seen:** with four players at 844 x 390 view 1's number stands on a letter of the board's title. At 600 x 900
the status line covers the featured map's buttons until it is closed or the page is scrolled, and "Edit a copy" runs out of the card.
