# Gothic manor, step 1: the plan and the bare hall

30 December 2026. A private preview for MERGER-FIVE (handoff 79b9ef7ca). Nothing in `maps/` is touched, no code, no format number, and nothing is furnished yet. The map is made from a blank one with 364 of MapMaker's own steps (`steps.json`), plus the things and rules a map maker sets by hand (`setup.json`).

## The plan

![Floor plan of the three levels](plan.png)

- **Size:** the house is 44 × 36 m, the library 28 × 20 m and two storeys high. 8 to 14 players; Team Deathmatch, Deathmatch, King of the Hill.
- **Loops:** the library's four sides open into the rooms round it, and those rooms join each other. Upstairs, the gallery and the rooms behind it make a second loop. Three stairs join the two floors.
- **The trap:** lever 1 sounds a buzzer, shows a message and makes the study's lamp blink once a second. After 3 seconds a floor of 8 × 8 m drops into the wine cellar. It comes back after 20 seconds.
- **The way out:** the bookcase opens with the floor and stays open until the floor is back. The stone stair behind it leads up from the cellar to the study's north side, which never drops. The kitchen stair and the chapel stair are always open.
- **The bookcase alone:** a sconce in the study and a lever at the top of the stair each open it for 10 seconds, so nobody is locked in behind it.

## The library

![Library, left on High, right on Low](library.jpg)

Left High, right Low; the pictures come from a software renderer. Two chandeliers, the fire and two candles are real lamps. More lamp strength only bleached the wood, so the light comes from a lighter floor, and Low is as readable as High.

![Gallery, study, wine cellar and front, all on High](other-rooms.jpg)

## What each source gives

| | Hollowmere Manor | Ravenscroft Hall |
|---|---|---|
| **Taken now** | Red lamp at the lever; buzzer, message and wait before the trap; floors dropped by a rule | Library with a gallery; bookcase that slides on a mover; study floor over the wine cellar; crypt with a way out at the chapel |
| **Next step** | Cellar spikes in the cask passage, chandelier that falls on the dining table, hedges and graves | Formal garden, our own gothic furniture, the candles that gutter |
| **Left out** | Laser fences, the hall that seals itself, hedge maze, attic; its Quaternius pieces | The bookshelf that moves by itself; the floor that gives way under a step, without a lever |

## Measured on this map

| Check | Result |
|---|---|
| Ways between 24 places: at the start, bookcase shut, floor gone, floor back | every place reaches every other, each time |
| Two fighters on the floor as it drops | they land unhurt; one walked on through the cask passage |
| Starts that see a start of the other side | none |
| Longest view indoors | ground 40 m, upper 43 m, cellar 33 m |
| Most draws in six places, before the last two doorways moved | High 119, Low 88 |
| Bot matches of 12, one per mode, 5 minutes | TDM 64 to 55, King of the Hill 114 to 89, hill first taken after 4 s; no missing route |

The Deathmatch run was made before the last two doorways moved. It played to its end, but its first hit came after 0.4 seconds.

## What a player can't build today

Everything above works with today's pieces. **The one missing piece is a damask wallpaper**: the game's own red wallpaper has stripes.

Two more are nice to have. The pointed windows are built from stone blocks and a pane, and a finished window piece would be neater. The gallery has an iron rail under a wooden handrail because there is no wooden balustrade.

## Weak points, seen or measured

- The floor is still too orange, and its planks are large and worn for a fine house.
- The trapdoor shows a pale frame round each of its four squares. That warns players, but it gives the trap away.
- A stone frame hangs under the study's ceiling, and the doorways show bare stone.
- From outside the house looks flat: the hip roof can't be seen from the ground.
- There is no portrait over the fire yet, and the cellar is dark away from its lamp.
- The view across the upper floor is 3 m over the limit; a tall bookcase can end it.
- Bots hang for a moment at scattered corners and doorways: 28 times in the TDM match, 11 in King of the Hill.
- With the bookcase shut, a bot sent to the very top of the stone stair would walk to the closed bookcase. No bot did so in the matches.
- The upper southeast room has two doorways, but both lead into the south room.
- MapMaker notes a 42 cm step at one doorway next to the cellar. The bots' ways go through; no player has walked it.

Not tested: a real player, fighters in candlelight on Low, frame time on a real machine, import into MapMaker, two views on one screen.

## Make the map again

This needs main's code (made and checked on 59781be18; this branch's own code is older and stops at the settling step). Copy this folder to the same place in a checkout of main, then run there: `PLAY=setup.json node --experimental-transform-types --no-warnings make.ts steps.json map.json`
