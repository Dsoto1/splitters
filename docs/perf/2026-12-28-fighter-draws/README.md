# What a fighter costs in draws (St. Jasper's, 45 FPS)

Lane A, helper 3, 28 December 2026, for STJ-FRAMES. Counted first; what was changed after it is under "Done".

**In short:** a fighter in view is one draw, and everyone's guns together are 4 to 7. What costs are things nobody sees and things drawn one by one: **fallen bodies out of view (16 to 19 draws a picture)** and **marks on the ground (33 to 55)**.

## By character

All 195 characters a player can pick, built as the game builds them: **each is one mesh with one material, near and far, so one draw.** None has a second material, a separate head or a see-through part. A mean body has 11,990 triangles near and 2,994 from 18 m on. Only the NPC mannequin needs two draws (body and joints).

So no look can be made cheaper by joining parts. Drawing several different bodies in one go would need all their pictures in one texture and their bones in one buffer. That is a big step in lane B's files, and not worth a start before the two things above.

## In a fight

Two matches on 5cb4cb8e2 (St. Jasper's, 64 fighters, Chaos, capture the flag, High, 2400 x 1197), 40 and 60 pictures over one and a half and two minutes, running about and firing. Draw calls are counted, not made (`fighters.mjs.txt`). A mean picture, fight 1 / fight 2:

| | In the picture | Sun's shadow maps | Water's depth map | Sun's shafts |
|---|---|---|---|---|
| Living bodies (15.4 / 23.9 in view) | 15.3 / 23.9 | 1.7 / 2.3 | 0 | 0 |
| **Fallen bodies (6.5 / 12.4 in view)** | **25.7 / 28.6** | 0.1 / 0 | 0 | 0 |
| Guns in hands | 4.2 / 6.9 | 0 / 0.2 | 0 | 0 |
| Flags and their stands | 3.5 / 4.1 | 0.1 / 0.2 | 0 | 0 |
| Team markers over heads | 1.0 / 1.2 | 0 | 0.4 / 0.6 | 0 |
| Power-up glow on a body | 0 / 0.3 | 0 | 0 | 0 |
| Shield | none was carried | | | |
| Shots in flight | 5.8 / 12.3 | 6.3 / 6.9 | 0 | 0 |
| Sheep grenades, thrown and lying as pickups | 7.6 / 3.7 | 0.1 / 0.1 | 0 | 0 |
| Pickups | 6.6 / 10.0 | 0 / 2.8 | 0.3 / 0.5 | 0 |
| **Marks on the ground (scorch, blood, goo, oil)** | **32.5 / 55.3** | 0 | 0 | 0 |
| Particles, debris, bullet holes | 63.3 / 68.9 | 1.1 / 0.8 | 0 | 0.4 / 0.5 |
| Own hands and gun | 5.9 / 2.4 | 1.0 / 1.0 | 0 | 0 |
| Screen passes | 13 / 13 | | | |
| The map and the rest | 128 / 150 | 12.5 / 15.4 | 3.6 / 4.2 | 4.5 / 5.7 |
| **All** | **345 / 423** | | | |

What burns or freezes on a fighter is drawn with the particles and couldn't be told apart. There are no name plates in the picture itself.

## Done: fallen bodies nobody sees (`?perfoff=corpsecull`)

Each camera now asks about the fallen as it does about the living, by a room round the pelvis, where physics has the body in this picture (fallenBodies.ts). It reaches as far as the body is tall, or its arms are wide, plus 0.4 m. Worked out for all 195 characters and the mannequin with every joint free to turn any way, no point of their skin gets out of it; the closest stays half a metre inside. A wall that hides the whole room counts too. A body being laid down (three pictures) and creatures are drawn as ever; shadows, the water's depth and the sun's shafts keep their lists.

The same fight as above on the next round (118d70a6cc with this step), seed 2, 40 pictures each, about 26 bodies lying about:

| | Off | On |
|---|---|---|
| Fallen bodies in the picture | 25.8 draws, 77,300 triangles | 1.2 draws, 3,500 |

(8 to 9 of them were ahead of the camera, most of those behind a wall. Two runs of a fight are never the same fight, so the pictures' whole draws, 338 and 318, are only a hint.)

**The same moment with and without it**, clock and wind held, 14 moments of a drawn Chaos fight with 32 bodies about, drawn in turn: with, without, with, without (`same.mjs.txt`). In the middle, half out over the left and the right edge, just past them, beside and behind. In 11 not one point differs, in either pair. In 3 one single point differs by 1 to 3 of 255 in the first pair and none in the second. In 1 the scene itself didn't come to rest (78 points without any change of ours).

![Eight of the moments: all bodies drawn, and only those that can be seen](fallen.jpg)

## Done: sheep grenades nobody sees (`?perfoff=sheepbounds`)

A sheep, thrown or held out as a pickup, gets the same question by a room round its middle (`layThing`), a quarter wider than it is plus 0.4 m; a test walks the real one through its steps at three sizes and looks at every point. In the fight (seed 1, 40 pictures, on against off): 6.9 draws and 63,600 triangles a picture before, 2.4 and 22,200 now.

The same moment with and without, 14 moments with 4 to 10 sheep about, two pictures each way because a few scenes change from one picture to the next by themselves: 13 equal to the point; in 1 the same 24 points change without our step too.

![Sheep in the middle and half out of the picture: all drawn, and only those that can be seen](sheep.jpg)

Left as they are: a lighter model for the sheep, and one draw for the ones held out as pickups. That needs its skin baked into a still model and one more shader ready before the match.

## Done: a flag and its stand in two draws (`?perfoff=flagparts`)

Six parts were six meshes in six materials. Now cloth and stripe are one mesh, and pole, tip, plate and ring another while the flag is home; away from home the stand and the pole are apart: three draws. Each corner carries its part's colour and glow (partColors.ts), and the shader takes both where it took the material's own. The engine's own corner colours don't do: it caps the light before it puts them on, and leaves the glow out.

In the fight (seed 1, 40 pictures each), in the pictures with a flag in view: 6.7 draws before, 2.9 now; a mean over all pictures of 3.3 and 1.9. MapMaker's flags are the same.

The same moment with the old and the new flags in the same place, 16 moments each on High and on Low, at home, carried and fallen, from 3 to 22 m: equal, but for 1 to 8 single points off by 1 of 255 and, in two moments, one or two points on the edge of the cloth. The one new shader is built 12 to 17 s before the loading screen ends, none after it (`late.mjs.txt`).

![Flags at home and fallen: six draws each, and two or three](flags.jpg)

## Done: shots cast a shadow near you alone (`?perfoff=shotshadows`)

Rockets, grenades and cubes are copies of a model, and a shadow map draws all copies of a model or none, in each of its three squares. So one shot anywhere within 180 m put all of its kind into all three. Guns in hands and pickups, as big, already cast only within 20 m of you (out again past 24: `castSmall`); shots do now too, all but the sheep and the vortex. On High the farthest square begins 21.6 m ahead, with a point of 27 cm; the nearer ones have 1.7 and 5 cm. Our own rule leaves single things under six points out of a square anyway: there, everything under 1.6 m.

In the fight (seeds 1 and 2, 30 pictures each): 6.1 and 3.3 draws a picture in the sun's maps before, 0 and 0.1 now, 33,000 and 30,000 triangles less.

The same moment with and without, 40 moments of running through the fight on High: in the 29 where the scene stood still, not one point differs. The worst case, made on purpose, one of each kind in a row half a metre over sunlit grass, 21, 24.5, 28, 34 and 45 m ahead, twice: eight equal, one with 3 points off by 2 of 255, one with 31 points off, 12 of them by more than 8 (27 at the most; 800 x 450). That one, enlarged:

![Shots 21 m off over grass: their shadow everywhere, and near you only](shots.jpg)

No lighter model for the shadows that stay: within 24 m there are hardly any.

## What comes one by one, or for nothing

1. **Fallen bodies are drawn in every picture, in view or not.** Up to 32 lie about, and all were drawn, also in the 26 of 40 and 30 of 60 pictures that had none in view: 19 and 16 draws, 58,000 and 49,000 skinned triangles a picture for nothing, and for each player's view on a split screen. The view asks each camera about the living only (meshSelection.ts `BodyCull`; view.ts "Not ragdolls or bodies falling dead"), and a body's meshes skip the bounds test. Done, see above.
2. **Every mark on the ground is a mesh and a draw of its own:** scorch 14 / 34, goo and oil 14.5 / 13, blood 4 / 8.5, of 14 (blood) to 173 (scorch) triangles on average. Marks of one look share their picture and could lie in one mesh a look. In a third fight, 40 pictures of seed 1, they alone were 134 draws a picture, and one picture had 1,070 draws in all. Not free: they spread in, dry and fade one at a time, and scorch lies over blood in the order they came (splatDecals.ts, lane B).
3. **The sheep grenade** (done, see above) has 9,243 triangles, no lighter level, and is drawn whichever way one looks. In fight 1 four pickups held it: 4 draws and 37,000 triangles in every picture. The skinned bodies in flight (3.6 / 3.7 draws) are the same sheep, thrown. A bounds test would leave most of them out; drawing the ones in view as one needs them in one pose, since each moves on its own skeleton.
4. **Shots cast shadows at full detail** (done, see above): micro rockets, rockets and inverter cubes, 6 to 7 draws and 45,000 to 72,000 triangles in the shadow maps, for specks.
5. **Nails** are a draw each (4.6 in fight 2) and all alike.
6. **A flag and its stand** (done, see above) were six draws: cloth, stripe, pole, tip, ring, plate.
7. **Team markers** are drawn into the water's depth map, which has no use for them.

Guns of one kind, team markers of one colour and pickups are drawn together already.

**Not tried:** a real graphics card; other maps; Medium and Low; how long any of it takes.
