# Two on one screen on St. Jasper's and the three replacement maps

26 December 2026, split-screen session (lane B). Findings only: no code changed. No picture and no word here about what the three maps show, on purpose; places are coordinates.

- **Code:** `wip/couch-round` cfef752cf (on main since 3a606c4e2). **Maps:** main's `st_johns`; `jungle_steps`, `vinefall_sanctum` and `step_temple` from the owner's files (00bf181e1), put under their ids with lane A's `intoSlot`, given to the page from memory, never committed.
- **Modes:** Capture the Flag; King of the Hill on `step_temple`. Twelve players, six a side, bots in the other places, scripted hands walking the bots' ways and shooting at whom they see.
- **Two ways in:** the second sits down mid-match, plays, leaves, sits down again and leaves; and both start together from the setup.
- This container has no graphics card. Low draws 1.2 to 4 pictures a second, High one in 1.5 to 10 seconds. **High is proven for loading, drawing, joining and leaving, not for a fight at speed.** No person and no real device has played this.

## In short

**Nothing found that stops two players on any of the four maps.** Five faults of the HUD worth mending, and a sixth in a window too small to matter, with two on the screen, none belonging to a map: the table below. Each join and leave keeps about 5 MB of memory. On St. Jasper's players often start with an enemy in line of sight, all of them 67 m away or more.

| | `vinefall_sanctum` | `jungle_steps` | `step_temple` | `st_johns` |
|---|---|---|---|---|
| Page errors, shaders lost, Low and High | 0 | 0 | 0 | 0 |
| Sides, each time looked at | 6:6 | 6:6 | 6:6 | 6:6 |
| Joined and left, twice, Low / High | yes / yes | yes / yes | yes / yes | yes / yes |
| Picture held after A on the controller, Low (s) | 4.9, 3.7 | 4.0, 4.0 | 5.1, 4.7 | 5.1, 4.2 |
| the same, High (s, this machine) | 39, 23 | 36, 26 | 44, 31 | 28, 9 |
| Game time played on Low: alone, two, two from the setup (s) | 30, 48, 25 | 30, 39, 25 | 30, 28, 22 | 30, 27, 15 |
| Starts of the two recorded, with an enemy in sight | 21, 0 | 22, 1 | 21, 0 | 15, 9 |
| Nearest enemy at a start (m) | 21.0 | 19.8 | 23.2 | 31.8 |

After the second join only 5 s of game time were played on each map. My first High runs on the three replacements ended before the leave: the bots had reached the score limit. They were run again without a limit; the figures are of those, but shorter (20 s with two).

**Starts with an enemy in sight** (place, metres to the enemies seen):
- `jungle_steps`: (-4.9, 4, 24.6), 36 m; player 1 coming back, not the newcomer.
- `st_johns`: (-147.2, 0.2, 44) 145 and 148; (-147.1, 0.2, 44.4) 95, 114, 119; (-161.7, -1.1, -50) 192, 220; (-45.3, -0.1, 42.8) 105; (52.3, -0.2, -4.7) 80; (-137.9, -0.3, -62.5) 73, 75, 103, 108; (-54.1, 0.4, -70.6) 67, 86; (-104.9, -0.6, 30.4) 92, 120; (-175, -1, 21.4) 327. In sight means a clear line between the bodies, not that the enemy looked that way. One player alone starts by the same rule: not of split screen's making.

## The HUD's faults

| | What | Where in the code | Seen |
|---|---|---|---|
| 1 | **The strip at the seam lies on top of the results card**, over its middle | both `z-index: 6` in the middle of the screen; the one-player score bar is hidden behind the card (`#scorebar`, style.css 2891), `#four-strip` isn't | 1920x1080, 1280x720, 640x360 |
| 2 | **Player 2 has no status line**: seconds of the radar sweep, of the jammed minimap and of power-ups, jetpack fuel, kill streak | `setPowerups` is called by session.ts 6254 alone, never by seatPlayer.ts. The minimap itself is right in both halves | the radar in play; the rest read in the code |
| 3 | **A map's countdowns and objective lines stand only in player 1's half** | hidden for the other seats on purpose (style.css 3331), and not at the seam either, where what belongs to all stands | in play (countdown); objective lines read in the code |
| 4 | **"Downed by" lies over "Watching …"** and its keys | the rule that lifts that line is for one player only (`#hud:not(.hud-split)`, style.css 1796 to 1803) | 1280x720 |
| 5 | **A match message covers the countdown's lower edge** in player 1's half | `#sc-timers` at 50 px, `#message` at 20 % of the half | 1280x720 |
| 6 | At 480x270 the compact panels lie over the minimap and the strip's text leaves its panel | smaller than any window the HUD was made for; no repair proposed | 480x270 |

