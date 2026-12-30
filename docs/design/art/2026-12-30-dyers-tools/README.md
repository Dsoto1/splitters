# DYERS-TOOLS: what MapMaker still can't do for the two Dyers' Landing maps (30 December 2026)

Tried on private copies of the walk and the arena (map format 82, `docs/ancient-suns/river-gallery/dyers/` on `wip/stj-architecture`), in MapMaker on main `a7d183d9c`, in a software browser. The two maps are unchanged and the copies aren't kept. This is the list; section 8 says what is built.

## In short

| | Today | Smallest tool that closes it | New saved field? |
|---|---|---|---|
| 1 Damp | Works, but a plinth hides it, it floats on raised houses, and free blocks can't have it | **A** the plinth gets wet too; **B** "Put it here" in Save as set piece… | No |
| 2 Band ends | Runs round corners; 47 of 122 bands stop mid-pattern | **C** whole repeats between the ends | No |
| 3 Tint | No tint on a block's card, none for several things | **D** Tint and Material for one or many | No |
| 4 Carving | Three carved finishes; the motif is cut off-centre, nothing hangs on a wall | **E** Hang on walls; **F** Fit to its pattern | No |
| 5 Canopy | Awnings, cloths and vines exist; none can be hung by a click | **E** again, with a row along the wall | No |

**Needs a new field, so not built here:** a damp or band mark on a free block of the map itself, and a pattern moved freely on one block. **New pieces, not tools:** a carved panel with real depth, a leaf edge for roofs, cloth with folds (section 6).

## 1. Damp edges

![Damp](1-damp.jpg)

Tried: "Save as my style…", then Trim… with a strong damp base, on three buildings of each map.

- **Works:** round corners, up to doors and arches on both sides, on level ground.
- **A plinth hides it.** The galleries and houses have a stone plinth 45 cm high; of the damp, a dark line 15 cm high is left over it (right). The dialog says a plinth hides most of it, so today it is one or the other.
- **It floats on a raised house.** The damp follows the building's floor. The walk's dye house stands on a foundation laid by hand over falling ground: its damp line is 1.5 to 3.7 m above the ground (left, the dark stripe in the wall).
- **Free blocks can't have it.** The foundation is loose blocks. Only a building or a set piece of your own takes trim. "Save as set piece…" puts the piece into the library and leaves the blocks where they are: you delete them, place the piece on the same spot by hand, then mark its walls.
- On both maps no wall has ground more than 7 cm above its foot, so damp under a rising slope couldn't be tried on them.

**A. The plinth gets wet too.** With both, the damp is drawn on the plinth in the plinth's own stone, and above it on the wall. A rule in the drawing, the same number of strips.
**B. "Put it here, in place of the blocks"**, a tick in Save as set piece…: one step, one Undo. Then the walls can be marked and take damp, band and cornice.
**Floating:** I'd leave it. The foundation, made a piece with B, takes the damp at its own foot; the house then needs a style without damp. That works today.

## 2. The ends of a patterned band

![Bands](2-bands.jpg)

- **Works:** corners (both sides start the pattern at the corner), doors and arches (the band stops at them), a wall that stops free (it ends with the wall).
- **Not:** the pattern starts whole and is cut wherever the wall ends. More than 3 cm off a whole repeat: 18 of 66 bands on the walk, 29 of 56 on the arena. On walls 3.40 m long the last repeat stops after four fifths.

**C. Whole repeats between the ends:** each band's pattern is stretched or pressed a little so that a whole number fits (3.40 m: seven repeats of 48.6 cm instead of 50). On the lengths these maps have that is 4 % at most, but 25 % on the 75 cm pieces beside doors; in general up to 16 % on bands from 1.5 m, under 4 % from 6.5 m. Bands shorter than half a repeat stay as they are. It travels with the played map like the damp's light does; nothing is saved. No material or draw call more.

## 3. A tint on a single block or a group

![Tint](3-tint.jpg)

- **Works:** the Paint tool can tint a single block, if you first Alt-click it to pick up its material, then choose the colour, then click it. A prop has Tint on its card.
- **Not:** a block's card has Material but no Tint (middle). With two or more things selected there is neither (right).
- **A trap:** choose a colour and click a block without the Alt-click, and it becomes that colour **in the brush's material**. On both maps a pale stone block turned to red brick, tinted blue (left).

**D. Tint on a block's card, and Material and Tint for a selection** (blocks and props together, tint only for props), one Undo step. The field is there already.

## 4. Carving

![Carving](4-carving.jpg)

- **Works:** a thin block in Relief Carving, Carved Temple Stone or Carved Hieroglyphs. They take a tint. Close by, on High and Low, the relief reads as carved; it is flat, without real depth.
- **Not:** the pattern lies in the map's own grid, so a panel shows whatever part falls on it: a sun off-centre with its neighbours cut in half. You move the panel until it happens to fit.
- **Not:** anything flat you put on a wall by clicking drops to the floor at its foot, "Stand against walls" too. The height is typed by hand. Over water it is refused: "No floor under it".

**F. Fit to its pattern**, a button on a block in a finish with a motif: moves and resizes it to the nearest whole motif. The block changes, nothing else; it can move up to half a motif.

## 5. Canopy

![Canopy](5-canopy.jpg)

