# WARM-REST: the programs still built in the middle of a match

Perf session, 23 Dec 2026, 00:25 UTC, last added to 09:30. Branch `wip/fix-warm-rest` from main 1b88e1e70. **Software drawing** throughout;
nothing here is a forecast for a real graphics card.

## The answer

| St. Jasper's, High, software | Main 1b88e1e70 | The branch |
|---|---:|---:|
| Programs built after the warm-up, the fixed route with 63 bots, twice | 8 and 7 | 2 and 0 |
| Programs built when the pool first shows, three loads | 4, 6, 4 | 0, 0, 0 |
| Page opened to playing and warmed, three loads, s | 119.5, 115.1, 116.9 | 119.9, 116.5, 118.3 |
| Pictures on the graphics card after the warm-up | 500, 627.4 MiB | 500, 627.4 MiB |

So the loading gate takes 0.4 to 1.4 s longer here, on about 117 s; load to load it already differs by 4 s.

The two programs left in one run are neither of the four below: the orange ring under a weapon dropped by a fallen player,
the first of the match (PICKUP-FIRST-DRAW, filed, nothing built). v0.11.0 had it too. Reproduced since, below.

## What was missing, and the cure

- **The still water's mirror, six programs.** It is drawn only while its water is in view, so a match that began with
  none in view built them all when the water first showed. The warm-up now draws the mirror whatever the view.
  - Only on High, for still water big enough to have a mirror (about 64 m² and up). Rivers have none.
  - Medium has no mirror: nothing built at the water (one load).
  - Two players on one screen: no view shows the mirror, so it isn't drawn or warmed. Nothing built at the water on
    either build (one load each; 483 pictures, 719.8 MiB on both). **Left as it is:** if the second player leaves in the
    middle of the match, the mirror's programs are built when the water next shows.
- **A bullet hole on a wooden prop.** Its first frame did not catch shadows, which is another program. It now does from
  the moment it is made, and so does the warm-up's sample.
