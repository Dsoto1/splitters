# The Swarm Launcher in your own hands (30 Dec 2026)

Branch `wip/swarm-held-2`, on round h (`wip/swarm-look` and main). Drawing only: `game/swarmHeld.ts`, one call in `updateViewmodel`. `?perfoff=swarmlook` turns it off.

Pictures: Mercy Ward, the page's clock stepped by 1/60 s, the lights close up below. `strip.jpg` High, `low.jpg` Low, `reduce-flashing.jpg` High with Reduce flashing on ("empty" is 0.2 s after the last volley: its light is still going out).

- **Lights:** the model's four stacked lights, one for each volley in the gun. The topmost goes out first, over 0.2 s (0.5 s with Reduce flashing), and the reload fills them from the lowest, by the reload's own ticks; broken off, they go back to what is loaded. A gun taken up again and a new life show the true count from the first picture. The round lights under the barrel are not part of it and stay lit. Dark covers over the spent ones: one mesh and one material a seat, kept when the gun is dropped and gone with the seat; nothing drawn with a full gun; colours go to the card only when a light changes.
- **Split screen:** each player's own count.
- **Kick:** back 56 mm at most (before: 40), up 5.4 degrees (4.6), at rest after 0.3 s (0.17); the first picture of a shot is as before. Less while aiming. The gun alone moves, not the camera. (Measured on the branch this came from, `wip/swarm-held`; the code of the kick is the same.)
- **Flicker**, the moment `swarm` with the lights and the kick in, one view (`flashing3`) and two (`flashingSplit`): 0 flashes a second with Reduce flashing on and off, no red.
- **Cost**, two views on High, both launchers with three lights out, standing still, 16 rounds, the drawing calls left out: one draw more a view (355 to 357 a picture); script time on less off 0.00 ms [-0.10, 0.10], the same as either against itself ([-0.20, 0.10], [-0.40, 0.20]). No real graphics card measured.
