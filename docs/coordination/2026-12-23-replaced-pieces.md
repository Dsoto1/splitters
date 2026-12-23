# The 77 Kenney and Quaternius pieces we have replaced already: the old piece against ours

23 December 2026, lane A. The measurement the owner's approval of the in-house replacements asks for before any new
swap ("compares bounds, detailed collision boxes, navigation, sight lines and shots against both meshes, starting with
existing replacements"; 23:20 UTC, 22 December). Read only: nothing in the game changed. Code and models of
`wip/lane-a-next-4-join` b6266e0f9 (main 0c05cf848; these pieces are the same on both). For lane B to repeat: the
script is beside this page, `2026-12-23-replaced-pieces/compare.mts`, its head says how.

## In short

- **Nothing has to be undone.** No shipped map or set piece names an old piece any more, but for the wall shelf (166
  times on 14 maps), which nobody can touch, before or now. The swaps matter for older files, copies and what others
  build. The materials follow the owner's two decisions of November 10 and 11 (iron fences are iron, wooden furniture
  is wood, the bin is sheet metal) and the same rule after that.
- **Bodies and bots hardly notice.** 3 of the 77 never collided. Of the other 74, 52 take the same ground to within
  0.05 m², and the bots' ground is the same for 63.
- **Shots do notice.** Today's test for a swap compares the outer box and the material, never the drawn shape, and shots
  strike the drawn shape. 44 pieces lose less than 5 % of what a shot could hit; 12 lose 20 % or more: chairs, tables,
  benches, the shopping cart, the iron fences, a sign and a stall. They are thin things, where a few centimetres decide.
- **Cover changes most through the material.** 31 pieces changed theirs. Over all of these the area that stops a
  rifle's round fell from 36.9 to 30.9 m²; over the 43 that kept it, it stayed at 121.7 against 122.7 m². A wooden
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

**Checked against the game itself:** 8,880 of these rays also went through the match's own physics, and 7,302 of them had
their way out compared as well: no difference. All of it is arithmetic; nobody played with these pieces for this page.

## What changed

**Ground people can't stand on**, freed and taken, in m², the ten largest: cog (−3.04, +0.38); hopper tall (−0, +1.08); shipping container blue (−0.28, +0.81); shipping container green (−0.28, +0.81); shipping container red (−0.28, +0.81); os pipe junction (−0.68, +0); iron fence damaged (−0.65, +0.39); hopper (−0.55, +0.1); piston (−0.52, +0.04); big pipe (−0.41, +0.05).

**Bots' ground** differs for 11: big pipe, cog, fence, hopper, iron fence damaged, os pipe junction, pipe valve, piston, shipping container blue, shipping container green, shipping container red. At every one of them they gain more than they lose;
the largest loss is 1.3 m² round a shipping container, beside 3.7 m² gained. Whether a way through a real map opens or closes, this can't say.

**Bots' sight:** they see through the two iron fences now, as through all our railings (the old ones hid whoever stood
behind them wherever a box was). fence −30.8 % and +30.1 %; stall −23.8 % and +6 %; stall green −23.8 % and +6.3 %; os pipe junction −11.1 % and +0.4 %. Every other piece changes by less than 10 %.

**Shots, most lost:** shopping cart 67 %, iron fence damaged 66.6 %, iron fence 56.7 %, table cloth 42.8 %, chair 39.9 %, bench 38.6 %, chair cushion 38.6 %, table 38.5 %, side table 37.1 %, office chair 26.4 %, warning sign 20.7 %, stall 20.4 %.
**Most gained:** bookcase 76.5 %, iron fence damaged 70.7 %, fence 55.2 %, town fence 51.8 %, stall bench 43.4 %, anvil 42.8 %, iron fence 40.3 %, fruit display 39.2 %.
**Gaps** of 12 cm and more, from the worst side: cog 1.4 m², hopper tall 0.83 m², hopper 0.81 m², piston 0.5 m², big pipe 0.49 m², conveyor 0.35 m², shelf boxes 0.25 m², stall 0.25 m², stall green 0.25 m², shelf bags 0.2 m², shopping cart 0.17 m², iron fence 0.16 m², iron fence damaged 0.15 m², desk 0.14 m², table cloth 0.12 m².

