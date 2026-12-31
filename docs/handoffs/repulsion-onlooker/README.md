# REPULSION-ONLOOKER: how it looks today

31 December 2026. Two players on one screen, Medium, first person, the arena map, d6660a5718 with the scope glint patch (which doesn't touch
this gun). Nothing built. `today.jpg`: one shot, seen by the shooter and by a player 2.7 m off to the side.

- The shooter sees a puff of pale dust along the floor, for about a quarter of a second.
- The onlooker sees **none of that dust**. The floor in front of the shooter is in their view and doesn't change.
- What the onlooker does see: the gun's small kick, and a dull grey puff with a mark where the shot meets the wall beside them. With no wall near,
  that would be missing too.

So one effect meant for everyone (`view.ts` `forceWave` → `fires.drift`) shows in one view and not in the other. That is a difference
I can't explain from the picture. I haven't looked for the cause.

The shot needs the trigger held for 15 ticks: `pictures.mjs` lets go after 3 frames unless `HOLD` is set, and then the gun never fires.
Not pictured: other distances, third person, Low, High, one player alone, online.
