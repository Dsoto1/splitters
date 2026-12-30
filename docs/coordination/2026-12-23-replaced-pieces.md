# The 77 Kenney and Quaternius pieces we have replaced already: the old piece against ours

23 December 2026, lane A. The measurement the owner's approval of the in-house replacements asks for before any new
swap ("compares bounds, detailed collision boxes, navigation, sight lines and shots against both meshes, starting with
existing replacements"; 23:20 UTC, 22 December). Read only: nothing in the game changed. Code and models of
`wip/lane-a-next-4-join` b6266e0f9 (main 0c05cf848; these pieces are the same on both). The script is a tool now, for any
pair of pieces: [`tools/content/compare-pieces.mts`](../../tools/content/compare-pieces.mts), its head says how. Its first
table is the one at the end of this page, and the numbers here are the tool's (measured again the same day with Phase 0;
the first version stays beside this page, `2026-12-23-replaced-pieces/compare.mts`).

## In short

- **Nothing has to be undone.** No shipped map or set piece names an old piece any more, but for the wall shelf (166
  times on 14 maps), which nobody can touch, before or now. The swaps matter for older files, copies and what others
  build. The materials follow the owner's two decisions of November 10 and 11 (iron fences are iron, wooden furniture
  is wood, the bin is sheet metal) and the same rule after that.
- **Bodies and bots hardly notice.** 3 of the 77 never collided. Of the other 74, 52 take the same ground to within
  0.05 m², and the bots' ground is the same for 63.
- **Shots do notice.** Today's test for a swap compares the outer box and the material, never the drawn shape, and shots
  strike the drawn shape. 43 pieces lose less than 5 % of what a shot could hit; 13 lose 20 % or more: chairs, tables,
  benches, the shopping cart, the iron fences, a sign and the stalls. They are thin things, where a few centimetres decide.
- **Cover changes most through the material.** 31 pieces changed theirs. Over all of these the area that stops a
  rifle's round fell from 36.9 to 30.9 m²; over the 43 that kept it, it stayed at 121.7 against 122.8 m². A wooden
  bookcase or workbench hardly stops a rifle any more; that is the rule of November 11 at work.
- **What it means for the next swaps** is at the end: five things to measure for every new family before an old name
  points at it.

## How it was measured

By the game's own rules, both pieces with their own boxes and models, 16 sides, level and 12° down, a ray every 4 cm:

- **People:** where somebody standing can't be (0.4 m around, 1.8 m tall, steps up to 0.3 m), and how high they can stand.
- **Bots' ground:** the ways the game makes for them on a 16 m floor with the piece in the middle, on a 20 cm grid.
- **Bots' sight:** rays against the boxes. Bars and mesh let it through.
- **Shots:** a ray strikes a box, then the drawn triangles inside it. "Lost" is the part of the old piece's hits that now
  flies past, "gained" the new hits, both as a share of the old piece's hits; "worst side" is the lost part from the side
  where it is largest; "gaps" is the area of openings of 12 cm and more that a shot now flies through, from the worst side.
- **What stops a round:** the way out behind the hit and the material's resistance, for a submachine gun (strength 400),
  a rifle (1,200) and a precision rifle (3,000); the average over the 16 sides, in m² of the piece's face.

