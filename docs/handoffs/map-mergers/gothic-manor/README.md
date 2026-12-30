# Gothic manor, step 2: the look, before furniture

30 December 2026. A private preview for MERGER-FIVE (handoff 79b9ef7ca). Nothing in `maps/` is touched, no format number. The map is made from a blank one with 1,426 of MapMaker's own steps (`steps.json`), plus the things and rules a map maker sets by hand (`setup.json`). It uses two new kit pieces that aren't on main yet: a pointed window and a wooden balustrade ([PIECES.md](PIECES.md)).

## The library

![Library towards the windows and towards the fire, left High, right Low](library.jpg)

Left High, right Low, from a software renderer. Two soldiers in dark clothes stand in every picture. In the upper pair one is beside the carpet and one under the gallery by the windows. In the lower pair one is at the fire and one under the gallery on the right.

## Study and front

![Study and front from the gate, left High, right Low](study-front.jpg)

## Other places, all on High

![South room upstairs, gallery, wine cellar, house from the walk](other-rooms.jpg)

## What changed

| Asked for | Now |
|---|---|
| No cobblestone above the cellar | Dark panelling to 1.15 m, red wall above, door frames 0.84 m deep. Rough stone only in the cellar, crypt and stone stair |
| Dark, narrow, even floor | Oak Beam planks, darkened: the narrowest even boards in the palette. The knots still show close up |
| Night and storm | Night sky, rain, 14 candle sconces. High shows the rain, Low doesn't |
| Trapdoor without pale lines | A red rug covers the four squares and goes down with them |
| Front | Steep slate roof, two gabled bays, a gable over the three pointed windows, chimneys, lit windows, steps, walk, hedges and gate |
| Stair and posts | Stair closed with panelling, posts of one timber |
| Upstairs view of 43 m | 39 m, with two more tall bookcases |
| Deathmatch starts | 16 of their own over all floors and outside, none in sight of another, none within 12 m walking |

## The plan

![Floor plan of the three levels](plan.png)

- **The trap:** lever 1 sounds a buzzer, shows a message and makes the study's lamp blink once a second. After 3 seconds a floor of 8 × 8 m drops into the wine cellar. It comes back after 20 seconds.
- **The way out:** the bookcase opens with the floor and stays open until the floor is back. The kitchen stair and the chapel stair are always open.
- **The bookcase alone:** a sconce in the study and a lever at the top of the stair each open it for 10 seconds.

## Measured on this map

| Check | Result |
|---|---|
| Ways between 24 places: at the start, bookcase shut, floor gone, floor back | every place reaches every other, each time |
| Longest view | indoors: ground 40 m, upper 39 m, cellar 33 m; outdoors in the west 46 m |
| Draws in the four pictures, two soldiers in view | High 95 to 127, Low 59 to 93 |
| Bot matches of 12, one per mode, 5 minutes | Team Deathmatch 61 to 55, Deathmatch 123 kills, King of the Hill 149 to 97 |
| First hit | Team Deathmatch 7.3 s, Deathmatch 1.4 s (0.4 s before), King of the Hill 1.4 s |
| Bots held up for a moment | 43, 36 and 12 times; two bots in Team Deathmatch found no way once |
| Built again from this folder | the same map |

## Weak points, seen or measured

- **The soldier in the dark is hard to see.** Under the gallery, 22 to 26 m away, only his outline against the red wall shows, on High as on Low. Against the dark panelling he nearly disappears.
- The candle light is reddish brown, not golden. The night sky's colour grade cools every lamp, and a map can't change it. The dusk sky is warmer but shows a violet evening.
- The sconces glow, but light the wall behind them only weakly.
- The floor is close to black away from the lamps.
- White window frames upstairs and on the bays look too bright and too modern for this house.
- One lamp shows as a white spot in the middle pointed window.
- The rooms are empty: no books on the library's walls and no portrait yet.
- King of the Hill's first hit comes early, and I haven't found out why.
- With the bookcase shut, a bot sent to the very top of the stone stair would walk to the closed bookcase.
- MapMaker notes a 42 cm step at one doorway next to the cellar.

Not tested: a real player, frame time on a real machine, import into MapMaker, two views on one screen, a full match's draws.

## What a player can't build today

- **A chandelier that falls and hurts.** The only falling thing that hurts is the crusher, and it looks like a frame or like boulders. The missing piece is a chandelier look for the crusher. Nothing is built for it.
- **A damask wallpaper.** The plain red wall stands in for it.

## Make the map again

This needs main's code (made and checked on 59781be18) with `pieces.patch` applied, as [PIECES.md](PIECES.md) says. Copy this folder to the same place in that checkout, then run there: `PLAY=setup.json node --experimental-transform-types --no-warnings make.ts steps.json map.json`