**Material:** 31 pieces, each on the list `REMATERIALLED` in packages/shared/test/kitProps.test.ts with its reason.

**The area that stops a rifle's round**, in m², the ten that lost most: cog 17.91 → 16.5, bread display 3.52 → 2.34, stall green 2.6 → 1.52, stall 2.49 → 1.52, bookcase wide 1.39 → 0.44, bunk bed 1.75 → 0.87, sofa 1.09 → 0.23, kitchen cabinet 0.9 → 0.06, workbench 0.94 → 0.1, sofa long 1.22 → 0.51.
**The five that gained most:** machine window 1.5 → 4.65, screen panel 0.21 → 2.07, palisade 0.3 → 1.54, shipping container blue 13.21 → 13.99, shipping container green 13.21 → 13.99.
**With the same material, 15 % less or more than that, through the shape alone:** big pipe 2.33 → 1.97, shelf bags 1.31 → 1.02, shopping cart 0.5 → 0.17, table 0.25 → 0.19, table cloth 0.36 → 0.19.

## What it means for the next families

The test that guards a swap today (kitProps.test.ts, "keep what gameplay sees") holds the size, the outer box, health,
debris and the material, and keeps our finer boxes inside the old outer box. It says nothing about the drawn shape, the
gaps between the finer boxes or the ground bots walk on. Before an old name of a stone, camp or home piece points at a new one:

1. **This comparison for each piece**, in the same commit as the swap. The script becomes a tool with Phase 0
   (`tools/content/`), so both lanes can run it.
2. **Limits that need a word of reason when they are passed:** 0.1 m² of ground, 10 % of shots lost from the average
   side or 25 % from the worst, any gap of 12 cm that wasn't there, 15 % of the area that stops a rifle.
