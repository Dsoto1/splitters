# Runway Nine played to its own end: lost, played again, won, won once more

24 December 2026, 15:13 to 15:45 UTC. Asked for in GPT's list: the loss, the retry and the win on STORY-RETURN's cards, the card's score
beside the scoreboard's, a second win without a second reward, the right sector with the next mission, and all of it after a restart, with
matches that end by themselves.

**Where:** the page round's build (client code 11428f714: main's drawing round with the pages' HUD, STORY-RETURN, STAND-IN-COLOUR and
LOADING-WAIT-HOLDS; PAD-ALT joined later). Software only: GitHub's Chromium 141, Low, 1280 × 720. A fresh guest, with the unlocks, the
map locks and the vote switched on (`?maplocks=1&vote=1&unlocks=1`).

**What was helped along, plainly:** the bots of the side meant to win couldn't be hurt, and my own player stood still. No score, no clock
and no end was set: all three matches ended by the mission's own rule, 150 points. So this shows the way round, from the Atlas to the save and
back. It says nothing about how hard the mission is.

| Step | What the match and the scoreboard say | What the card and the save say |
|---|---|---|
| A fresh guest | Runway Nine can be launched, the other two are locked | 0 matches, 0 wins |
| 1. Lost, after 9.7 min | Response 0, Hijackers 150; the kills on the scoreboard add up to 0 and 150 | "Mission lost", Response 0, Hijackers 150; "Nothing new this match"; Play again in focus, then Back to Story; 1 match, 0 wins |
| 2. Play again: won, after 8.1 min | Response 150, Hijackers 2; the kills add up to 150 and 2 | "Mission won", Response 150, Hijackers 2; Pvt. Hank Dowling; Back to Story in focus; 2 matches, 1 win, the mission kept |
| 3. Back to Story | | its own sector, Runway Nine "Won" with Replay, Midnight Keel "Next" and in focus, Cormorant Isle locked |
| 4. Won a second time, after 8.7 min | Response 150, Hijackers 3; the kills add up to 150 and 3 | "Mission won", Response 150, Hijackers 3; "Nothing new this match"; 3 matches, 2 wins, the character still once |
| 5. The browser closed and opened again | | the same save: 3 matches, 2 wins, the mission, the character; the same sector, Midnight Keel next |
| 6. Launch on Midnight Keel | the match starts there, Deathmatch, as a Story match | |

No error on the page at any point. No vote on the next map came up between the matches. The pictures: [sheet.jpg](sheet.jpg); every number:
[rows.json](rows.json); the script: [natural.mjs](natural.mjs) (it needs a build served on an address, and an empty folder for the profile).

**Not shown here:** a person's own win; a match that ends by the clock (15 minutes); a signed-in account (its save has tests of its own:
docs/SAVE_INTEGRITY.md); two players, a real controller, a real graphics card. The scoreboard's own picture came too late each time, the
card already lay over it, so its numbers were read from the page.

## Once more on the landed page (24 December 2026, 19:04 to 19:36 UTC)

The run above was on a build from before the last changes to Options and the controls. The same script on the page as it is on main since
18:46 UTC (be39cc53d; main a704714fa has the same code), under the same conditions, bots of the winning side unhurt again, my own player
standing still, every match ended by its own 150 points:

| Step | Scoreboard | Card and save |
|---|---|---|
| 1. Lost, after 10.5 min | Response 4, Hijackers 150; the kills add up to 4 and 150 | "Mission lost", 4 and 150; "Nothing new this match"; Play again in focus; 1 match, 0 wins |
| 2. Play again: won, after 7.8 min | 150 and 2; the kills add up to 150 and 2 | "Mission won", 150 and 2; Pvt. Hank Dowling; Back to Story in focus; 2 matches, 1 win |
| 3. Back to Story | | Runway Nine won, Midnight Keel next and in focus, Cormorant Isle locked |
| 4. Won a second time, after 7.8 min | 150 and 0; the kills add up to 150 and 0 | "Mission won", 150 and 0; "Nothing new this match"; 3 matches, 2 wins, the character still once |
| 5. The browser closed and opened again | | the same save and sector |
| 6. Launch on Midnight Keel | it starts, Deathmatch, as a Story match | |

No error on the page. Pictures: [sheet-landed.jpg](sheet-landed.jpg) (lost, won, the sector, won again); every number:
[rows-landed.json](rows-landed.json). What is "not shown here" above still isn't.