Whole in both halves at 1280x720 and 640x360: health, ammunition, minimap, flags and hill with their distance, crosshair, seat and side. The map's name stands on the scoreboard, not in the play HUD, with one player as with two.

Proposal for `wip/couch-huds`: 1 to 5, and the muzzle flash's material with them; the 5 MB as an item of its own. For 3, once at the seam (as the clock and the match's messages), not twice.

## Lines meant for one player

`st_johns`, Team Deathmatch with classes, Low: three different people one after another in the second seat, 24 lines provoked for both players (class full, sentry, an item, a private line). 22 came, every one on the right half and only there. The two that did not: "Sentry up" for player 1 the second and third time; by the code because their first sentry still stood, and a second isn't built then. The newcomer got the same place in the match (10) each time, so a line to a place left behind by the seat was not tried.

## Memory

Low, `step_temple`, heap after collecting (MB), a look about every 40 s:

| | start | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|
| Bots held still, joined and left each time | 252 | 263 | 269 | 273 | 279 | 285 |
| Bots held still, nobody comes | 252 | 253 | 254 | 254 | 255 | 256 |
| Bots playing, joined and left each time | 253 | 224 | 226 | 232 | | |
| Bots playing, nobody comes | 253 | 224 | 229 | 234 | 246 | 244 |

- **Each join and leave keeps about 5 MB** (first against second row). It is not the second player: after a leave none of their objects is alive (asked of the browser itself), and meshes and scene nodes stay the same from the first leave on. What it is I don't know yet. A few joins a match are nothing to a player; an evening's worth would be. In play it is lost in what play itself adds.
- One small thing found: the material of the second player's muzzle flash (`muzzleFlash2Mat`) stays, one for each leave. Too small to be the 5 MB.
- High, start to after the second leave: `vinefall_sanctum` 290 to 417, `jungle_steps` 262 to 394, `step_temple` 291 to 395, `st_johns` 471 to 562. No run alone on High to set beside it, so whether that is play or joining is open.

### The cause, and after the mend (2026-12-27, COUCH-LEAVE-KEEPS)

`step_temple` (replacement version), bots held still, script heap in MB after a forced collection. The first number is one player before the first join, the rest follow each leave (or each stretch of the same kind with nobody coming).

| | Alone | After each round |
|---|---|---|
| High, old code, joins and leaves | 286 | 324, 335, 344, 354, 363 |
| High, old code, nobody comes (as many ticks) | 290 | 285, 286, 288, 287, 287 |
| High, `wip/couch-leave-keeps` 84cbc813d | 292 | 280, 282, 285, 289, 290 |
| The same, twelve rounds (78,000 ticks) | 268 | 280, 284, 286, 288, 289, 288, 288, 289, 291, 290, 290, 291 |
| Low, old code | 245 | 256, 263, 270, 274, 279 |
| Low, old code with the list let go from outside | 213 | 215, 216, 218, 218, 219 |

- **Cause:** the marks on the ground (`splatDecals.ts`) list every mesh made since the last mark, and only the next mark emptied that list. With nobody hit, a guest's meshes stayed after they were disposed: 23.0 of the 28.5 MB of three rounds on High. The list began with the mark rehearsed under the loading screen, so it held meshes from the loading too: about 32 MB on Low, one player alone included.
- **Mend:** the index and the list are let go once they are 2 s old, the age at which the next mark makes the index again anyway.
- **What is left:** Babylon keeps on each mesh the drawing group it was last drawn in; after five rounds three groups of closed views were held only that way (4.3 MB), each until its meshes are drawn again. It levels off, so nothing is changed there.
- The start alone differs from run to run (268 to 292 on High) and isn't compared.
- Not measured: Low on the finished build, other maps, a fight with people coming and going, three or four players.

## Two alone on `step_temple`

- **Nothing on the HUD helps find a last enemy.** The minimap shows enemies only during a radar sweep, and I found no mark for a lone enemy, in the code or the docs. During a sweep it works in both halves: each saw the other's dot, 69 m apart.
- **Without the browser, 40 tries each, both walking from start to start at random:** first sight after 11 s (half), 27 s (nine in ten), 57 s (longest). One standing still where they started: 28, 102 and 173 s. King of the Hill: 7, 10 and 68 s. Today's map of that id, both walking: 4, 28 and 116 s; one standing still: 55, 181 and one try of 40 not within 400 s.
- So two people who move find each other. The replacement is no harder than today's map; the long searches come when one of them stays put. A help for that (a mark or a sweep after a minute without contact) would be a new feature: the owner's call. I'd leave it until someone misses it.
- Read in a simulation: people don't walk like this. In the browser the two came from 69 to 30 m in 72 s without a sight; this machine is too slow to say more.

## Not looked at

Three and four players, the other modes, Medium, side by side, online, a real controller, sound.
