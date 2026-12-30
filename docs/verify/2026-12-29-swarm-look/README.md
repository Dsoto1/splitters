# Swarm Launcher look: today and new (29 Dec 2026)

Branch `wip/swarm-look`. The page's clock frozen and stepped by 1/60 s; "today" is the same build with `?perfoff=swarmlook`. Mercy Ward, the bend on St. Jasper's grass. Drawing only.

- `sheet.jpg` (second round): in flight; bending to a target; your volley at ticks 1, 2, 3 and 5; another player's volley up close; Reduce flashing; Low. Today above, new below. They are separate shots, so moment and camera differ a little.
- `bamboo-unchanged.jpg`: the Bamboo Rockets, above with the new look off, below with it on: the same yellow exhaust and flash; the new effect draws nothing for them.

Changed since the first round (lead's review): flames and trails fade to nothing at every edge; the tubes' flames are half as long and lean 10 degrees at most (tested), with a full glow at each tube; nothing reaches the crosshair. Found on the way: a rocket is drawn leaving the muzzle and eases onto its path, and its flame stood on the path ahead of it; now it is behind the rocket as drawn.

In first person the launcher hides the tubes themselves: what shows is the glow round its front edge. The blast at an impact is shared with other weapons and unchanged; the few sparks added are hard to see beside it.

`low-glow.jpg`: your own volley on Low at ticks 1 and 2, as on the sheet (a flat yellow disc), as it is now, and High. Low has no sparks at an impact any more (flames only), High three a rocket instead of five; the sheet was taken before both.

## What it costs

St. Jasper's, 64 in Capture the Flag, Chaos; six launchers 5 to 8 m ahead fire together every 1.3 s (24 rockets a volley). One page; looks take turns of 2.6 s, each look twice a round so that a look is also compared with itself (A/A); 20 rounds. The drawing calls are left out (drawn in software here they would drown the rest), so this is script time, not a graphics card's. Reduce flashing off, three sparks a rocket. Medians in ms a picture, 95 % range in brackets.

| | High | Low |
|---|---|---|
| today | 21.3 / 22.2 | 15.0 / 15.3 |
| new | 22.5 / 21.9 | 15.5 / 15.5 |
| new - today | -0.08 [-1.50, 2.29] | 0.66 [-0.26, 1.01] |
| today - today | -0.15 [-1.80, 2.15] | 0.38 [-0.40, 1.25] |
| new - new | -1.22 [-2.25, 1.30] | 0.00 [-0.80, 0.58] |
| p95 today / new | 43.5, 40.4 / 38.7, 38.3 | 25.6, 25.1 / 24.9, 25.1 |
| draws today / new | 338, 317 / 313, 310 | 233, 231 / 228, 228 |

Meshes, materials and shadow redraws are the same in both looks. On Low the render part alone was 0.40 [0.05, 0.59] up, and the sparks were the one difference in the scene (10 to 20 more meshes in the picture); they have gone from Low since, not measured again. The effect's own code takes 0.06 to 0.1 ms a picture. No shader is built in play.

A first run of 8 rounds had shown the new look about 2 ms (script) and 1.7 ms (render) dearer on High. It did not come back in three later runs (-0.9, +0.1, -0.1 at the median), where one round of the same look against itself differs by up to 7 ms, once by 42; I take the first figure for such noise. Single stalls of 0.3 to 1.9 s, about every two seconds late in the High runs, come with every look, today's included.

A real graphics card has not been measured.

## Reduce flashing

Moment `swarm` (flicker check: `flashing3`, and two views in `flashingSplit`): two volleys in 2 s at bots 6 m off at night. Setting on and off, one view and two: 0 flashes a second, no red flash; biggest change over a quarter of the screen 0.008 on, 0.019 off.
