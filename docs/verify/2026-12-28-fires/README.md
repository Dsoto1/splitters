# Fires burn with their real flame alone (28 December 2026)

FIRE-PAINTED. A torch, camp fire or fire bowl has a painted flame in its model, for Low. On Medium and High the game's own flame burns there
and the painted one gives way to it (`game/propFlames.ts`). Since still props are merged with their neighbours (23 November) the painted
flame was part of the merged mesh, where nothing could hide it: stiff spikes stood in the living flame, 167 fire pieces on 21 maps.

Now those parts stay out of the merge (`PropBatches.add(…, leave)`) and hang under the piece as an instance of their own, which casts no
shadow and gives way as before. On Low nothing changes: the painted flame is all there is.

`cinder-foundry-medium.jpg`: Cinder Foundry on Medium, two places, before and after (the flames are two different moments: they move). The
same was looked at in a second map with four fire bowls in view: no spikes left.

Test: `packages/client/test/propFlames.test.ts` (red without the change). Cost: one draw for each kind of fire piece in view that still
shows its painted flame, none for the others.
