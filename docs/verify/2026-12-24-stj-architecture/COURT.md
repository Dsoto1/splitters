# The tennis court on Tamarack Street: a real fence

25 December 2026, Architecture session, for lane B's lead. **First look; nothing here is on the map.** It replaces the hedges of the
[first version](THREE.md).

**[Today and new, High and Low](88-court-fence.jpg)** · **[the end at the street, with and without cloth](89-court-street-end.jpg)**

| What | Where |
|---|---|
| The piece: "Tennis Court Fence and Net", one prop for the whole court, for any map | `patches/tennis-court.patch`, sources only, on `wip/campus-pieces-2` (abf130824e) |
| The court's list, seed 202, same name as before | `steps-court.json`, 26 steps |
| Only when the court goes on **today's** map by itself, seed 206 | `steps-court-today.json`, 2 steps |

**Why the second list:** today's map has 120 kinds of props, the most a map may have. The fence is one more. The list makes two neighbouring shop shelves
in the old post office alike, which frees one kind. The finished campus has room and doesn't need it.

## What it is

- **Fence:** 3 m high, 16.4 × 29.2 m. Round dark green posts every 3 m or so, a top, a middle and a bottom rail, diamond mesh 15 cm wide.
- **Gateways:** near two opposite corners, 2.6 m wide and 2.4 m high between the posts; both leaves stand open, flat against the fence outside.
- **Net:** 0.91 m high in the middle, 1.07 m at its posts, dark cords, white band, a strap in the middle.
- **Cloth:** less than the lead asked for, on purpose. It runs along the whole south end, and at the street only in the two corner bays, so that one sees the
  court from there. The street's side lies in the shade, where cloth of any green looks nearly black; all along the street it would be the black wall again.

| | Blocks | Props | Kinds | Lights | Tiles | Estimate | File | Content |
|---|---|---|---|---|---|---|---|---|
| Today's map | 2,939 | 1,494 | 120 | 191 | 255 | 131 | 631 KB | `090c69b3b688` |
| with both lists | 2,943 | 1,495 | 120 | 191 | 255 | 131 | 633 KB | `013b468db89d` |
| Common copy | 2,823 | 1,492 | 118 | 225 | 258 | 131 | 975 KB | `b39e97c6f9f0` |
| with the court's list | 2,827 | 1,493 | 119 | 225 | 258 | 132 | 977 KB | `f33ad0ac6dc7` |

The model: 8,240 triangles near, 3,104 from 60 m on, 300 KB, 410 collision boxes.

## Tried so far

In the game's own movement code, on today's map with the list, three body sizes:

- **Through or over the fence:** 0 of 840 runs in each size; walking, sprinting, and sprinting with the jump key pressed twice a second, from both sides.
  A first version with level bars let up to 174 of 840 climb over; that is why the bars stand upright.
- **Through the gateways:** 56 of 56 in each size. **Over the net with a jump:** 44 of 44. Round its ends: 4 of 4.

**Not yet done, after the lead's look:** walks between places, loose bodies, headroom, the bots' ways, hits through mesh and cloth, draws, the unit test,
the piece on the coverage map.

## Flaws I see

- On High my pictures come from a software renderer without smooth edges: thin wires and far lines break up into dots. On Low they are smooth.
- Against a dark background the mesh looks lighter than the posts, because it catches the sky.
- From 60 m on the diamonds are coarser.