**Checked against the game itself:** 8,880 rays of the first version also went through the match's own physics, and 7,302 of
them had their way out compared as well: no difference. The tool sends every ray through it, and its grid lies a millimetre
off round numbers: a ray exactly along the top of a box was a matter of rounding, and such rays had moved a few of the first
numbers. With the grid half a step (2 cm) over, 5 of the 171 flags below come out otherwise, each on something thin or
small, and the shots a thin piece loses can move by some points (the warning sign's from 21 to 43 %): read those as
"a lot", not to the decimal. All of it is arithmetic; nobody played with these pieces for this page.

## What changed

**Ground people can't stand on**, freed and taken, in m², the ten largest: cog (−3.04, +0.38); hopper tall (−0, +1.08); shipping container blue (−0.28, +0.81); shipping container green (−0.28, +0.81); shipping container red (−0.28, +0.81); os pipe junction (−0.68, +0); iron fence damaged (−0.65, +0.39); hopper (−0.55, +0.1); piston (−0.52, +0.04); big pipe (−0.41, +0.05).

**Bots' ground** differs for 11: big pipe, cog, fence, hopper, iron fence damaged, os pipe junction, pipe valve, piston, shipping container blue, shipping container green, shipping container red. At every one of them they gain more than they lose;
the largest loss is 1.3 m² round a shipping container, beside 3.7 m² gained. Whether a way through a real map opens or closes, this can't say.

**Bots' sight:** they see through the two iron fences now, as through all our railings (the old ones hid whoever stood
behind them wherever a box was). fence −31.1 % and +30 %; stall −23.7 % and +6.1 %; stall green −23.7 % and +6.3 %; os pipe junction −11.1 % and +0.4 %. Every other piece changes by less than 10 %.

**Shots, most lost:** shopping cart 66.1 %, iron fence damaged 66 %, iron fence 56.8 %, table cloth 43 %, chair 40.8 %, table 38.7 %, chair cushion 38.6 %, bench 38.2 %, side table 38.1 %, office chair 26.2 %, stall 21 %, warning sign 20.9 %, stall green 20.4 %.
**Most gained:** bookcase 74.3 %, iron fence damaged 72.7 %, fence 54.9 %, town fence 51.7 %, stall bench 43.3 %, iron fence 41.7 %, anvil 41 %, fruit display 39.7 %.
**Gaps** of 12 cm and more, from the worst side: cog 1.4 m², hopper 0.83 m², hopper tall 0.83 m², piston 0.53 m², big pipe 0.49 m², conveyor 0.36 m², shelf boxes 0.25 m², stall 0.25 m², stall green 0.25 m², shelf bags 0.21 m², iron fence damaged 0.18 m², shopping cart 0.18 m², iron fence 0.15 m², desk 0.14 m², table cloth 0.12 m².

**Material:** 31 pieces, each on the list `REMATERIALLED` in packages/shared/test/kitProps.test.ts with its reason.

**The area that stops a rifle's round**, in m², the ten that lost most: cog 17.91 → 16.5, bread display 3.51 → 2.32, stall green 2.62 → 1.52, stall 2.52 → 1.52, bookcase wide 1.4 → 0.44, bunk bed 1.72 → 0.85, sofa 1.09 → 0.23, workbench 0.94 → 0.09, kitchen cabinet 0.89 → 0.05, sofa long 1.22 → 0.5.
**The five that gained most:** machine window 1.5 → 4.66, screen panel 0.2 → 2.08, palisade 0.31 → 1.53, shipping container blue 13.23 → 14.01, shipping container green 13.23 → 14.01.
**With the same material, over 15 % less of that, through the shape alone:** shelf bags 1.31 → 1.02, shopping cart 0.5 → 0.17, table 0.25 → 0.19, table cloth 0.36 → 0.2, cardboard box 0.03 → 0.
**And over 15 % more:** palisade 0.31 → 1.53, pipe glass 0.95 → 1.15, metal crate 0.08 → 0.15, factory box long 0.19 → 0.25, shelf end 0.16 → 0.21, table round 0.07 → 0.14, armchair 0 → 0.07, fence 0.02 → 0.05.

## What it means for the next families

The test that guards a swap today (kitProps.test.ts, "keep what gameplay sees") holds the size, the outer box, health,
debris and the material, and keeps our finer boxes inside the old outer box. It says nothing about the drawn shape, the
gaps between the finer boxes or the ground bots walk on. Before an old name of a stone, camp or home piece points at a new one:

1. **This comparison for each piece**, in the same commit as the swap: `tools/content/compare-pieces.mts`, which both
   lanes can run.
2. **Limits that need a word of reason when they are passed:** 0.1 m² of ground, 10 % of shots lost from the average
   side or 25 % from the worst, any gap of 12 cm that wasn't there, 15 % of the area that stops a rifle. The tool says
   which a pair is over, and names a changed material beside them. They are flags, not a verdict (GPT, 23 December, 04:33
   UTC): the exception is written down with its reason, and the ways round the piece, its material and its cover are
   looked at all the same.
