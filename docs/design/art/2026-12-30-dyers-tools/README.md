# DYERS-TOOLS: six MapMaker gaps closed (30 December 2026)

Each is one commit with its own test, and none needs a new saved field. The pictures are of made-up scenes: High above, Low below.

**D. A tint on blocks, and on several things.** Choosing only a colour in Paint colours what is there and keeps its material, on blocks, tiles and set pieces; a tick, "Colour only, keep the material", says so and switches it. A material picked by hand goes with the colour, as before. A block's card has Tint; several things selected have Material (blocks) and Tint (blocks and props), "mixed" where they differ, one undo step. A block in the theme's own paint takes no colour and says so. ![Tint](D-tint.jpg)

**E. Hang on walls**, a tick beside "Stand against walls", off until ticked. A wall piece goes on the wall where one clicks, its back flat on it, at that height, over floor, water or nothing; a drag along the wall hangs a row, one undo step. The row stops where the wall ends, at 40, or when the map is full, and says so. A jar, a crate or a market stall's canopy is placed as ever. Pieces keep the catalogue's rule: flat back at -z, foot at 0, box filled.
**Limit:** it hangs on upright faces, a flat roof's edge among them, not on a tilted eave: MapMaker says so there, and a leaf edge is placed on one by hand. ![Hanging](E-eave.jpg) (In MapMaker: a row of the coming leaf edge along a flat roof, none on the tilted one, and cloth and vines on the wall.)

**C. Whole repeats in a patterned band.** Between its ends a band's pattern is stretched or squeezed along itself by 12 % at most so that a whole number fits. Where that isn't enough, a motif stands in its middle and both ends are cut alike. On a building the band ends at the piers, which hide what is behind them. It travels with the played map and is never saved; no draw call more. No map of ours has a band: a test goes through all of them. ![Band and foot](CA-wall.jpg)

**A. A plinth in the wet is wet.** With a plinth and a damp base in one style, the plinth is wet to its top in its own stone, and the wall fades out over it (the foot of the wall in the picture above); before, the plinth hid all but a dark line. A raised floor's plinth, higher than the tide line, takes all of it. As many strips as before. Only a style with both changes, and none of ours has a damp.

**F. Fit to its pattern**, a button on the card of a block in a finish with a motif: its long side and its height go to whole motifs, as near its place and its size as they allow. Thickness, turn and tint stay, one undo step, and no other block is touched.
**Limit:** the motifs lie in the map's own grid, so the block goes to them and can move by half a motif or a little more: a panel may leave the middle of its frame. It says how far and which way it moved, and why. Then move the frame, not the panel. ![Fit](F-fit.jpg)

**B. "Put it here, in place of the blocks"**, a tick in Save as set piece, off until ticked: it says how many blocks go, and one copy of the piece stands where they stood. Blocks with a name, ones that logic, a mover or anything else on the map uses, and locked ones stay, and it says so. It compares the copy with the blocks first and does nothing if they differ. One Undo brings every block back with its own id, finish and group; saved, closed and opened again it is the same map. After it the blocks can be marked as walls and take a style's trim.
**Limit:** a set piece needs its grid cells to itself, so blocks that stand in a building's cells, as a foundation round it does, can't be replaced: it says so and leaves them. ![Replace](B-replace.jpg)

**Not tried:** a real mouse and hand, a real graphics card, two players.
