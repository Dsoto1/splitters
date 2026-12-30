# The Dyers' Landing 3

30 December 2026. Two new play files after version 2, which stays unchanged.

- **[dyers-landing-arena-3.json](dyers-landing-arena-3.json)**: "The Dyers’ Landing, arena 3 (private preview)", Team Deathmatch, Deathmatch, Capture the Flag.
- **[dyers-landing-walk-3.json](dyers-landing-walk-3.json)**: "The Dyers’ Landing, walk 3 (private preview)", Team Deathmatch, Deathmatch.

**Needs, before anyone opens them:**
- River Canoe and River Canoe with Cloth (`kit.rainforest.canoe`, `kit.rainforest.canoe_loaded`): sources on this branch, **not on `main` yet**.
- Dyed Cloth (`kit.hanging.cloth`), Temple Panel, Buttressed Root: on `main`. Map format 83.

**To play:** MapMaker, File, "Import file…", then ▶ PLAY TEST (its ▾ sets the bots; 11 make 6 against 6).

## The walk

![Painting, walk 2, walk 3](walk.jpg)

The loaded canoe takes the rowing boat's place at the post. Folded cloth hangs in the stall. Nothing else moved: same ground, river and starts, all 246 ways the same.

## The arena

![Arena 2, arena 3 on High, arena 3 on Low](arena.jpg)

*All pictures: software renderer, 1280 by 720, player height, the game's own field of view. The numbers are x and z. A draw is every draw of a frame, shadows included; both versions counted on one build.*

- **West water:** meets sand along the whole bank. It stood up to 0.75 m over the sand.
- **Canoes:** the loaded one floats over a slope of sand at the landing, the empty one lies on the bank. The two reed boats and one boulder in the water are gone.
- **Rocks:** the two by the paving are tan sandstone. The other big ones are bare grey, same size.
- **East shelter:** a log lay across the way out for bots. It moved 1.6 m. Before, 42 of 636 ways between starts and pickups were missing; now none, also after saving and opening again. Left alone at that start, bots got 12 m away in 11 of 11 tries, after 4 to 23 s. In three matches of 4 minutes bots walked in 5 times and out 5 times.
  In version 2 they got away in 11 of 11 tries too, without a planned way.
- **Cover:** along the bank 2,271 open lines against 2,240, over 40 m 111 against 115.
- **The same:** flags, pickups, boundary, the river's own depth and current. Two starts stand 6 and 7 cm higher, on the new sand.
- **Shallower:** only the strip of water under the loaded canoe, about 4 m wide.

**Both files** were imported, saved, played with 11 bots, closed and opened again: every piece in its place.

## The canoe

5.6 m long, two woods. Empty 35 KB, loaded 106 KB. A body jumps in and out; it can't walk in. The last picture above shows it on `jungle_steps`, a trial only; that map is unchanged.
On deep water it needs something under its middle, or it sinks to the bed when the map opens. The walk has a sunk timber there.

## Weak

- On High the water stays grey-white, and what dips into it looks white. Low shows the painting's green-blue.
- Tree crowns and sky stay dark. No setting of a map changes that.
- The great grey rocks still fill a third of two arena views. They are cover.
- The cloth has no pale pattern near its foot; version 2's flat boards had one.
- The clearing of the walk counts 282 draws on High, in both versions.
- Frame rates on a real graphics card are not measured.
