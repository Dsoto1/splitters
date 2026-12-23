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
