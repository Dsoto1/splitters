# Extended magazines of four rifles: is the stretch seen in play?

1 January 2027, main 65de1fcc9 with the planted shield on top. **No: leave them as they are. Nothing was changed.**

Battle Rifle, Burst Rifle, Desert Carbine and Assault Rifle draw their own magazine 1.47 to 1.59 times as long when the extended one is fitted. I looked at all four, normal beside extended, High and Low, in a real offline match (software drawing).

| Where | What one sees |
|---|---|
| In your hands, at rest | The magazine hangs behind the arm and the grip; longer, its surface looks the same |
| In your hands, the new magazine held under the gun | You look at its top end; hardly any difference |
| Another player, 3 m | A longer magazine, no distortion |
| From the side, close up (`close.jpg`, the sight sheet, not play) | Here it can be found: the Battle Rifle's floor plate is taller and its slanting line steeper; the other three end at a steeper angle, and the Assault Rifle's curve is a little flatter |

The reason is that the ribs run along the magazine, so pulling it longer leaves their width and spacing alone.

## If it is wanted for the Armory's close view
Only the floor plate would need to keep its height: in `stretchMagazine` (packages/client/src/game/attachments.ts, the line `p.y = s.y + (p.y - s.y) * s.k`) points in the lowest part would move down by one fixed step and only those above be stretched. It costs no triangles and no bytes. That file is lane A's; it was not edited or tried.

## Pictures
- `magazines-high.jpg`, `magazines-low.jpg`: cut from 1280 x 720 pictures and enlarged, the other player's about four times.
- `shot.mjs` took them. It holds the reload at one point, and puts the guns in the hands directly, so the number of rounds on screen is the normal magazine's. In the Battle Rifle's pictures the scope is missing beside the normal magazine and there beside the extended one: that differs by when the picture was taken, not by the magazine (not looked into).
- Not proven: a real graphics card, the reload in motion at full speed, the Armory itself, and which copy of each model (near or sharper) was loaded.