3. **Stone stays as hard as it was.** Most old stone pieces count as concrete because no rule knows their name. The new
   family names its material itself and takes that same class (the owner's approval says so).
4. **Bots' ground** for everything wider than a crate, over the whole map where it stands, since a new way or a lost one
   shows only there.
5. **One release between a new family and its first swap**, and lane B's look at both ends of a mixed game first.

## The 77 against the limits

The limits were proposed after these swaps, from what they showed; nothing is undone for them (*In short*). Of the 74 that
collide, 7 are within every limit: both wooden crates, both barrels, the stone wall, the town fence and the factory box. 23
are over only in what their material stops, 44 in their shape too.

| limit | pieces over it |
|---|---|
| people's ground, 0.1 m² | 14 |
| bots' ground, 0.1 m² | 11 |
| shots lost over all sides, 10 % | 19 |
| shots lost from the worst side, 25 % | 21 |
| an opening of 12 cm that wasn't there | 37 |
| the area that stops a rifle, 15 % | 38 |
| another material | 31 |

Why, by group (the table's last column has each piece's):

- **Another material, 31, and with it 25 of the 38 rifle flags:** the owner's two decisions of November 10 and 11 and the
  same rule after; each piece's reason stands beside it in `REMATERIALLED` (packages/shared/test/kitProps.test.ts).
- **Thin pieces** (chairs, tables, benches, the side table, the cart, the fences, the sign, the stalls): their legs, slats,
  bars and cloths stand a few centimetres from the old ones', and that decides whether a shot passes. Their ground is within
  the limit but for the iron fences and the round table.
- **Fewer, larger boxes** (cog 37 → 12, hoppers 41 → 7 and 37 → 6, big pipe 22 → 6, piston 13 → 5, the shelves 18 and 12 → 8,
  the containers 22 → 1): people's and bots' ground, and the openings at their edges. The pipe junction keeps its 16 boxes
  and takes 0.7 m² less ground.

Not in these numbers: the ways through a whole map. No shipped map names an old one of these, so none has changed by them;
for the swaps to come that look is point 4 above.

## Every piece

Ground in m², people's and bots' as "− no longer blocked or lost, + newly blocked or gained"; sight and shots in % of the old piece's; then
the area that stops a round of that strength, in m², old → ours; last, which limits the pair is over (the tool's `--table`). Not in the table, nothing
collides with them: cone, hm wall shelf, nc cone.

| old piece | ours | boxes | ground it takes | people | bots' ground | sight | shots | worst side | gaps | material | submachine gun | rifle | precision rifle | over a limit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| anvil | `kit.tool.anvil` | 4 → 4 | 2.15 | −0 +0.05 | same | −3.3 +3.7 | −10 +41 | 17.9 | 0.01 | concrete → **metal** | 0.39 → 0.54 | 0.28 → 0.51 | 0.12 → 0.44 | gap, rifle, material |
| armchair | `kit.sofa.armchair` | 1 → 1 | 2.51 | same | same | same | −3.7 +5.5 | 7.7 | 0 | wood | 0.44 → 0.48 | 0 → 0.07 | 0 → 0.07 | rifle |
| barrel | `kit.drum.steel` | 1 → 1 | 1.96 | same | same | same | −6 +0 | 13.1 | 0 | thin metal | 0.61 → 0.58 | 0.54 → 0.56 | 0.04 → 0.01 | – |
| barrel open | `kit.drum.steel_open` | 1 → 1 | 1.96 | same | same | same | −6 +0 | 13.1 | 0 | thin metal | 0.59 → 0.56 | 0.53 → 0.56 | 0.04 → 0.01 | – |
| bed | `kit.bed.double` | 2 → 2 | 6.62 | −0.1 +0 | same | −0.2 +0.1 | −2.4 +2.7 | 5.3 | 0 | concrete → **wood** | 1.2 → 0.95 | 1.13 → 0.6 | 0.91 → 0.59 | rifle, material |
| bench | `kit.seat.bench` | 2 → 2 | 1.73 | −0.04 +0 | same | −0 +0.2 | −33.7 +7.3 | 50 | under 0.01 | concrete → **wood** | 0.3 → 0.04 | 0.14 → 0.01 | 0.09 → 0.01 | shots, worst side, gap, rifle, material |
| big pipe | `kit.pipe.riser` | 22 → 6 | 7.33 | −0.41 +0.05 | −0.08 +0.36 | −5.6 +0.1 | −16.3 +2.6 | 38.8 | 0.49 | metal | 2.34 → 2.01 | 2.34 → 2.01 | 2.3 → 2 | ground, bots' ground, shots, worst side, gap |
| bookcase | `kit.bookcase.tall` | 1 → 1 | 2.17 | same | same | same | −0 +74.3 | 0.1 | 0 | concrete → **wood** | 0.9 → 1.25 | 0.41 → 0.03 | 0.26 → 0.03 | rifle, material |
| bookcase wide | `kit.bookcase.wide` | 1 → 1 | 3.82 | same | same | same | −0 +3.1 | 0 | 0 | concrete → **wood** | 1.9 → 2.68 | 1.4 → 0.44 | 1.05 → 0.43 | rifle, material |
| bottle return | `kit.shop.bottle_return` | 8 → 8 | 2.54 | same | same | −0 +0.9 | −0 +25.7 | 0 | 0 | concrete → **thin metal** | 1.47 → 1.8 | 1.34 → 1.62 | 0.9 → 1.02 | rifle, material |
| bread display | `kit.shop.bakery_stand` | 13 → 10 | 7.89 | same | same | −0.3 +0.2 | −0.3 +3.2 | 1.3 | 0.01 | concrete → **wood** | 3.64 → 3.36 | 3.51 → 2.32 | 3.05 → 2.22 | gap, rifle, material |
| bunk bed | `kit.bed.bunk` | 12 → 12 | 5.52 | same | same | −0 +1.3 | −0.8 +18.2 | 3.4 | 0 | concrete → **wood** | 2.02 → 1.75 | 1.72 → 0.85 | 1.43 → 0.66 | rifle, material |
| cardboard box | `kit.box.carton` | 1 → 1 | 1.22 | same | same | same | −3.5 +8.7 | 7.1 | 0 | thin wood | 0.03 → 0 | 0.03 → 0 | 0.03 → 0 | rifle |
| cargo crate | `kit.crate.bin` | 1 → 1 | 6.77 | same | same | same | −4.1 +0.9 | 7.2 | 0.05 | thin wood | 1.69 → 1.69 | 1.34 → 1.35 | 1.34 → 1.35 | gap |
| chair | `kit.seat.chair` | 2 → 2 | 1.31 | same | same | same | −40.8 +3.4 | 54.2 | 0 | wood | 0.07 → 0.03 | 0.01 → 0 | 0.01 → 0 | shots, worst side |
| chair cushion | `kit.seat.chair_cushion` | 2 → 2 | 1.37 | −0.05 +0 | same | −0 +0.3 | −38.6 +7.5 | 51.1 | 0.02 | wood | 0.06 → 0.03 | 0 → 0 | 0 → 0 | shots, worst side, gap |
| checkout | `kit.shop.checkout` | 5 → 5 | 5.51 | same | same | same | −0.3 +25.7 | 1.1 | 0 | concrete → **wood** | 1.3 → 1.42 | 1.21 → 0.62 | 1.03 → 0.56 | rifle, material |
| cog | `kit.machine.cog` | 37 → 12 | 73.22 | −3.04 +0.38 | −0.44 +4.2 | −1.6 +0 | −7.9 +0.1 | 13.9 | 1.4 | concrete | 17.92 → 16.51 | 17.91 → 16.5 | 17.89 → 16.46 | ground, bots' ground, gap |
| conveyor | `kit.conveyor.belt` | 1 → 1 | 18.61 | same | same | same | −10.8 +0.1 | 27.5 | 0.36 | concrete | 4.59 → 4.01 | 4.51 → 3.85 | 4.29 → 3.66 | shots, worst side, gap |
| crate large | `kit.crate.wood_long` | 1 → 1 | 5.38 | same | same | same | −0.2 +2.4 | 5.4 | 0 | thin wood | 1.8 → 1.77 | 0.69 → 0.74 | 0.69 → 0.74 | – |
| crate small | `kit.crate.wood` | 1 → 1 | 1.74 | same | same | same | −0 +1.6 | 0 | 0 | thin wood | 0.19 → 0.2 | 0 → 0 | 0 → 0 | – |
| desk | `kit.table.desk` | 1 → 1 | 3.57 | same | same | same | −8.1 +3.1 | 21.7 | 0.14 | concrete → **wood** | 0.8 → 0.59 | 0.56 → 0.16 | 0.46 → 0.16 | gap, rifle, material |
| factory box | `kit.crate.factory` | 2 → 2 | 8.83 | same | same | same | −0 +7.1 | 0 | 0 | wood | 2.82 → 2.95 | 2.28 → 2.29 | 2.25 → 2.25 | – |
| factory box long | `kit.crate.factory_long` | 1 → 1 | 3.99 | same | same | same | −0.3 +14 | 7.3 | 0 | wood | 1.14 → 1.21 | 0.19 → 0.25 | 0.19 → 0.2 | rifle |
| fence | `kit.fence.rail` | 4 → 5 | 1.59 | −0.06 +0 | −0 +0.12 | −31.1 +30 | −19 +54.9 | 45.5 | 0 | thin wood | 0.03 → 0.06 | 0.02 → 0.05 | 0.02 → 0.05 | bots' ground, shots, worst side, rifle |
| freezer | `kit.appliance.freezer_chest` | 2 → 2 | 7.52 | same | same | same | −0.2 +5.2 | 2.4 | 0 | concrete → **thin metal** | 2.29 → 2.37 | 2.25 → 2.23 | 2.11 → 1.99 | material |
| freezers upright | `kit.appliance.freezer_upright` | 1 → 1 | 6.31 | same | same | same | −0 +3.5 | 0.1 | 0 | concrete → **thin metal** | 4.79 → 4.81 | 4.61 → 4.53 | 4.29 → 4 | material |
| fridge | `kit.appliance.fridge` | 1 → 1 | 2.69 | same | same | same | −0.1 +2.5 | 1.1 | 0 | concrete → **thin metal** | 1.92 → 1.96 | 1.81 → 1.74 | 1.53 → 1.29 | material |
| fruit display | `kit.shop.produce_stand` | 8 → 6 | 4.43 | −0.1 +0 | same | −0 +1.9 | −0.2 +39.7 | 1.3 | 0 | concrete → **wood** | 1.08 → 1.33 | 1.02 → 0.51 | 0.89 → 0.41 | rifle, material |
| hopper | `kit.hopper.round` | 41 → 7 | 14.75 | −0.55 +0.1 | −0.24 +0.76 | −2.6 +0.8 | −8 +14.5 | 21.1 | 0.83 | concrete | 7.84 → 8.36 | 7.74 → 8.22 | 7.39 → 8.01 | ground, bots' ground, gap |
| hopper tall | `kit.hopper.tall` | 37 → 6 | 6.63 | −0 +1.08 | same | −0.3 +0.7 | −8.7 +3.9 | 13.3 | 0.83 | concrete | 10.22 → 9.78 | 9.98 → 9.52 | 9.11 → 8.98 | ground, gap |
| iron fence | `kit.fence.iron` | 8 → 18 | 2.38 | −0.28 +0 | same | seen through | −56.8 +41.7 | 76.6 | 0.15 | thin wood → **thin metal** | 0.04 → 0.41 | 0.02 → 0.18 | 0.02 → 0.12 | ground, shots, worst side, gap, rifle, material |
| iron fence damaged | `kit.fence.iron_broken` | 9 → 12 | 2.36 | −0.65 +0.39 | −0.6 +0.76 | seen through | −66 +72.7 | 95.2 | 0.18 | thin wood → **thin metal** | 0.04 → 0.41 | 0.03 → 0.19 | 0.03 → 0.13 | ground, bots' ground, shots, worst side, gap, rifle, material |
| jersey barrier | `kit.barrier.concrete` | 1 → 1 | 4.05 | same | same | same | −6.9 +0 | 29.8 | 0.02 | concrete | 1.6 → 1.49 | 1.53 → 1.42 | 1.35 → 0.83 | worst side, gap |
| jersey barrier striped | `kit.barrier.concrete` 1 | 1 → 1 | 4.05 | same | same | same | −6.9 +0 | 29.8 | 0.02 | concrete | 1.6 → 1.49 | 1.53 → 1.42 | 1.35 → 0.83 | worst side, gap |
| kitchen cabinet | `kit.cabinet.kitchen` | 1 → 1 | 2.79 | same | same | same | −0.1 +3.3 | 0.3 | 0 | thin metal → **wood** | 1.01 → 0.88 | 0.89 → 0.05 | 0.64 → 0.04 | rifle, material |
| lever | `kit.machine.lever` | 5 → 4 | 6.15 | same | same | −0 +2.2 | −11.9 +21.9 | 18.1 | 0.1 | concrete → **thin metal** | 1.24 → 1.3 | 1.14 → 1.18 | 0.89 → 0.92 | shots, gap, material |
| machine | `kit.machine.heavy` | 22 → 13 | 8.91 | same | same | −0.3 +0.6 | −0.1 +10 | 1.5 | 0.01 | metal | 4.95 → 5.46 | 4.88 → 5.39 | 4.71 → 5.2 | gap |
| machine window | `kit.machine.window` | 22 → 14 | 8.03 | same | same | −0 +0.2 | −0 +10.3 | 0.1 | 0 | glass → **metal** | 1.5 → 4.73 | 1.5 → 4.66 | 1.5 → 4.51 | rifle, material |
| metal crate | `kit.crate.framed` | 1 → 1 | 3.34 | same | same | same | −0 +8 | 0 | 0 | thin wood | 0.77 → 1.06 | 0.08 → 0.15 | 0.08 → 0.15 | rifle |
| office chair | `kit.seat.office` | 6 → 6 | 1.99 | same | same | same | −26.2 +10.2 | 47.6 | 0.02 | wood | 0.09 → 0.08 | 0.01 → 0.01 | 0.01 → 0.01 | shots, worst side, gap |
| os coolant pipe | `kit.pipe.coolant` | 10 → 10 | 7.42 | −0.08 +0 | same | −3.5 +0.4 | −4.1 +0 | 12.6 | 0.03 | metal | 3.05 → 2.91 | 3 → 2.82 | 2.9 → 2.51 | gap |
| os pipe junction | `kit.pipe.junction` | 16 → 16 | 7.31 | −0.68 +0 | −0 +0.64 | −11.1 +0.4 | −7.9 +1.2 | 20.7 | 0.06 | metal | 3.06 → 2.85 | 3 → 2.77 | 2.87 → 2.6 | ground, bots' ground, gap |
| palisade | `kit.fence.palisade` | 1 → 1 | 2.29 | same | same | same | −3.4 +23.7 | 8 | under 0.01 | concrete | 1.44 → 1.87 | 0.31 → 1.53 | 0.08 → 0.15 | gap, rifle |
| pipe glass | `kit.pipe.glass` | 24 → 16 | 5.29 | same | same | −0 +4.8 | −0 +6.2 | 0.2 | 0 | glass | 0.95 → 1.15 | 0.95 → 1.15 | 0.95 → 1.15 | rifle |
| pipe valve | `kit.pipe.valve` | 25 → 16 | 5.48 | −0.08 +0 | −0 +0.64 | −1 +0.1 | −0.9 +4.9 | 6.1 | under 0.01 | metal | 2.48 → 2.59 | 2.41 → 2.53 | 1.92 → 2.19 | bots' ground, gap |
| piston | `kit.machine.piston` | 13 → 5 | 7.74 | −0.52 +0.04 | −0.08 +0.52 | −3 +0 | −13.5 +2.8 | 33.4 | 0.53 | concrete | 4.47 → 3.99 | 4.44 → 3.89 | 4.33 → 3.83 | ground, bots' ground, shots, worst side, gap |
| scanner | `kit.machine.scanner` | 7 → 7 | 6.19 | −0.1 +0 | same | −0 +0.3 | −0 +12.5 | 0.5 | 0.01 | concrete | 5.29 → 5.96 | 4.95 → 5.6 | 4.14 → 4.82 | gap |
| screen panel | `kit.console.panel` | 9 → 9 | 4.42 | same | same | same | −0 +11.1 | 0 | 0 | glass → **thin metal** | 0.2 → 2.27 | 0.2 → 2.08 | 0.2 → 0.83 | rifle, material |
| shelf bags | `kit.shelf.gondola_snack` | 18 → 8 | 5.6 | −0.21 +0.19 | same | −8.6 +4.2 | −7.7 +7.7 | 35 | 0.21 | wood | 2.63 → 2.2 | 1.31 → 1.02 | 1.28 → 0.98 | ground, worst side, gap, rifle |
| shelf boxes | `kit.shelf.gondola` | 12 → 8 | 5.73 | −0.2 +0.19 | same | −8.5 +6.1 | −8 +8.3 | 33.8 | 0.25 | wood | 2.58 → 2.28 | 1.23 → 1.1 | 1.17 → 1.05 | ground, worst side, gap |
| shelf end | `kit.shelf.end` | 7 → 5 | 3.22 | −0.07 +0.08 | same | −3.2 +6.1 | −2.2 +12 | 18.2 | 0.05 | wood | 1.11 → 1.18 | 0.16 → 0.21 | 0.15 → 0.2 | gap, rifle |
| shipping container blue | `kit.container.shipping` 1 | 22 → 1 | 23.88 | −0.28 +0.81 | −1.28 +3.68 | −0 +5.8 | −0.1 +8.3 | 1.5 | 0 | thin metal | 13.36 → 14.39 | 13.23 → 14.01 | 12.29 → 13.34 | ground, bots' ground |
| shipping container green | `kit.container.shipping` 2 | 22 → 1 | 23.88 | −0.28 +0.81 | −1.28 +3.68 | −0 +5.8 | −0.1 +8.3 | 1.5 | 0 | thin metal | 13.36 → 14.39 | 13.23 → 14.01 | 12.29 → 13.34 | ground, bots' ground |
| shipping container red | `kit.container.shipping` | 22 → 1 | 23.88 | −0.28 +0.81 | −1.28 +3.68 | −0 +5.8 | −0.1 +8.3 | 1.5 | 0 | thin metal | 13.36 → 14.39 | 13.23 → 14.01 | 12.29 → 13.34 | ground, bots' ground |
| shopping cart | `kit.shop.cart` | 8 → 7 | 2.99 | same | same | same | −66.1 +4.3 | 85.6 | 0.18 | thin metal | 0.8 → 0.2 | 0.5 → 0.17 | 0.25 → 0.15 | shots, worst side, gap, rifle |
| side table | `kit.table.console` | 1 → 1 | 1.67 | same | same | same | −38.1 +12.3 | 48.1 | 0.03 | wood | 0.09 → 0.05 | 0.01 → 0.01 | 0.01 → 0.01 | shots, worst side, gap |
| sofa | `kit.sofa.two_seat` | 1 → 1 | 3.91 | same | same | same | −2.4 +2.8 | 7.7 | under 0.01 | concrete → **wood** | 1.17 → 0.81 | 1.09 → 0.23 | 0.64 → 0.22 | gap, rifle, material |
| sofa long | `kit.sofa.corner` | 5 → 5 | 5.26 | −0.09 +0 | same | same | −1.8 +3.8 | 9.8 | 0.05 | concrete → **wood** | 1.29 → 0.89 | 1.22 → 0.5 | 0.82 → 0.49 | gap, rifle, material |
| stall | `kit.stall.market` | 25 → 10 | 9.18 | −0 +0.01 | same | −23.7 +6.1 | −21 +17.4 | 42.6 | 0.25 | concrete → **wood** | 3.22 → 2.3 | 2.52 → 1.52 | 2.06 → 1.5 | shots, worst side, gap, rifle, material |
| stall bench | `kit.stall.counter` | 1 → 1 | 6.87 | same | same | same | −0.1 +43.3 | 1 | 0 | concrete → **wood** | 1.38 → 1.85 | 1.11 → 0.72 | 0.88 → 0.71 | rifle, material |
| stall green | `kit.stall.market` 1 | 25 → 10 | 9.18 | −0 +0.01 | same | −23.7 +6.3 | −20.4 +14.2 | 42.6 | 0.25 | concrete → **wood** | 3.32 → 2.3 | 2.62 → 1.52 | 2.16 → 1.5 | shots, worst side, gap, rifle, material |
| stone wall | `kit.wall.stone` | 1 → 1 | 3.01 | same | same | same | −0.2 +3 | 0.6 | 0 | stone | 1.92 → 1.94 | 1.79 → 1.83 | 0.44 → 0.69 | – |
| stone wall damaged | `kit.wall.stone_broken` | 4 → 4 | 2.85 | −0.02 +0 | same | −3.3 +4.7 | −2.7 +8.8 | 4.4 | 0.01 | stone | 1.24 → 1.29 | 1.13 → 1.19 | 0.26 → 0.29 | gap |
| stove | `kit.appliance.stove` | 1 → 1 | 2.79 | same | same | same | −0.1 +2 | 0.4 | 0 | concrete → **thin metal** | 1.04 → 1.06 | 0.97 → 0.95 | 0.8 → 0.69 | material |
| table | `kit.table.dining` | 1 → 1 | 5.17 | same | same | same | −38.7 +8.1 | 52.5 | 0.09 | wood | 0.43 → 0.32 | 0.25 → 0.19 | 0.22 → 0.19 | shots, worst side, gap, rifle |
| table cloth | `kit.table.dining` 1 | 1 → 1 | 5.17 | same | same | same | −43 +4.6 | 55.4 | 0.12 | wood | 0.56 → 0.33 | 0.36 → 0.2 | 0.32 → 0.19 | shots, worst side, gap, rifle |
| table round | `kit.table.round` | 4 → 4 | 5.37 | −0.11 +0 | same | same | −14 +8.4 | 21.3 | 0 | wood | 0.27 → 0.24 | 0.07 → 0.14 | 0.07 → 0.14 | ground, shots, rifle |
| town fence | `kit.fence.town` | 1 → 1 | 3.56 | same | same | same | −1.5 +51.7 | 3.6 | 0 | thin wood | 0.03 → 0.03 | 0.03 → 0.03 | 0.03 → 0.03 | – |
| trashcan | `kit.bin.waste` | 1 → 1 | 1.06 | same | same | same | −1.1 +24 | 7.7 | 0 | concrete → **thin metal** | 0.17 → 0.17 | 0.12 → 0.1 | 0 → 0 | rifle, material |
| tv cabinet | `kit.cabinet.media` | 1 → 1 | 2.79 | same | same | same | −0.9 +7.2 | 6.1 | 0 | thin metal → **wood** | 0.67 → 0.52 | 0.39 → 0.06 | 0.12 → 0.06 | rifle, material |
| warning sign | `kit.sign.warning` | 1 → 1 | 1 | same | same | same | −20.9 +13.1 | 66.7 | 0.05 | concrete → **thin metal** | 0.16 → 0.03 | 0.08 → 0.01 | 0.01 → 0.01 | shots, worst side, gap, rifle, material |
| washer | `kit.appliance.washer` | 1 → 1 | 2.17 | same | same | same | −0 +3.4 | 0 | 0 | concrete → **thin metal** | 0.78 → 0.79 | 0.71 → 0.69 | 0.56 → 0.44 | material |
| workbench | `kit.table.workbench` | 4 → 3 | 3.28 | same | same | −0.3 +0 | −1.3 +7.6 | 7 | 0.01 | concrete → **wood** | 1.05 → 0.91 | 0.94 → 0.09 | 0.72 → 0.07 | gap, rifle, material |
