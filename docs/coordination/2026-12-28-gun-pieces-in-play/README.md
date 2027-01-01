# The gun pieces in play: ATTACH-3's four open points, and LOW-GHOST-GUN (core-feel, 28 December 2026)

`wip/gun-pieces` 4dc763e21 · `wip/low-ghost-gun` 1abfaa6ca (one commit on main 32b34af7b, merged into the first). Everything of the pieces stays off for players.

## 1. A finish the first time
Made ready before the match, with the loadout. No finish shader is built in play when a painted gun is taken up or seen on another (Low and High).

## 2. A see-through player's gun
It keeps its finish: `see-through.jpg`, lower row. The first see-through player of a match still builds blended shaders in play: one frame of 236 ms against about 140 on Low, 767 and 925 against about 640 on High (software drawing here; read from the frames, not measured on its own). The pieces did not bring it (the branch before my commits did the same); not run on main. Left for later, as agreed.

## 3. The five guns with lenses of their own
480 pictures on the Arena map, all looked at: Blaster X-42, Laser Cutter, Desert Carbine, Twin Rifle and Nova 6, plain and in the five finishes, at the hip, aiming, firing and reloading, Low and High, one view and two. The lens stays clear in all; no page error. (Nova 6 hides the gun in its full scope while aiming, painted or not.) `lens-high-one-view.jpg` (hip, aim), `lens-high-two-views.jpg` (fire, reload).

## 4. Thirty swaps, then leaving
**One fault, cured (4dc763e21):** the finishes' shared pattern was kept with its scene in the module, so the last match with a painted gun stayed in memory until the next one. Each scene has its own now. The test fails without the cure.

| Low | script memory before the cure | after |
|---|---|---|
| Home after two plain matches | 124.7 MB | 124.8 MB |
| Home after 30 swaps | 205.2 MB, the match held | 133.8 MB, none held |
| Home after 30 swaps again | 209.4 MB, held | 134.8 MB, none held |
| Home after a plain match again | 205.1 MB, still held | 135.7 MB, none held |
| MapMaker after Test, no swaps, then 10 | 195.6, then 274.9 MB, held | 198.0, then 204.3 MB, none held |

Picture memory is the same with and without swaps, before and after: 12 pictures, 7.3 MB at Home; 76 in MapMaker. The 9 MB that the first swaps leave at Home don't grow with more (1 MB a match, as plain ones); what they are I haven't traced.

## LOW-GHOST-GUN
On main's own page, on Low, a player's gun isn't drawn at all while they are see-through, with the Phantom power-up and with Classes' cloak, in one view and two. Every weapon held in the hand has a metal map, so it is all of them; the one held thing without is the space shield, and it is drawn. The blended copy brought a blank copy of the one drawn reflection all guns share on Low; it never gets ready.

With the cure: drawn on Low, Medium and High, one view and two, Phantom and cloak, burst rifle (metal map) and space shield (none); solid again after; one shared reflection in the scene throughout, where main left up to two blank copies. The blended copy itself is kept with its material for the next time, as before, and goes with it.

Checks: the new test fails without the cure; `classes` and `flashing5` (the Phantom's moment) pass; on `wip/gun-pieces` 518 neighbouring tests in 43 files pass, types clean. No prepush and no check yet.

The pictures: Practice Range, a player at the start line, from 1.9 m beside them, by a camera set there for the picture.
