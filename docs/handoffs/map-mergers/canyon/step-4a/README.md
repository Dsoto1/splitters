# The Canyon 4, first step: rock and ground joined

1 January 2027. Same size and same places as Canyon 3; the larger map comes after this has been looked at. Built by `../canyon-4.mts` through MapMaker's own commands; the rock pieces are unchanged.

**What was wrong.** A rock piece has no back: it is meant to stand in a bank. Its tallest columns end 0.85 m above its 4 or 8 m, and it is open 0.6 m behind its middle. In Canyon 3, 453 pieces showed such an open back, because the rock stood in front of the bank and the ground behind it ended too low. That was the gap under the grass.

**What is different now**
- The bank behind every wall is as high as its tallest columns, and begins where the rock's back is.
- The pieces stand at 1.4 times their size (a normal setting), so that they are as deep as one ground cell. That also needs fewer: 638 props instead of 811.
- Walls turn a real corner where the neighbour is lower; 30 small banks close the last ends.
- The steep ground in the cracks is painted as rock instead of moss.

**Checked**
- `python3 docs/handoffs/map-mergers/canyon/open-backs.py <map>`: 6 backs still show over the ground, none by more than 0.31 m, all high up behind the cliffs. Not counted: 24 filler pieces laid inside or over others; those were judged by the pictures.
- Players running and jumping at the rock from 1,509 places: none gets on top of the cliffs (Canyon 3: none). In one place, the corner behind the ledge at (20, 52), a player can wedge up 2.6 m in a crack.
- Pictures, Canyon 3 on the left: [the cutting](cutting.jpg), [the cliffs](cliffs.jpg), [Low](low.jpg).

**Looks different on purpose:** the far cliffs show a strip of bank above the rock, the low cliffs are 6.6 m high instead of 8, the spurs 6.6 m instead of 4.3, and the slope at the south-west spur is now rock.

**Not done yet:** matches with bots, vehicles, frame times and sight lines. They come with the full size, because the walls move again.
