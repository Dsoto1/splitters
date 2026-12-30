# Gothic manor, step 6: storm dusk, oak floor, deep red

30 December 2026. A private preview for MERGER-FIVE. Nothing in `maps/` is touched, no format number. The map is made from a blank one with 1,654 of MapMaker's own steps (`steps.json`), plus the things and rules a map maker sets by hand (`setup.json`). It uses five new kit pieces that aren't on main yet ([PIECES.md](PIECES.md)).

![The board, step 5 on High, now on High, now on Low: library both ways, study, front from the gate](beside-board.jpg)

From the left: the board, step 5 on High, now on High, now on Low. Software renderer. Two soldiers in dark clothes stand in each view.

![Wine cellar, study, upper southeast room, upper north room, front, the hole](other-rooms.jpg)

Now, on High: wine cellar, study, the upper southeast room; below them the upper north room, the front, and the hole in the study's floor. Rain inside a room is a fault of the still camera; it isn't there in the pictures with soldiers.

## The play file

**[gothic-manor.json](gothic-manor.json)**: "Gothic Manor (private preview)", for Team Deathmatch, Deathmatch and King of the Hill, 8 to 14 players.

- **Needs** five kit pieces that are not on `main` yet: bookwall, chandelier, curtains, library ladder and longcase clock ([library-pieces.patch](library-pieces.patch)). Map format 83. Hold the file back until they are in the owner's version.
- **To play:** in MapMaker choose File, "Import file…", then ▶ PLAY TEST.
- **Its own id.** Until now the build gave it the id of the River Gallery files, which the owner may have saved; it would have landed on top of them. It is built again with a new one; things and rules are the same.
- **Import tested** beside both River Gallery and both new Dyers' Landing files: imported and saved without a question, opened again with the same id and the same things, then a play test with bots began.

## What changed since step 5

| Asked for | Now |
|---|---|
| Hour of day | 19:48 with heavy cloud (0.9). 18:18, 18:48 and 19:18 were tried in one page load. The sky is violet-blue instead of black. **Dusk does nothing for the rooms:** the sky's light is 0.52 at every hour tried |
| Floor | Oak planks in `#dc9480`. This is what made the library readable. Red-brown at the edges; where the lamps overlap it is honey yellow, because full light washes the tint out |
| Red walls | Damask in `#5c2624`. Floor and books come first now; only the wall over the fireplace is still bright |
| Entrance | The two posts between the door and the room are gone; the gallery stands on the other nine. All 24 places still reach each other |
| Amber blinds | Yellow, not amber. The engine adds a tint to a glowing material, so it can't darken the pale yellow. **Amber glass in front was tried and taken out:** with 12 more panes, bots got stuck behind the shut bookcase, 25 to 39 times a match |
| Darker, less green grass | Ground theme "Woodland" |
| Chandeliers | 1.2, before 1.5, because the new floor is brighter |

No lamp is above 2.4 since step 5. The shader adds all lamp light and cuts each colour at 1 before the texture, so stronger lamps only turn white.

## The plan

![Floor plan of the three levels](plan.png)

- **The trap:** lever 1 sounds a buzzer, shows a message and makes the study's lamp blink once a second. After 3 seconds a floor of 8 × 8 m drops into the wine cellar. It comes back after 20 seconds.
- **The way out:** the bookcase opens with the floor and stays open until the floor is back. The kitchen stair and the chapel stair are always open.
- **The bookcase alone:** a sconce in the study and a lever at the top of the stair each open it for 10 seconds.

## Measured on this map

| Check | Result |
|---|---|
| Ways between 24 places: at the start, bookcase shut, floor gone, floor back | every place reaches every other, each time |
| Draws, two soldiers in view | High: library 131 and 146, study 127, front 138. Low: 57, 74, 59, 77 |
| Fighters at 17 m on Low | Clear before the fire, the books and the tall windows |
| Team Deathmatch, 12 bots, 5 minutes, two seeds | 62 to 59 and 73 to 78 |
| Deathmatch | 120 and 137 kills |
| King of the Hill | 162 to 79 and 139 to 115 |
| First hit | Team Deathmatch 5.7 and 8 s, Deathmatch 2 and 1.5 s, King of the Hill 2.6 and 2.9 s |
| Bots held up for a moment | 26 and 32, 38 and 48, 9 and 5 times; in one Deathmatch bots found no way three times |

The draws and pictures of library and study are from the build with the amber panes; nothing else changed after them. The front and the bot matches are from the final map.

## Weak points, seen

- The library's floor is yellower than the board's dark red-brown.
- The library's ceiling and the cellar's corners are nearly black.
- The blinds stop short, so red wall shows under them from the gate.
- The hole in the study shows lit joists, but no glow.
- A strip of the cellar's ceiling is orange: the underside of the study's boards, which must match the study's floor.
- The study's lever still glows white; it is the game's own button.
- King of the Hill leans west (162 to 79 and 139 to 115). Left for that mode's pass, with Deathmatch's first hit.

Not tested: a real player, frame time on a real machine, two views on one screen, a full match's draws.

## What a player can't build today

- **A chandelier that falls and hurts.** The crusher's Look offers a steel press and falling rocks. A third look that shows `kit.manor.chandelier` (made to its size, 3 × 3 m) needs a new value in the map's schema and a few lines where the game draws it. The question is with the format's owner.
- **A falling floor without a red edge:** the game draws a red frame on every trapdoor block. The small boards beside the hole are plain blocks that vanish; the big one under the rug swings.

## Make the map again

Take `wip/pieces-20261230` at 664682df5, put `library-pieces.patch` and then `library-palette.patch` on it and run `node tools/content/kitprops.mjs`. Copy this folder to the same place in that checkout, then run there: `PLAY=setup.json node --experimental-transform-types --no-warnings make.ts steps.json map.json`. The map measured here was made on that commit with the same steps.
