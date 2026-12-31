# REPULSION-ONLOOKER, and fires that only follow player 1

31 December 2026. d6660a5718 with the scope glint patch (touches neither). Medium.

## The cannon: nothing is missing

**Corrected.** This page first said the onlooker gets none of the cannon's floor dust although that floor is in their view. It wasn't in their view.
The dust lay nearer than the shooter's feet, just below their half of the screen (`today.jpg`). Looking down, or from behind the shooter, the
onlooker sees the same dust as the shooter. So a level look from 2.7 m off shows little of the shot because the dust is low and near: a matter of taste.
Nothing built.

## Found on the way: player 2 may not see a fire beside them

`view.ts` gives the fires player 1's camera only (`this.fires.update(this.camera.globalPosition)`), and nothing farther than 70 m from it is
drawn. `fire-far.jpg`, sandgate, a burning patch and a plume of smoke 5 m from player 2:

| Player 1 | Flames drawn | Puffs drawn |
|---|---|---|
| 5 m from it | 30 | 11 |
| 85 m from it | 0 | 0 |

In the second case neither player's picture has them, though player 2 stands beside the fire. The call dates from 5 December.