3. **Stone stays as hard as it was.** Most old stone pieces count as concrete because no rule knows their name. The new
   family names its material itself and takes that same class (the owner's approval says so).
4. **Bots' ground** for everything wider than a crate, over the whole map where it stands, since a new way or a lost one
   shows only there.
5. **One release between a new family and its first swap**, and lane B's look at both ends of a mixed game first.

## Every piece

Ground in m², people's and bots' as "− no longer blocked or lost, + newly blocked or gained"; sight and shots in % of the old piece's; the last
three columns: the area that stops a round of that strength, in m², old → ours. Not in the table, nothing collides with them: cone, hm wall shelf, nc cone.

| old piece | ours | boxes | ground it takes | people | bots' ground | sight | shots | worst side | gaps | material | submachine gun | rifle | precision rifle |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| anvil | `kit.tool.anvil` | 4 → 4 | 2.15 | −0 +0.05 | same | −3.3 +4 | −10 +42.8 | 18.4 | 0.01 | concrete → **metal** | 0.39 → 0.54 | 0.28 → 0.51 | 0.12 → 0.45 |
| armchair | `kit.sofa.armchair` | 1 → 1 | 2.5 | same | same | same | −3.7 +5.4 | 8.1 | 0.01 | wood | 0.44 → 0.48 | 0 → 0.07 | 0 → 0.07 |
| barrel | `kit.drum.steel` | 1 → 1 | 1.96 | same | same | same | −4.6 +0.9 | 8.9 | 0 | thin metal | 0.61 → 0.6 | 0.54 → 0.58 | 0.04 → 0.02 |
| barrel open | `kit.drum.steel_open` | 1 → 1 | 1.96 | same | same | same | −4.6 +0.9 | 8.9 | 0 | thin metal | 0.59 → 0.58 | 0.53 → 0.57 | 0.04 → 0.02 |
| bed | `kit.bed.double` | 2 → 2 | 6.62 | −0.1 +0 | same | same | −2.4 +2.5 | 5.3 | 0 | concrete → **wood** | 1.2 → 0.95 | 1.14 → 0.61 | 0.92 → 0.59 |
| bench | `kit.seat.bench` | 2 → 2 | 1.73 | −0.04 +0 | same | −0 +0.5 | −38.6 +14.5 | 54.3 | 0 | concrete → **wood** | 0.3 → 0.04 | 0.14 → 0.02 | 0.09 → 0.02 |
| big pipe | `kit.pipe.riser` | 22 → 6 | 7.33 | −0.41 +0.05 | −0.08 +0.36 | −5.7 +0.1 | −17.4 +2.4 | 40.3 | 0.49 | metal | 2.34 → 1.98 | 2.33 → 1.97 | 2.3 → 1.97 |
| bookcase | `kit.bookcase.tall` | 1 → 1 | 2.17 | same | same | same | −0 +76.5 | 0.1 | 0 | concrete → **wood** | 0.88 → 1.25 | 0.39 → 0.03 | 0.24 → 0.03 |
| bookcase wide | `kit.bookcase.wide` | 1 → 1 | 3.82 | same | same | same | −0 +3.1 | 0 | 0 | concrete → **wood** | 1.91 → 2.68 | 1.39 → 0.44 | 1.05 → 0.43 |
| bottle return | `kit.shop.bottle_return` | 8 → 8 | 2.54 | same | same | −0 +0.8 | −0 +25.6 | 0.1 | 0 | concrete → **thin metal** | 1.47 → 1.81 | 1.33 → 1.63 | 0.9 → 1.03 |
| bread display | `kit.shop.bakery_stand` | 13 → 10 | 7.88 | same | same | −0.3 +0.2 | −0.3 +3.1 | 1.3 | 0.01 | concrete → **wood** | 3.65 → 3.36 | 3.52 → 2.34 | 3.06 → 2.23 |
| bunk bed | `kit.bed.bunk` | 12 → 12 | 5.52 | same | same | −0 +1.1 | −0.8 +16.5 | 3.2 | 0 | concrete → **wood** | 2.05 → 1.76 | 1.75 → 0.87 | 1.47 → 0.68 |
| cardboard box | `kit.box.carton` | 1 → 1 | 1.22 | same | same | same | −0 +8.4 | 0 | 0 | thin wood | 0.02 → 0 | 0.02 → 0 | 0.02 → 0 |
| cargo crate | `kit.crate.bin` | 1 → 1 | 6.77 | same | same | same | −5 +0.9 | 8.7 | 0.05 | thin wood | 1.72 → 1.69 | 1.37 → 1.35 | 1.37 → 1.35 |
| chair | `kit.seat.chair` | 2 → 2 | 1.31 | same | same | same | −39.9 +3.8 | 51.1 | 0.01 | wood | 0.06 → 0.03 | 0 → 0.01 | 0 → 0.01 |
| chair cushion | `kit.seat.chair_cushion` | 2 → 2 | 1.37 | −0.04 +0 | same | same | −38.6 +7.4 | 51.1 | 0.02 | wood | 0.06 → 0.03 | 0 → 0.01 | 0 → 0.01 |
| checkout | `kit.shop.checkout` | 5 → 5 | 5.51 | same | same | same | −0.3 +25.5 | 1.1 | 0 | concrete → **wood** | 1.3 → 1.41 | 1.21 → 0.62 | 1.03 → 0.56 |
| cog | `kit.machine.cog` | 37 → 12 | 73.22 | −3.04 +0.38 | −0.16 +3.44 | −1.6 +0 | −7.9 +0 | 13.5 | 1.4 | concrete | 17.92 → 16.5 | 17.91 → 16.5 | 17.9 → 16.45 |
| conveyor | `kit.conveyor.belt` | 1 → 1 | 18.61 | same | same | same | −10.8 +0.1 | 27.5 | 0.35 | concrete | 4.58 → 4.01 | 4.51 → 3.85 | 4.28 → 3.66 |
| crate large | `kit.crate.wood_long` | 1 → 1 | 5.38 | same | same | same | −0.2 +2 | 5.4 | 0 | thin wood | 1.8 → 1.76 | 0.69 → 0.73 | 0.69 → 0.73 |
| crate small | `kit.crate.wood` | 1 → 1 | 1.74 | same | same | same | −0 +1.6 | 0 | 0 | thin wood | 0.19 → 0.2 | 0 → 0 | 0 → 0 |
| desk | `kit.table.desk` | 1 → 1 | 3.57 | same | same | same | −7.9 +3.1 | 21.7 | 0.14 | concrete → **wood** | 0.8 → 0.59 | 0.55 → 0.17 | 0.45 → 0.16 |
| factory box | `kit.crate.factory` | 2 → 2 | 8.83 | same | same | same | −0 +7.1 | 0 | 0 | wood | 2.82 → 2.95 | 2.28 → 2.3 | 2.25 → 2.26 |
| factory box long | `kit.crate.factory_long` | 1 → 1 | 3.98 | same | same | same | −0.3 +14 | 7.3 | 0 | wood | 1.14 → 1.2 | 0.19 → 0.24 | 0.19 → 0.2 |
| fence | `kit.fence.rail` | 4 → 5 | 1.58 | −0.06 +0 | −0 +0.12 | −30.8 +30.1 | −18.8 +55.2 | 40.9 | 0 | thin wood | 0.03 → 0.06 | 0.02 → 0.05 | 0.02 → 0.05 |
| freezer | `kit.appliance.freezer_chest` | 2 → 2 | 7.52 | same | same | same | −0.2 +5.3 | 1.2 | 0 | concrete → **thin metal** | 2.29 → 2.37 | 2.25 → 2.24 | 2.12 → 2 |
| freezers upright | `kit.appliance.freezer_upright` | 1 → 1 | 6.3 | same | same | same | −0.1 +3.7 | 2.9 | 0 | concrete → **thin metal** | 4.76 → 4.8 | 4.59 → 4.53 | 4.29 → 4 |
| fridge | `kit.appliance.fridge` | 1 → 1 | 2.69 | same | same | same | −0 +2.5 | 1.1 | 0 | concrete → **thin metal** | 1.91 → 1.95 | 1.81 → 1.74 | 1.54 → 1.28 |
| fruit display | `kit.shop.produce_stand` | 8 → 6 | 4.43 | −0.1 +0 | same | −0.1 +2 | −0.2 +39.2 | 1.2 | 0 | concrete → **wood** | 1.08 → 1.32 | 1.02 → 0.5 | 0.89 → 0.4 |
| hopper | `kit.hopper.round` | 41 → 7 | 14.75 | −0.55 +0.1 | −0.24 +0.76 | −2.6 +0.8 | −7.9 +14.5 | 21 | 0.81 | concrete | 7.83 → 8.35 | 7.74 → 8.22 | 7.39 → 8.01 |
| hopper tall | `kit.hopper.tall` | 37 → 6 | 6.63 | −0 +1.08 | same | −0.3 +0.7 | −8.7 +4.3 | 13.3 | 0.83 | concrete | 10.22 → 9.79 | 9.96 → 9.54 | 9.09 → 8.98 |
| iron fence | `kit.fence.iron` | 8 → 18 | 2.38 | −0.28 +0 | same | seen through | −56.7 +40.3 | 76.7 | 0.16 | thin wood → **thin metal** | 0.04 → 0.41 | 0.02 → 0.18 | 0.02 → 0.12 |
| iron fence damaged | `kit.fence.iron_broken` | 9 → 12 | 2.36 | −0.65 +0.39 | −0.6 +0.76 | seen through | −66.6 +70.7 | 95.1 | 0.15 | thin wood → **thin metal** | 0.04 → 0.38 | 0.03 → 0.17 | 0.03 → 0.1 |
| jersey barrier | `kit.barrier.concrete` | 1 → 1 | 4.04 | same | same | same | −6.9 +0 | 29.5 | 0.02 | concrete | 1.6 → 1.49 | 1.53 → 1.42 | 1.35 → 0.83 |
| jersey barrier striped | `kit.barrier.concrete` 1 | 1 → 1 | 4.04 | same | same | same | −6.9 +0 | 29.5 | 0.02 | concrete | 1.6 → 1.49 | 1.53 → 1.42 | 1.35 → 0.83 |
| kitchen cabinet | `kit.cabinet.kitchen` | 1 → 1 | 2.79 | same | same | same | −0.1 +3.3 | 0.3 | 0 | thin metal → **wood** | 1.01 → 0.88 | 0.9 → 0.06 | 0.64 → 0.04 |
| lever | `kit.machine.lever` | 5 → 4 | 6.14 | same | same | −0 +2.2 | −11.8 +21.9 | 18.1 | 0.09 | concrete → **thin metal** | 1.23 → 1.3 | 1.14 → 1.18 | 0.88 → 0.93 |
| machine | `kit.machine.heavy` | 22 → 13 | 8.91 | same | same | −0.3 +0.6 | −0.1 +9.9 | 1.4 | 0.01 | metal | 4.97 → 5.46 | 4.89 → 5.39 | 4.71 → 5.19 |
| machine window | `kit.machine.window` | 22 → 14 | 8.03 | same | same | −0 +0.4 | −0 +10.1 | 0.1 | 0 | glass → **metal** | 1.5 → 4.71 | 1.5 → 4.65 | 1.5 → 4.49 |
| metal crate | `kit.crate.framed` | 1 → 1 | 3.34 | same | same | same | −0 +8 | 0 | 0 | thin wood | 0.77 → 1.08 | 0.08 → 0.17 | 0.08 → 0.17 |
| office chair | `kit.seat.office` | 6 → 6 | 1.99 | same | same | −0 +0.2 | −26.4 +10 | 47.3 | 0.02 | wood | 0.09 → 0.07 | 0.01 → 0.01 | 0.01 → 0.01 |
| os coolant pipe | `kit.pipe.coolant` | 10 → 10 | 7.42 | −0.08 +0 | same | −3.6 +0.4 | −4.1 +0 | 12.5 | 0.03 | metal | 3.04 → 2.91 | 3 → 2.82 | 2.9 → 2.52 |
| os pipe junction | `kit.pipe.junction` | 16 → 16 | 7.3 | −0.68 +0 | −0 +0.64 | −11.1 +0.4 | −8 +1.2 | 21.5 | 0.08 | metal | 3.06 → 2.85 | 3 → 2.77 | 2.88 → 2.6 |
| palisade | `kit.fence.palisade` | 1 → 1 | 2.29 | same | same | same | −3 +24.2 | 5.6 | 0 | concrete | 1.44 → 1.88 | 0.3 → 1.54 | 0.07 → 0.14 |
| pipe glass | `kit.pipe.glass` | 24 → 16 | 5.29 | same | same | −0 +4.8 | −0 +6.1 | 0.2 | 0 | glass | 0.95 → 1.15 | 0.95 → 1.15 | 0.95 → 1.15 |
| pipe valve | `kit.pipe.valve` | 25 → 16 | 5.48 | −0.08 +0 | −0 +0.64 | −1 +0.1 | −0.9 +4.8 | 6.1 | 0 | metal | 2.48 → 2.59 | 2.41 → 2.53 | 1.92 → 2.19 |
| piston | `kit.machine.piston` | 13 → 5 | 7.74 | −0.52 +0.04 | −0.08 +0.52 | −3 +0 | −13.5 +2.8 | 33 | 0.5 | concrete | 4.47 → 3.96 | 4.44 → 3.9 | 4.33 → 3.83 |
| scanner | `kit.machine.scanner` | 7 → 7 | 6.18 | −0.1 +0 | same | −0 +0.3 | −0 +11.9 | 0.6 | 0.01 | concrete | 5.31 → 5.93 | 4.97 → 5.57 | 4.14 → 4.78 |
| screen panel | `kit.console.panel` | 9 → 9 | 4.42 | same | same | same | −0.5 +11 | 2.1 | 0 | glass → **thin metal** | 0.21 → 2.26 | 0.21 → 2.07 | 0.21 → 0.83 |
| shelf bags | `kit.shelf.gondola_snack` | 18 → 8 | 5.59 | −0.21 +0.19 | same | −8.8 +4.1 | −7.7 +7.6 | 35.2 | 0.2 | wood | 2.63 → 2.2 | 1.31 → 1.02 | 1.28 → 0.98 |
| shelf boxes | `kit.shelf.gondola` | 12 → 8 | 5.73 | −0.2 +0.19 | same | −8.6 +6.2 | −8 +8.1 | 34 | 0.25 | wood | 2.59 → 2.28 | 1.25 → 1.1 | 1.18 → 1.04 |
| shelf end | `kit.shelf.end` | 7 → 5 | 3.22 | −0.07 +0.08 | same | −3.2 +6.2 | −2.2 +12.4 | 18.2 | 0.04 | wood | 1.11 → 1.18 | 0.16 → 0.21 | 0.16 → 0.21 |
| shipping container blue | `kit.container.shipping` 1 | 22 → 1 | 23.88 | −0.28 +0.81 | −1.28 +3.68 | −0 +5.9 | −0 +8.2 | 0.1 | 0 | thin metal | 13.34 → 14.37 | 13.21 → 13.99 | 12.29 → 13.32 |
| shipping container green | `kit.container.shipping` 2 | 22 → 1 | 23.88 | −0.28 +0.81 | −1.28 +3.68 | −0 +5.9 | −0 +8.2 | 0.1 | 0 | thin metal | 13.34 → 14.37 | 13.21 → 13.99 | 12.29 → 13.32 |
| shipping container red | `kit.container.shipping` | 22 → 1 | 23.88 | −0.28 +0.81 | −1.28 +3.68 | −0 +5.9 | −0 +8.2 | 0.1 | 0 | thin metal | 13.34 → 14.37 | 13.21 → 13.99 | 12.29 → 13.32 |
| shopping cart | `kit.shop.cart` | 8 → 7 | 2.99 | same | same | same | −67 +4.7 | 91 | 0.17 | thin metal | 0.8 → 0.19 | 0.5 → 0.17 | 0.24 → 0.15 |
| side table | `kit.table.console` | 1 → 1 | 1.67 | same | same | same | −37.1 +12.3 | 48.1 | 0.03 | wood | 0.08 → 0.04 | 0.01 → 0.01 | 0.01 → 0.01 |
| sofa | `kit.sofa.two_seat` | 1 → 1 | 3.9 | same | same | same | −2.5 +2.8 | 7.7 | 0 | concrete → **wood** | 1.18 → 0.81 | 1.09 → 0.23 | 0.65 → 0.22 |
| sofa long | `kit.sofa.corner` | 5 → 5 | 5.25 | −0.09 +0 | same | same | −1.7 +4 | 9.7 | 0.04 | concrete → **wood** | 1.29 → 0.89 | 1.22 → 0.51 | 0.82 → 0.49 |
| stall | `kit.stall.market` | 25 → 10 | 9.18 | −0 +0.01 | same | −23.8 +6 | −20.4 +17.6 | 39.9 | 0.25 | concrete → **wood** | 3.18 → 2.3 | 2.49 → 1.52 | 2.04 → 1.5 |
| stall bench | `kit.stall.counter` | 1 → 1 | 6.87 | same | same | same | −0.1 +43.4 | 1 | 0 | concrete → **wood** | 1.39 → 1.85 | 1.11 → 0.72 | 0.89 → 0.72 |
| stall green | `kit.stall.market` 1 | 25 → 10 | 9.18 | −0 +0.01 | same | −23.8 +6.3 | −19.8 +14.3 | 39.9 | 0.25 | concrete → **wood** | 3.29 → 2.3 | 2.6 → 1.52 | 2.15 → 1.5 |
| stone wall | `kit.wall.stone` | 1 → 1 | 3.01 | same | same | same | −0.2 +2.8 | 0.6 | 0 | stone | 1.92 → 1.94 | 1.79 → 1.83 | 0.45 → 0.69 |
| stone wall damaged | `kit.wall.stone_broken` | 4 → 4 | 2.85 | −0.02 +0 | same | −3.3 +4.7 | −2.8 +8.8 | 4.4 | 0.01 | stone | 1.24 → 1.28 | 1.14 → 1.19 | 0.26 → 0.28 |
| stove | `kit.appliance.stove` | 1 → 1 | 2.79 | same | same | same | −0.1 +2 | 0.4 | 0 | concrete → **thin metal** | 1.04 → 1.06 | 0.96 → 0.95 | 0.8 → 0.69 |
| table | `kit.table.dining` | 1 → 1 | 5.17 | same | same | same | −38.5 +8.5 | 52.5 | 0.08 | wood | 0.43 → 0.31 | 0.25 → 0.19 | 0.22 → 0.18 |
| table cloth | `kit.table.dining` 1 | 1 → 1 | 5.17 | same | same | same | −42.8 +4.9 | 55.4 | 0.12 | wood | 0.56 → 0.32 | 0.36 → 0.19 | 0.32 → 0.18 |
| table round | `kit.table.round` | 4 → 4 | 5.37 | −0.1 +0 | same | same | −14.1 +8.3 | 21.7 | 0 | wood | 0.27 → 0.23 | 0.07 → 0.14 | 0.07 → 0.14 |
| town fence | `kit.fence.town` | 1 → 1 | 3.56 | same | same | same | −1.4 +51.8 | 3.5 | 0 | thin wood | 0.03 → 0.04 | 0.03 → 0.04 | 0.03 → 0.04 |
| trashcan | `kit.bin.waste` | 1 → 1 | 1.06 | same | same | same | −1.1 +28.2 | 6.8 | 0 | concrete → **thin metal** | 0.16 → 0.17 | 0.12 → 0.1 | 0 → 0 |
| tv cabinet | `kit.cabinet.media` | 1 → 1 | 2.79 | same | same | same | −0.9 +7 | 6.1 | 0 | thin metal → **wood** | 0.69 → 0.53 | 0.39 → 0.07 | 0.12 → 0.06 |
| warning sign | `kit.sign.warning` | 1 → 1 | 1 | same | same | same | −20.7 +15.7 | 64.9 | 0.04 | concrete → **thin metal** | 0.16 → 0.03 | 0.07 → 0.01 | 0 → 0.01 |
| washer | `kit.appliance.washer` | 1 → 1 | 2.17 | same | same | same | −0 +3.3 | 0 | 0 | concrete → **thin metal** | 0.78 → 0.79 | 0.71 → 0.69 | 0.56 → 0.44 |
| workbench | `kit.table.workbench` | 4 → 3 | 3.28 | same | same | −0.5 +0 | −1.5 +8.1 | 6.3 | 0.01 | concrete → **wood** | 1.05 → 0.92 | 0.94 → 0.1 | 0.71 → 0.08 |