- **There are** Shop Awning, Market Awning and Market Canopy, Wall Banner, Cloth Line, Vine Curtain, Hanging Moss. In the pictures their heights are typed in by hand.
- **Not:** hanging one by a click (as in 4). Clicked 2.4 m up a wall, all three that I tried landed at its foot on the arena, and on the walk, over water, none could be placed.
- **Not:** a row along a wall in one go. Repeat makes one, along the map's four directions only.
- **Looks:** the awning is good. The Vine Curtain has a square net of stems that shows near by. Cloths are flat boards. There is no leaf edge for a roof.

**E. Hang on walls**, a tick beside "Stand against walls": the prop goes where you click, its back on the wall, at that height; drag along the wall and it makes a row, side by side, one Undo step. Ordinary props are saved, as if placed one by one. It closes the placing half of 4 and 5.

## 6. New pieces, for later (not tools)

In-house kit pieces, each a decision of its own: a carved panel with real depth in a few motifs; a leaf edge for eaves; hung cloth with folds; a vine curtain without the net. With E they hang by a click.

## 7. Order I'd build them in

D, E, C, B, A, F. Each is one commit with a test that fails on the old code. None adds a draw per wall. MapMaker's speed gate runs before I call it ready.

**Not tried:** a real mouse and hand, a real graphics card, damp under a rising slope, marking walls on these two maps by the long way round, two players.

## 8. Built

**D, 30 December.** Choosing only a colour in Paint colours what is there and keeps its material, on blocks, tiles and set pieces, however wide it paints; a tick, "Colour only, keep the material", says so and switches it. A material picked by hand goes with the colour, as before. A block's card has Tint; several things selected have Material (blocks) and Tint (blocks and props), "mixed" where they differ. A block in the theme's own paint takes no colour and says so. [The arena's steps and landing](D-tint.jpg): before and after one tint on 21 things, High above, Low below; each keeps its own stone.

**E, 30 December.** Hang on walls, a tick beside "Stand against walls", off until ticked. A wall piece goes on the wall where one clicks, its back flat on it, at that height, over floor, water or nothing; a drag along the wall hangs a row, one undo step. The row stops where the wall ends, at 40, or when the map is full, and says so. A jar, a crate or a market stall's canopy is placed as ever. Pieces keep the catalogue's rule: flat back at -z, foot at 0, box filled. [Pictures](E-hang.jpg): two banners in one drag on the arena, High and Low; on the walk five in one drag over the river, the preview and what was hung. The walk's row wasn't pictured in the game: there is no dry place in front of that wall.

**C, 30 December.** A patterned band shows whole repeats between its ends: stretched or squeezed along itself by 12 % at most. Where that isn't enough, a motif stands in its middle and both ends are cut alike. On a building the band now ends at the piers, which hide what is behind them, so the pattern is whole where one sees it (counting the hidden part, the list above said 47 of 122 stop mid-pattern). On the two maps 61 of the 122 are whole as they are, 49 are pulled by 6.8 % at most, and 12 short pieces (75 and 15 cm) are centred. No map of ours has a band: a test goes through all of them. [Pictures](CA-wall.jpg), in a made-up scene: a wall between two piers before and after, High above, Low below (its foot is A).

**A, 30 December.** With a plinth and a damp base in one style, the plinth is wet to its top in its own stone, and the wall fades out over it; before, the plinth hid all but a dark line. A raised floor's plinth, higher than the tide line, takes all of it. As many strips as before. Only a style with both changes, and none of ours has a damp. [Pictures](CA-wall.jpg): the foot of the wall, before and after.

**F, 30 December.** Fit to its pattern, a button on the card of a block in a finish with a motif: its long side and its height go to whole motifs, as near its place and its size as they allow; thickness, turn and tint stay, one undo step, and no other block is touched. The motifs lie in the map's own grid, so the block goes to them and can move by half a motif or a little more: a panel in a frame may end up off the frame's middle, or lower than it hung. Then move the frame, not the panel. On the two maps it fits both dye houses' panels. [Pictures](F-fit.jpg), in a made-up scene: before and after, High above, Low below.

**B, 30 December.** Save as set piece has a tick, "Put it here, in place of the blocks", off until ticked: it says how many blocks go, and one copy of the piece stands where they stood. Blocks with a name, ones that logic, a mover or anything else on the map uses, and locked ones stay as they are, and it says so. It compares the copy with the blocks first and does nothing if they differ. One Undo brings every block back with its own id, finish and group; saved, closed and opened again it is the same map. After it the blocks can be marked as walls and take a style's trim. [Pictures](B-replace.jpg), in a made-up scene: three loose blocks, then the piece with a band, a plinth and a damp foot, High above, Low below.

**Not solved by B:** the foot of a building, the case it was asked for. A set piece holds its 8 m cells alone, and loose blocks round a building stand in the building's cells, so it is refused, and says why (86 blocks on the walk, 65 on the arena). It works away from buildings: 57 blocks standing free on the arena, in one step. Letting a piece made only of blocks share a building's cells would change a map rule that MapMaker, the game and the server all check, so it is a decision, not a fix.

**E with the new hanging pieces** (leaf edge, dyed cloth, vine strands, from their own branch, tried together in MapMaker): each hangs on a wall with one click, and a drag along the edge of a flat roof hangs the leaf edge in a row under it. **A tilted eave it doesn't reach:** pointed at one, the leaf edge goes on the wall behind it, or on top of the roof. There it is placed by hand, with its height and turn typed. No special case was added. [Picture](E-eave.jpg), in a made-up scene: the flat roof's edge on the left, the tilted one without on the right.
