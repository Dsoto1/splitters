# Gothic manor, step 4: walnut, damask, furnished rooms

30 December 2026. A private preview for MERGER-FIVE. Nothing in `maps/` is touched, no format number. The map is made from a blank one with 1,625 of MapMaker's own steps (`steps.json`), plus the things and rules a map maker sets by hand (`setup.json`). It uses five new kit pieces that aren't on main yet ([PIECES.md](PIECES.md)).

![The board, High and Low beside each other: library both ways, study, front from the gate](beside-board.jpg)

Left the board, middle High, right Low, from a software renderer. Two soldiers in dark clothes stand in each view.

![Wine cellar, study, upper southeast room, upper north room](other-rooms.jpg)

The same map on High: wine cellar, study, the upper southeast room, the upper north room.

## What changed since step 3

| Asked for | Now |
|---|---|
| Dark walnut, not orange | It was the finish. Near-black plain paint turned orange under the lamps. Posts, beams, frames and rails are `core.pbr_walnut` in `#e07c50` now: grain, dark brown. With a neutral tint walnut looked grey at night |
| Flames on the chandelier | Larger and orange, part of the piece, no light added. The library's two are the brass ones |
| Night sky in the tall windows | The glass is darker blue (`#1c3256`), the chandeliers' light ends before the chapel and the porch lamps are smaller. A small lit patch of the chapel still shows low in the middle window |
| Books | About two thirds red-brown and dark leather, one third pale. A soldier in front of them on Low at 17 m is still clear to see |
| Study | The sliding bookcase looks like the others and moves as one. Clock, curtains, wall torch, damask. A hole 1.6 m square with two joists across, too close to fall between; it drops with the floor |
| Cellar | One lantern in the middle, two weaker torches, walnut boards overhead, three casks |
| Upper rooms | 2 to 8 pieces each: two bedrooms, a sitting room, a music room with a clock, two dining rooms |

Not asked for: the levers stood with their button at 2.5 m; they stand on the floor now.

## The plan

![Floor plan of the three levels](plan.png)

- **The trap:** lever 1 sounds a buzzer, shows a message and makes the study's lamp blink once a second. After 3 seconds a floor of 8 × 8 m drops into the wine cellar. It comes back after 20 seconds.
- **The way out:** the bookcase opens with the floor and stays open until the floor is back. The kitchen stair and the chapel stair are always open.
- **The bookcase alone:** a sconce in the study and a lever at the top of the stair each open it for 10 seconds.

## Measured on this map

| Check | Result |
|---|---|
| Ways between 24 places: at the start, bookcase shut, floor gone, floor back | every place reaches every other, each time |
| Draws, two soldiers in view | High: library 134 and 149, study 136, front 141. Low: 61, 78, 63, 79 |
| Bot matches of 12, one per mode, 5 minutes | Team Deathmatch 66 to 62, Deathmatch 119 kills, King of the Hill 144 to 92 |
| First hit | Team Deathmatch 5.7 s, Deathmatch 2 s, King of the Hill 3.1 s |
| Bots held up for a moment | 28, 42 and 11 times; in Deathmatch bots found no way once |

The bot matches ran before the lamps were turned up and the wall's red was made warmer; nothing solid changed after them.

## Weak points, seen

- **Still much darker than the board, and its warm pools of light are missing.** 32 of the 46 lamps stand at 5, the strongest the map format allows. More takes another way: see below.
- The damask is pinker than the board's brick red, though its tint is already `#ecc060`.
- From the gate the house's windows show red wall and white frames, not warm yellow light.
- The hole in the study shows the cellar, but hardly any light comes up.
- A strip of the cellar's ceiling is orange: the underside of the study's boards, which must match the study's floor.
- The study's lever still glows white; it is the game's own button.
- King of the Hill leans west (144 to 92). Left for that mode's pass, with Deathmatch's first hit.

Not tested: a real player, frame time on a real machine, import into MapMaker, two views on one screen, a full match's draws.

## What a player can't build today

- **A chandelier that falls and hurts.** The crusher's Look offers a steel press and falling rocks. A third look that shows `kit.manor.chandelier` (made to its size, 3 × 3 m) needs a new value in the map's schema and a few lines where the game draws it. The question is with the format's owner.
- **Lamps stronger than 5**, or a brighter room at night: the map's light entity ends at 5. A higher limit is a format matter; a lighter sky would also light the garden. Nothing is built for it.
- **A falling floor without a red edge:** the game draws a red frame on every trapdoor block. The small boards beside the hole are plain blocks that vanish; the big one under the rug swings.

## Make the map again

Take `wip/pieces-20261230` at 664682df5, put `library-pieces.patch` and then `library-palette.patch` on it and run `node tools/content/kitprops.mjs`. Copy this folder to the same place in that checkout, then run there: `PLAY=setup.json node --experimental-transform-types --no-warnings make.ts steps.json map.json`. The map measured here was made on that commit with the same steps.
