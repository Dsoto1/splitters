# Gothic manor, step 3: a library with books

30 December 2026. A private preview for MERGER-FIVE. Nothing in `maps/` is touched, no format number. The map is made from a blank one with 1,571 of MapMaker's own steps (`steps.json`), plus the things and rules a map maker sets by hand (`setup.json`). It uses three new kit pieces that aren't on main yet: a wall bookcase, a ladder and a great chandelier ([PIECES.md](PIECES.md)).

## The library

![Library towards the windows and towards the fire, left High, right Low](library.jpg)

Left High, right Low, from a software renderer. Two soldiers in dark clothes stand in each view of the library, the study and the front.

## Bookcase, chandelier, gallery, wine cellar, all on High

![A wall bookcase, the chandelier from the gallery, the gallery, the wine cellar](other-rooms.jpg)

## Study and front

![Study and front from the gate, left High, right Low](study-front.jpg)

## What changed

| Asked for | Now |
|---|---|
| Reads as a library | 20 wall bookcases on both storeys between the posts, 4 ladders, two reading tables with lamps, a globe, a desk and two armchairs as cover |
| Spines behind dark figures | Mostly vellum, paper and light leather |
| Red half as bright | Wall red from `#190b0c` to `#110507`, about half in light. The study's carpet is darker and has a border, both drop with the floor |
| Warm candles | Wall brackets with a flame, their light 0.85 m out from the wall in `#ff8a30` at 4.4: a warm pool on the wall. The built-in candle lamp stays white at every colour tried (`#ff9238` at 5, `#ff7a1a` at 1.6, `#ff5a08` at 0.8): its light stands inside its own wax |
| Smaller panels | Narrow dark boards on ceilings and stair side, joists every 1.25 m in the library |
| Cellar | Two torches |
| Chandelier for the crusher | The piece is there and hangs twice in the library. The crusher can't wear it yet, see below |
| Balustrade and window | Grain runs up on posts and balusters; the window's stone is even |
| King of the Hill's first hit at 1.4 s | Not the hill: two starts stood 32 m apart at the two ends of one row of doors on the south side. One start moved on each side; now 2.7 to 3.1 s in three runs |

One change nobody asked for: the floor is Cedar instead of Oak Beam, a little lighter, because it was close to black and swallowed the soldiers.

## The plan

![Floor plan of the three levels](plan.png)

- **The trap:** lever 1 sounds a buzzer, shows a message and makes the study's lamp blink once a second. After 3 seconds a floor of 8 × 8 m drops into the wine cellar. It comes back after 20 seconds.
- **The way out:** the bookcase opens with the floor and stays open until the floor is back. The kitchen stair and the chapel stair are always open.
- **The bookcase alone:** a sconce in the study and a lever at the top of the stair each open it for 10 seconds.

## Measured on this map

| Check | Result |
|---|---|
| Ways between 24 places: at the start, bookcase shut, floor gone, floor back | every place reaches every other, each time |
| Longest view | indoors: upper 39 m, cellar 33 m; ground 45 m through the windows of the music room |
| Draws, two soldiers in view | High: library towards the fire 153, study 141, front 147. Low: 84, 69, 85 |
| Bot matches of 12, one per mode, 5 minutes | Team Deathmatch 62 to 56, Deathmatch 128 kills, King of the Hill 144 to 87 |
| First hit | Team Deathmatch 5.6 s, Deathmatch 1.4 s, King of the Hill 3.1 s |
| Bots held up for a moment | 39, 36 and 11 times; in Deathmatch bots found no way twice |
| Starts that see the hill | three on the chapel side, through the pointed windows' bulletproof glass |

## Weak points, seen or measured

- **King of the Hill leans west:** 144 to 87 in one match (149 to 97 before). Not looked into.
- Deathmatch's first hit is still early.
- The posts and door frames read orange beside a lamp, and are plain colour close up.
- The wine cellar's floor is still dark in the middle.
- The sliding bookcase in the study is a panelled block, not a bookcase: only blocks can slide.
- The study and the upper rooms have no furniture yet.
- White window frames upstairs still look too modern, and a lamp outside shows as a white spot in the middle window.
- The lever in the study glows white.
- MapMaker notes a 42 cm step at one doorway next to the cellar.

Not tested: a real player, frame time on a real machine, import into MapMaker, two views on one screen, a full match's draws. Draws of the view towards the windows were not noted.

## What a player can't build today

- **A chandelier that falls and hurts.** The crusher's Look offers a steel press and falling rocks. A third look that shows `kit.manor.chandelier` (made to its size, 3 × 3 m) needs a new value in the map's schema and a few lines where the game draws it. That is lane A's or the format owner's; nothing is built for it.
- **Damask:** the plain red wall stays until Figured Damask is on main.

## Make the map again

Take `wip/pieces-20261230` at 664682df5, put `library-pieces.patch` on it and run `node tools/content/kitprops.mjs`. Copy this folder to the same place in that checkout, then run there: `PLAY=setup.json node --experimental-transform-types --no-warnings make.ts steps.json map.json`. Checked: it gives the map measured here, with format number 83 in place of 82.
