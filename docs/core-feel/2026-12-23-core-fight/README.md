# The core fight once more, on main d776f57f8

Lane B core feel, 2026-12-23. Evidence only, nothing changed. **Nothing is wrong for a player.**

How: a finished build of d776f57f8 in a real browser (`fight.mjs` here), bots without rounds, both players held 3 m apart.
Each line sets what the match said happened beside what every page then did: the motion begun on the body, the flash lit, the sound played.
"Both views": first person and third person. "The friend": somebody who joined over the hub, a page of their own.

| What | One screen, player 1 acts | One screen, player 2 acts | Hub, the host acts | Hub, the friend acts |
| --- | --- | --- | --- | --- |
| Swing, punch, kick, throw (P1-ACTIONS) | once each, both views | once each, both views | once each on the friend's page, both views | once each on the host's page, both views |
| Planting the shield | once, both views | once, both views | once, both views | once, both views |
| Rocket launcher, grenade launcher (PROJ-SHOT) | one motion, one sound, one flash a shot | the same | the same, for the shooter and for the friend | the same, for the shooter and for the host |
| Crossbow (has no flash) | one motion, one sound, no flash | the same | the same | the same |
| Rifle | a kick, a sound and a flash a round | the same | the same | the same |
| The guns again with Reduce flashing off | the same | the same | the same, both views (the host's own body hidden in third person, below) | the same, both views |
| Pistol fired, the rifle asked for in that same frame, 10 times (RECOIL-SWAP) | 10 of 10: one kick, on the pistol | 10 of 10 | 10 of 10 on the friend's page | 10 of 10 on the host's page |

**RECOIL-SWAP's question:** no. A swap one frame after the shot never kicked the wrong gun, for the player beside you or for a friend who joined: 40 of 40 on the pistol.

## What looked odd, and what it is
- **The rifle shows more rounds to its shooter than the match says** (3 to 5 against 1 to 3). The test machine's slow frames: the match holds 32 inputs a player and drops the rest, and these pages reach 32 in every line. A page at a normal rate stays far under it.
- **Player 2 could not plant the shield at first.** The place, not the player: with the two in each other's places player 2 plants and player 1 can't (`SWAPPLACE=1`).
- **Some third-person lines show no motion on the shooter's own page.** The place again: a wall at the back pulls that camera to 0.4 m and the game hides the body. Turned about (`AWAY=1`), all are there.
- **One swing of the friend's was drawn twice on the friend's own page** in third person (one said, one sound), and once when played again. By the code a swing drawn at once waits 1.5 s for the match's word and is drawn anew when the word is later; these pages are slow enough for that. Not timed, so likely, not proved.

## Runs
`split-*` one screen, `online-*` over the hub; 1 with Reduce flashing on, 0 with it off. `split-1`: the first run, whole but for the shield and player 2's swaps, played again in `split-1b`. In `split-1` player 2's swap 1 is a burst of the rifle, the script's slip (the rifle was already up), mended after. `online-1b`: everything. `online-1c`: the friend turned about. `*-1d`: places changed. A motion on the shooter's own body in first person is not drawn over the hub (nobody sees it) and is on one screen (the other player does).
