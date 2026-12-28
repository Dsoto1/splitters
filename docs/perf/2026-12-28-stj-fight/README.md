# STJ-FIGHT: the fight's part of 45 FPS on St. Jasper's

Branch `wip/stj-fight` (6bb90a89b) off main d9d3b17a5. Every time here is from software drawing in a test browser: it says what makes a picture long, not how long it is on a player's machine.

## Step 1: comparing High's passes
Pause → Settings → Advanced: performance → **Compare graphics passes** (button.png). Close the menu and stand still for about 90 s; a file is saved. `node tools/perf/compare.mjs <file>` prints it. Six turns of 1.25 s for each part; with Reduce flashing on (the default) four of 1.7 s. Opening the menu, resizing the window or leaving stops it and puts everything back.

A whole run by the button (64 fighters, Chaos, High, 640×320, turns lengthened to 9 s because software draws a picture in 1.4 s): printout.txt. Afterwards every pass was in its old place, the shadow map as before, no graphics error. In this run ambient occlusion and the combat effects could not be told apart from nothing; the report says so.

## The hitch when heat haze starts or ends
Putting a screen pass on or taking it off made Babylon ask every material again (883 on this map). The picture after it: 60 to 197 ms before, 22 to 53 with the mend (usual ones 21 to 49). Pictures with the haze on and off are the same pixel for pixel. In the owner's recording of 02:41, 21 pictures have 28 to 55 ms of scene work, nearly all at the edges of seconds with haze: it names the two scene peaks at 31 and 39 s. Only a new recording can show the gain there. Off with `?perfoff=quietpass`.

## What makes pictures long in a Chaos fight (step 2's list)
Two starts, 63 bots, High, 75 s, draw calls left out, profiler on (so all times are too long; compare them only with each other). Pictures over 50 ms: 189 of 2,360 and 270 of 2,247. Time inside those pictures, ms:

| Cause | start 1: pictures, sum, most | start 2 |
|---|---|---|
| Marks laid on surfaces (scorch, blood, burning ground) | 47, 672, 81 | 75, 1,200, 111 |
| of it: finding the triangles under them | 23, 211, 44 | 50, 375, 50 |
| Two hands on a pistol, third person | 57, 733, 79 | 68, 845, 48 |
| of it: measuring a character model's hand, its first pistol | 24, 327, 49 | 35, 395, 27 |
| Garbage collection | 44, 237, 15 | 72, 695, 180 |
| A new light: every surface asked again | none | 1, 33, 33 |

Garbage collection's 180 and 119 ms pictures (59 s, start 2) are software's; how long it takes on the owner's machine isn't known.