- **A scorch mark's glow.** The warm-up built another variant of it. It now draws the glow as the first fire makes it.
- **A vehicle's blast ring.** Stretched as it grows, it draws with a program of its own. It is now warmed stretched.
  Looked at in a browser at 01:49 UTC (`ring.jpg`, St. Jasper's, High, the branch only): drawn as it should be, and the
  first blast after the warm-up built no program (8 frames in 9 s, software). `boomRing` is the only ring a vehicle's
  blast makes, so "the vehicle's ring" is this mesh.

## A fresh bullet hole, first frame

`holes.jpg`: 1st, 3rd and 10th frame, on main and with the change, in the sun and in the shade. In the sun nothing
differs. In the shade main's first frame is a little too pale round the rim (up to 10 of 255 levels) in one place of
three and the same in the second; in the third, on both builds, something thin and blue close to the camera crosses some
of the frames (not looked into), so that place is left out. With the change that place's first frame looks like its third. The turn and size
of each hole are random, so compare along a row, not down a column.

## A match left before the warm-up is over (LEFT-EARLY-TEXTURES)

MapMaker's Test, High, 8 bots, three Tests a run, software. Pictures on the graphics card back in MapMaker:

| | Before any Test | After Test 1 | After 2 | After 3 | Left behind by Test 1, by name |
|---|---:|---:|---:|---:|---:|
| Maple Court, left early, no cure | 136 | 136 | 145 | 145 | 9 |
| Iron Maw, left early, no cure | 200 | 200 | 208 | 208 | 8 |
| Maple Court, left early, with the cure | 136 | 136 | 136 | 136 | 0 |
| Iron Maw, left early, with the cure | 200 | 200 | 200 | 200 | 0 |
| Maple Court, left after the warm-up, with the cure | 136 | 136 | 136 | 136 | 0 |

- "No cure" is this branch before a74e935c9, not main. One of the 9 and one of the 8 (1 x 1) is this branch's own; main
  would leave 8 and 7, as the lead counted.
- All were made by the warm-up: six of the splats (128 x 128), the smoke's (64 x 64), the 1 x 1, and on Maple Court the
  glass's cracks (128 x 128): that is the eighth on maps with glass.
- They are made after the match is left, so the count shows them one Test later. In these runs only the first Test left
  any that were counted; the lead's runs lost some every time. What the third Test left was not listed.
- One run of each. Memory for these pictures: about 0.6 MB a time.
- One more picture a match, warmed or not, is let go by the game but still held: see the next part.

## The one picture held after every match (MM-TEST-TEXTURE), named

Main 0405fcfc8, Maple Court, a heap snapshot after two visits, software:

- **What:** the clouds' shade on the ground, `cloud_shade` (256 x 256, `cloudLayer.ts`), one for each match and one for the
  menu's own scene. The snapshot gives the size and the holder; the name is by reading: the game makes no other of that kind.
- **Who holds it:** the engine's list of render targets (`_renderTargetWrapperCache`). Babylon 9.32's
  `ProceduralTexture.dispose()` lets go of the picture but not of its render target, so that one stays in the list. In a
  small test an ordinary `RenderTargetTexture` leaves the list when disposed; the procedural one stays, also after its scene
  is disposed.
- **Cost:** 0.26 MB a match until the page is closed. The probe counts it as deleted, but its framebuffer isn't, and by
  WebGL's rules a picture attached to one stays on the card. Not measured.
- **Cure, built (`wip/fix-cloud-shade` 6cc0c60fd, from main 10138c591):** `cloudLayer.ts` frees the shade's render target
  first. In a browser, Maple Court left early three times in one page (04:01 UTC, software): **0 held at the menu before
  and after every match**; main held 1 at the menu and 2 after the first match.

## The ring under a waiting gun (RING-UNDER-FLOOR)

`wip/fix-warm-rest` d9e770523: the ring sits 5 cm higher (-0.45, as the discs'), so it clears the floor at the bottom of the
bob. The test puts every item's ring there: before, 90 failed, all weapons; now none.

`bob-ring.jpg`: Canyon, High, a rifle held at the bottom of its bob, main 0405fcfc8 left, the branch right (`bob-look.mjs`).
On the gravel the yellow disc is gone before and there after. On the dark plate it is hidden in both: this rifle is placed
across the plate's edge, at the gravel's height, and the plate stands higher. That is the placement, not the ring.

## The first weapon a fallen player drops (PICKUP-FIRST-DRAW), reproduced

`drop.mjs`: main 0405fcfc8, St. Jasper's, High, one bot, software; dropped weapons put 3 m in front of the player after the
warm-up, 14 frames followed each time. Nobody fell: the drops were handed to the view.

| Dropped, in this order | Programs built | First frame | From the second frame |
|---|---|---|---|
| Sniper rifle, the first of the match | 2: one in the first frame, one in the second | The ring; the gun not yet | Ring and gun |
| Sniper rifle again | 0 | The ring; the gun not yet | Ring and gun |
| Railgun | 0 | The ring; the gun not yet | Ring and gun |

- **First of the match only:** the two programs are the ring's (without, then with shadows on it). No later drop built any.
- **Nothing goes missing because of them.** The gun comes one frame after its ring at every drop, first or not.
- **Cost:** the two frames were no longer than the others here (about 0.65 s each, software); a real card was not measured.
- **Cure, built (`wip/fix-warm-rest` 93a787f5e):** a pickup's shapes catch shadows from the moment they are made, and the
  warm-up draws the ring. The same script twice on it: **0 programs at the first drop**, and none at the later ones.
- **The look is the same:** `drop-ring.jpg`, the 2nd and 16th frame after the drop, main above, the branch below. What
  differs is the grass, which sways, and the held gun's bob. The bright disc is the ring with its glow.
- **Loading time: no difference shown.** Page opened to playing and warmed on St. Jasper's, High, three loads each taken in
  turn, the same map file on both, software: before the ring (a0dc8f381) 131.8, 120.3 and 118.7 s; with it (d9e770523) 131.4,
  118.8 and 120.2 s. Load to load it differs by 13 s. The same 500 pictures.
- **Beside the point, on both builds:** an ammo box handed to the view the same way builds one program of its own. Fallen
  players drop weapons only, so play doesn't meet it.

## The joined round beside main (LANE-B-NEXT-5, on main since 07:09 UTC)

074c5b079 (the round) and 124adc786 (main before it), High, software, the current St. Jasper's file, so not to be laid beside
the first table.

| | Main before | The round |
|---|---|---|
| Programs after the warm-up, the route, twice | 2 and 1 | 2 and 1 |
| Which | A burning patch's glow, a bullet hole on wood; a bullet hole on metal | The cover wall's body and glass; a rocket's flame |
| Five MapMaker Tests on Maple Court, pictures on the card | 136 each time | 136 each time |
| Pictures off the card but held, after each Test | 1, 2, 3, 4, 5 | 0 each time |
| Thrown-away nodes | 17 each time | 7 each time |
| Script heap, round 2 to 5 | +7.1 MB | +6.3 MB |

- **The count of programs is the same, so this doesn't show the gain;** what they are does. Main's three are kinds the round
  warms, and none of them came in the round's runs. The round's three are kinds nobody warms yet (WARM-COVER-WALL).
- The heap's small climb is on both, so the round doesn't cause it. What it is wasn't looked for.
- A set piece moved on St. Jasper's, three rounds left cold: 5 thrown-away nodes after rounds 1 and 3 (round 2 was read while the
  match just left was still being let go), 0 pictures held.

## A planted shield and a rocket's flame (WARM-COVER-WALL)

`wip/fix-warm-stretched` 80e573f0d beside main 04b5b43ac, St. Jasper's, High, 12 bots, software, three loads each taken in turn.
The planted shield's model, stretched, and a rocket were put before the player after the warm-up; nobody planted or fired them.

| | Main | The branch |
|---|---|---|
| Programs built at the first shield | 2, 2, 2 | 0, 0, 0 |
| Programs built at the first rocket | 0, 1, 1 | 0, 0, 0 |
| Page to playing and warmed, s | 134.1, 145.6, 128.5 | 153.9, 140.8, 122.6 |

Whole loads differ too much to show a small cost, so what the branch adds was timed by itself (`warmcost.mjs`, the branch's
build, three more loads):

| Added to the warm-up, ms | Load 1 | Load 2 | Load 3 |
|---|---:|---:|---:|
| The flame's program | 17 | 35 | 35 |
| The shield's two programs, body and glass | not told apart | 57 and 55 | 41 and 46 |
| The whole warm-up | 81,400 | 81,584 | 79,912 |

- **About 0.12 to 0.15 s in 80 s (two loads).** The stretched copy itself takes 2 to 7 ms to make and its draws under 1 ms.
- In load 1 the shield's two programs were built beside other work and were ready 4.2 s after they were asked for; the engine's own
  call doesn't show their cost there. That load's warm-up was no longer than the others.
- Why the rocket built nothing in main's first load wasn't looked into.

## Tools

`ring.mjs` (the blast ring), `drop.mjs` (the dropped weapon). `probe-names.patch` names what a round leaves behind; it goes on `tools/perf/memory-probe.mjs`
of `wip/fix-memory-probe`.


`gate.mjs` (loads, memory, the pool), `hole-first.mjs` (the pictures), and `../2026-12-22-jasper-chrome/route.mjs`.
