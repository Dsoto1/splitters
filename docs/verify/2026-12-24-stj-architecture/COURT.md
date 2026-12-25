# The tennis court on Tamarack Street: a real fence

25 December 2026, Architecture session, for lane B's lead. **The look is approved by the lead, without cloth at the street; the proofs on the chapel's
stage are running and follow here.** Nothing here is on the map.

**[First look, High and Low](88-court-fence.jpg)** (still with cloth in the two corner bays at the street, which the lead has taken out)

| What | Where |
|---|---|
| The piece: "Tennis Court Fence and Net", one prop for the whole court, for any map | `patches/tennis-court.patch`, sources only; applies on `wip/campus-pieces-2` (abf130824e) and on `wip/chapel-map-2` (d0940cc2e) |
| The court's list, seed 202, after the chapel's | `steps-court.json`, 22 steps |
| One kind of prop less, seed 207, with the first buildings' landing | `steps-court-pier.json`, 3 steps: the one plain gate pier before Harlan Pryce becomes the same pier with a lamp |

| Stage | Blocks | Props | Kinds | Lights | Tiles | Estimate | File | Content |
|---|---|---|---|---|---|---|---|---|
| Chapel | 2,919 | 1,493 | 119 | 191 | 263 | 130 | 604 KB | `1f66898ac13c` |
| with the court | 2,921 | 1,494 | 120 | 191 | 263 | 131 | 605 KB | `fd3b1b76d7c4` |
| First buildings | 2,763 | 1,414 | 120 | 210 | 263 | 131 | 801 KB | `a9f4a16cd435` |
| with court and pier | 2,765 | 1,415 | 120 | 210 | 263 | 131 | 802 KB | `da6c8d4918df` |
| Harlan Pryce | 2,780 | 1,443 | 120 | 221 | 258 | 131 | 822 KB | `928224a210eb` |
| on top of both | 2,782 | 1,444 | 120 | 221 | 258 | 131 | 823 KB | `d5e7ac479481` |

## What it is

- **Fence:** 3 m high, 16.4 × 29.2 m. Round dark green posts every 3 m or so, a top, a middle and a bottom rail, diamond mesh 15 cm wide.
- **Gateways:** near two opposite corners, 2.6 m wide and 2.4 m high between the posts; both leaves stand open, flat against the fence outside.
- **Net:** 0.91 m high in the middle, 1.07 m at its posts, dark cords, white band, a strap in the middle.
- **Cloth:** along the whole south end, 1.8 m high. None at the street, so that one sees the court.

The model: 8,240 triangles near, 3,104 from 60 m on, 300 KB, 396 collision boxes.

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
