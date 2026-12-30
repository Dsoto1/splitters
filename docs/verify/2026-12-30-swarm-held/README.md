# The Swarm Launcher in your own hands (30 Dec 2026)

Branch `wip/swarm-held`, on `wip/reload-join` (it lands with it or after it). Drawing only: `game/swarmHeld.ts`, one call in `updateViewmodel` after the reload's pose is set. `?perfoff=swarmlook` turns it off.

`strip.jpg`: Mercy Ward, High, the page's clock stepped by 1/60 s; below, the lights close up. ("Full again" is from the build before the topmost cover grew by 3.5 mm, in another place on the map; a full launcher draws no cover.)

- **Lights:** the model's own four, one for each volley in the gun. The topmost goes out first, over 0.2 s, and the reload fills them from the lowest, by the reload's own state; broken off, they go back to what is loaded. A gun taken up again and a new life show the true count from the first picture. Dark covers over the lights: one mesh, one material, nothing drawn with a full gun; colours go to the card only when a light changes. Reduce flashing: 0.5 s instead of 0.2.
- **Split screen:** each player's own count (both read right in one run, full to empty).
- **Kick:** back 56 mm at most (today 40), up 5.4 degrees (4.6), at rest after 0.3 s (0.17). The first picture of a shot is as today. Less while aiming. It moves the gun alone; the camera is not touched (it shakes from the blasts, by different amounts in any two runs, today's look too).

Not done yet: the flicker moment `swarm` with these lights (it is on `wip/swarm-look`; to be run once the two are joined), and the lines in docs/ARSENAL.md.
