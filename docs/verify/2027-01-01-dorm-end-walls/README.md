# Dorm bays: the end walls in the floor's tile

1 January 2027. A new choice of the two dorm bays (Dorm Bay, Dorm Bay with the north rooms shut), under **Room doors**: **"Slim, end walls built in (fewest blocks)"**. It is nowhere the default and no map uses it yet. St. Jasper's takes it in a step of its own, one round after the tile has landed: an older page refuses a map with a tile it does not know.

- A bay has half a wall, 6 cm, at each end of its rooms: four solid blocks. With the new choice they are part of the floor's tiles, as the wall to the hall is in "Slim, walls in one with the rooms".
- Each bay keeps its own halves, so no bay depends on the next one, and the last of a row stays closed.
- In exchange these end walls stay white: they can't be painted on their own. The hint says so. None of St. Jasper's 31 dorm bays has a painted end wall.
- With one large room to the south (study, common room, four officers) that side keeps its two walls as blocks: it saves two a bay, not four.

![Three neighbouring bays, before and now](bays-1.jpg)
![The same three, corners, the last of the row, outside](bays-2.jpg)

## Checks

On a copy of St. Jasper's with all 31 bays changed, against the map as it is; the pictures with three bays changed.

| What | Before | Now |
| --- | --- | --- |
| Solid blocks | 2,930 | 2,806 |
| Shots through and along the end walls of all 31 bays | 910,656 | none meets anything elsewhere; with the walls hidden 604,623 do |
| Large bots through every hall and into every room, both ways | 1,016 of 1,016 | 1,016 of 1,016 |
| Draws, eight places, twelve ways round: High, middle / most | 203 / 304 | 202.5 / 305 |
| Draws, Low | 172 / 277 | 172 / 277 |
| Thousand triangles, middle: High, Low | 1,574, 1,036 | 1,574, 1,037 |
| Things in the sun's shadow list, High (Low has none) | 1,809 | 1,809 |
| Pictures: Low, inside the rooms and outside | | the same to the last pixel |

- In single places the most triangles differ by up to 3 % either way (the hall of Aldergrove 2,137 to 2,203 thousand on High, that of Harlan Pryce 2,115 to 2,066); in the hall pictures the weapon that turns on its stand differs.
- `packages/shared/test/setPieceLighter.test.ts` holds both bays to it: every solid box where it was, in all four turns and mirrored, whatever the south room is, and the same faces drawn for two bays side by side.
- Not done: frame times.
